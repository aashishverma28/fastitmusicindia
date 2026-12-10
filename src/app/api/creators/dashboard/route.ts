import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import { getCreatorBalanceSummary } from "@/data/creators/balance";
import { queryCreatorDb, queryCreatorOne } from "@/data/creators/db";
import type { ActionRequiredItemDTO } from "@/data/creators/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const [
      balance,
      trackCounts,
      pendingSplitsRow,
      unsignedAgreementsRow,
      missingIprsRow,
      activities,
      notifications,
      searchTracks,
      searchAgreements,
      searchStatements,
    ] = await Promise.all([
      getCreatorBalanceSummary(creatorId),
      queryCreatorOne<{ active_count: number; live_count: number }>(
        `SELECT
           COUNT(*) FILTER (WHERE t.status IN ('In Production', 'Mastering', 'Scheduled'))::int AS active_count,
           COUNT(*) FILTER (WHERE t.status = 'Live')::int AS live_count
         FROM creators.track_credits tc
         JOIN creators.catalog_tracks t ON t.id = tc.track_id
         WHERE tc.creator_id = $1`,
        [creatorId]
      ),
      queryCreatorOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM creators.split_sheet_shares
         WHERE creator_id = $1 AND approval_status = 'pending'`,
        [creatorId]
      ),
      queryCreatorOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM creators.signed_agreements
         WHERE creator_id = $1 AND status = 'pending_signature'`,
        [creatorId]
      ),
      queryCreatorOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM creators.iprs_registrations
         WHERE creator_id = $1 AND registration_status = 'Action Needed'`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        action_type: string;
        summary: string;
        created_at: string;
      }>(
        `SELECT id::int, action_type, summary, created_at
         FROM creators.activity_logs
         WHERE creator_id = $1
         ORDER BY created_at DESC
         LIMIT 12`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        category: string;
        title: string;
        body: string;
        target_tab: string;
        is_read: boolean;
        created_at: string;
      }>(
        `SELECT id::int, category, title, body, target_tab, is_read, created_at
         FROM creators.notifications
         WHERE creator_id = $1
         ORDER BY created_at DESC
         LIMIT 20`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        title: string;
        isrc: string | null;
        iswc: string | null;
      }>(
        `SELECT t.id::int, t.title, t.isrc, t.iswc
         FROM creators.track_credits tc
         JOIN creators.catalog_tracks t ON t.id = tc.track_id
         WHERE tc.creator_id = $1
         ORDER BY t.created_at DESC
         LIMIT 50`,
        [creatorId]
      ),
      queryCreatorDb<{ id: number; title: string; agreement_type: string }>(
        `SELECT id::int, title, agreement_type
         FROM creators.signed_agreements
         WHERE creator_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [creatorId]
      ),
      queryCreatorDb<{ id: number; period_label: string }>(
        `SELECT id::int, period_label
         FROM creators.royalty_statements
         WHERE creator_id = $1
         ORDER BY issued_at DESC
         LIMIT 20`,
        [creatorId]
      ),
    ]);

    const actionRequired: ActionRequiredItemDTO[] = [];

    if ((pendingSplitsRow?.cnt ?? 0) > 0) {
      actionRequired.push({
        id: "pending-splits",
        title: `${pendingSplitsRow!.cnt} Pending Split-Sheet Approval${pendingSplitsRow!.cnt > 1 ? "s" : ""}`,
        description:
          "Review and approve contributor royalty percentages so payouts can settle on time.",
        severity: "high",
        targetTab: "contracts",
        actionLabel: "Review Splits",
      });
    }

    if ((unsignedAgreementsRow?.cnt ?? 0) > 0) {
      actionRequired.push({
        id: "unsigned-contracts",
        title: `${unsignedAgreementsRow!.cnt} Agreement Pending Signature`,
        description:
          "Complete review for pending Producer, Publishing, or Work-for-Hire agreements.",
        severity: "high",
        targetTab: "contracts",
        actionLabel: "View Contracts",
      });
    }

    if (auth.account.kycStatus !== "verified") {
      actionRequired.push({
        id: "kyc-pending",
        title:
          auth.account.kycStatus === "submitted"
            ? "KYC Verification Under Review"
            : "Complete Indian KYC & Bank Setup",
        description:
          "Submit PAN, IFSC/Bank Account or UPI details to unlock royalty disbursements.",
        severity: "medium",
        targetTab: "payouts",
        actionLabel: "Update KYC & Bank",
      });
    }

    if (!auth.account.iprsMemberId || (missingIprsRow?.cnt ?? 0) > 0) {
      actionRequired.push({
        id: "iprs-missing",
        title: "PRO / IPRS Registration Needs Attention",
        description:
          "Add your IPRS Membership ID & IPI/CAE number and verify track work registrations.",
        severity: "medium",
        targetTab: "iprs",
        actionLabel: "Open IPRS Profile",
      });
    }

    const globalSearchIndex = [
      ...searchTracks.map((t) => ({
        id: `track-${t.id}`,
        label: t.title,
        sublabel: [t.isrc, t.iswc].filter(Boolean).join(" • ") || "Catalog Track",
        targetTab: "catalog",
        kind: "track" as const,
      })),
      ...searchAgreements.map((a) => ({
        id: `agreement-${a.id}`,
        label: a.title,
        sublabel: a.agreement_type,
        targetTab: "contracts",
        kind: "contract" as const,
      })),
      ...searchStatements.map((s) => ({
        id: `stmt-${s.id}`,
        label: `Royalty Statement — ${s.period_label}`,
        sublabel: "PDF / CSV Statement",
        targetTab: "royalties",
        kind: "statement" as const,
      })),
    ];

    return NextResponse.json({
      kpis: {
        lifetimeRoyaltiesInr: balance.lifetimeRoyaltiesInr,
        payableBalanceInr: balance.payableBalanceInr,
        activeProjects: trackCounts?.active_count ?? 0,
        liveReleases: trackCounts?.live_count ?? 0,
      },
      actionRequired,
      recentActivity: activities.map((a) => ({
        id: a.id,
        actionType: a.action_type,
        summary: a.summary,
        createdAt: new Date(a.created_at).toISOString(),
      })),
      notifications: notifications.map((n) => ({
        id: n.id,
        category: n.category,
        title: n.title,
        body: n.body,
        targetTab: n.target_tab,
        isRead: n.is_read,
        createdAt: new Date(n.created_at).toISOString(),
      })),
      globalSearchIndex,
    });
  } catch (error) {
    console.error("[CREATORS_DASHBOARD_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load Creator Dashboard overview." },
      { status: 500 }
    );
  }
}

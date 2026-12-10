import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import { logCreatorActivity, queryCreatorDb, queryCreatorOne } from "@/data/creators/db";
import type { SplitSheetDTO } from "@/data/creators/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const [sheetRows, agreementRows] = await Promise.all([
      queryCreatorDb<{
        sheet_id: number;
        track_id: number;
        track_title: string;
        isrc: string | null;
        sheet_title: string;
        sheet_created_at: string;
        share_id: number;
        share_creator_id: number | null;
        contributor_name: string;
        role: string;
        percentage: string;
        approval_status: "pending" | "approved" | "disputed";
        dispute_reason: string | null;
        responded_at: string | null;
      }>(
        `SELECT s.id::int AS sheet_id, s.track_id::int, t.title AS track_title,
                t.isrc, s.title AS sheet_title, s.created_at AS sheet_created_at,
                sh.id::int AS share_id, sh.creator_id::int AS share_creator_id,
                sh.contributor_name, sh.role, sh.percentage::text,
                sh.approval_status, sh.dispute_reason, sh.responded_at
         FROM creators.split_sheets s
         JOIN creators.catalog_tracks t ON t.id = s.track_id
         JOIN creators.split_sheet_shares sh ON sh.split_sheet_id = s.id
         WHERE EXISTS (
           SELECT 1 FROM creators.split_sheet_shares mine
           WHERE mine.split_sheet_id = s.id AND mine.creator_id = $1
         )
         ORDER BY s.created_at DESC, sh.percentage DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        track_id: number | null;
        track_title: string | null;
        title: string;
        agreement_type: "Producer Agreement" | "Publishing Deal" | "Work-for-Hire";
        effective_date: string;
        file_path: string | null;
        status: "signed" | "pending_signature";
      }>(
        `SELECT a.id::int, a.track_id::int, t.title AS track_title,
                a.title, a.agreement_type, a.effective_date::text,
                a.file_path, a.status
         FROM creators.signed_agreements a
         LEFT JOIN creators.catalog_tracks t ON t.id = a.track_id
         WHERE a.creator_id = $1
         ORDER BY a.effective_date DESC`,
        [creatorId]
      ),
    ]);

    const sheetsMap = new Map<number, SplitSheetDTO>();
    for (const row of sheetRows) {
      const sheet = sheetsMap.get(row.sheet_id) ?? {
        id: row.sheet_id,
        trackId: row.track_id,
        trackTitle: row.track_title,
        isrc: row.isrc,
        title: row.sheet_title,
        createdAt: new Date(row.sheet_created_at).toISOString(),
        shares: [],
      };

      sheet.shares.push({
        id: row.share_id,
        creatorId: row.share_creator_id,
        contributorName: row.contributor_name,
        role: row.role,
        percentage: Number(row.percentage),
        approvalStatus: row.approval_status,
        disputeReason: row.dispute_reason,
        respondedAt: row.responded_at
          ? new Date(row.responded_at).toISOString()
          : null,
        isCurrentUser: row.share_creator_id === creatorId,
      });

      sheetsMap.set(row.sheet_id, sheet);
    }

    return NextResponse.json({
      splitSheets: Array.from(sheetsMap.values()),
      agreements: agreementRows.map((a) => ({
        id: a.id,
        trackId: a.track_id,
        trackTitle: a.track_title,
        title: a.title,
        agreementType: a.agreement_type,
        effectiveDate: a.effective_date,
        filePath: a.file_path,
        status: a.status,
      })),
    });
  } catch (error) {
    console.error("[CREATORS_CONTRACTS_GET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load contracts and split sheets." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const body = await req.json().catch(() => null);
    const shareId = Number(body?.shareId);
    const action = body?.action as "approved" | "disputed";
    const disputeReason = String(body?.disputeReason ?? "").trim();

    if (
      !Number.isInteger(shareId) ||
      (action !== "approved" && action !== "disputed")
    ) {
      return NextResponse.json(
        { error: "Valid split share and action are required." },
        { status: 400 }
      );
    }

    if (action === "disputed" && !disputeReason) {
      return NextResponse.json(
        { error: "Please provide a reason when flagging a split share." },
        { status: 400 }
      );
    }

    const share = await queryCreatorOne<{ id: number; sheet_title: string }>(
      `SELECT sh.id::int, s.title AS sheet_title
       FROM creators.split_sheet_shares sh
       JOIN creators.split_sheets s ON s.id = sh.split_sheet_id
       WHERE sh.id = $1 AND sh.creator_id = $2`,
      [shareId, creatorId]
    );

    if (!share) {
      return NextResponse.json(
        { error: "Split share not found for your account." },
        { status: 404 }
      );
    }

    await queryCreatorDb(
      `UPDATE creators.split_sheet_shares
       SET approval_status = $1,
           dispute_reason = $2,
           responded_at = now()
       WHERE id = $3 AND creator_id = $4`,
      [action, action === "disputed" ? disputeReason : null, shareId, creatorId]
    );

    await logCreatorActivity(
      creatorId,
      `split_${action}`,
      `${action === "approved" ? "Approved" : "Flagged/Disputed"} split sheet "${share.sheet_title}"`
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[CREATORS_CONTRACTS_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to update split-sheet status." },
      { status: 500 }
    );
  }
}

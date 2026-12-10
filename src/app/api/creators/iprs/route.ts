import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import { logCreatorActivity, queryCreatorDb } from "@/data/creators/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const rows = await queryCreatorDb<{
      id: number;
      track_id: number;
      track_title: string;
      isrc: string | null;
      iswc: string | null;
      iprs_work_id: string | null;
      registration_status: "Registered" | "Pending" | "Action Needed";
      updated_at: string;
    }>(
      `SELECT r.id::int, r.track_id::int, t.title AS track_title, t.isrc,
              COALESCE(r.iswc, t.iswc) AS iswc, r.iprs_work_id,
              r.registration_status, r.updated_at
       FROM creators.iprs_registrations r
       JOIN creators.catalog_tracks t ON t.id = r.track_id
       WHERE r.creator_id = $1
       ORDER BY r.updated_at DESC`,
      [creatorId]
    );

    return NextResponse.json({
      iprsMemberId: auth.account.iprsMemberId,
      ipiCaeNumber: auth.account.ipiCaeNumber,
      registrations: rows.map((r) => ({
        id: r.id,
        trackId: r.track_id,
        trackTitle: r.track_title,
        isrc: r.isrc,
        iswc: r.iswc,
        iprsWorkId: r.iprs_work_id,
        registrationStatus: r.registration_status,
        updatedAt: new Date(r.updated_at).toISOString(),
      })),
    });
  } catch (error) {
    console.error("[CREATORS_IPRS_GET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load IPRS profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const body = await req.json().catch(() => null);
    const iprsMemberId = String(body?.iprsMemberId ?? "").trim();
    const ipiCaeNumber = String(body?.ipiCaeNumber ?? "").trim();

    await queryCreatorDb(
      `UPDATE creators.accounts
       SET iprs_member_id = $1, ipi_cae_number = $2, updated_at = now()
       WHERE id = $3`,
      [iprsMemberId || null, ipiCaeNumber || null, creatorId]
    );

    await logCreatorActivity(
      creatorId,
      "iprs_updated",
      "Updated PRO / IPRS Membership ID & IPI/CAE details"
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[CREATORS_IPRS_PATCH_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to save IPRS profile." },
      { status: 500 }
    );
  }
}

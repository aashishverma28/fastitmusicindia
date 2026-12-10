import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import { logCreatorActivity, queryCreatorDb, queryCreatorOne } from "@/data/creators/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator({ requiredRole: "composer" });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const [assets, briefs, pitches, tracks] = await Promise.all([
      queryCreatorDb<{
        id: number;
        track_id: number | null;
        track_title: string | null;
        title: string;
        asset_kind: "Melody Demo" | "Vocal Guide" | "MIDI" | "Chord Sheet";
        version_label: string;
        bpm: number | null;
        musical_key: string | null;
        storage_path: string;
        created_at: string;
      }>(
        `SELECT a.id::int, a.track_id::int, t.title AS track_title,
                a.title, a.asset_kind, a.version_label, a.bpm,
                a.musical_key, a.storage_path, a.created_at
         FROM creators.composer_assets a
         LEFT JOIN creators.catalog_tracks t ON t.id = a.track_id
         WHERE a.creator_id = $1
         ORDER BY a.created_at DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        title: string;
        brief_type: "Film" | "OTT" | "Ad";
        client_project: string;
        language: string;
        mood_tags: string[];
        budget_inr: string;
        deadline: string | null;
        description: string;
        status: "open" | "closed";
        my_pitch_status: string | null;
      }>(
        `SELECT b.id::int, b.title, b.brief_type, b.client_project,
                b.language, b.mood_tags, b.budget_inr::text, b.deadline::text,
                b.description, b.status,
                (
                  SELECT p.status FROM creators.sync_pitches p
                  WHERE p.brief_id = b.id AND p.creator_id = $1
                  ORDER BY p.created_at DESC LIMIT 1
                ) AS my_pitch_status
         FROM creators.sync_briefs b
         ORDER BY b.status ASC, b.created_at DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        brief_id: number;
        brief_title: string;
        asset_id: number | null;
        asset_title: string | null;
        pitch_note: string;
        status: "submitted" | "shortlisted" | "selected" | "declined";
        created_at: string;
      }>(
        `SELECT p.id::int, p.brief_id::int, b.title AS brief_title,
                p.asset_id::int, a.title AS asset_title,
                p.pitch_note, p.status, p.created_at
         FROM creators.sync_pitches p
         JOIN creators.sync_briefs b ON b.id = p.brief_id
         LEFT JOIN creators.composer_assets a ON a.id = p.asset_id
         WHERE p.creator_id = $1
         ORDER BY p.created_at DESC`,
        [creatorId]
      ),
      queryCreatorDb<{ id: number; title: string }>(
        `SELECT t.id::int, t.title
         FROM creators.track_credits tc
         JOIN creators.catalog_tracks t ON t.id = tc.track_id
         WHERE tc.creator_id = $1
         ORDER BY t.created_at DESC`,
        [creatorId]
      ),
    ]);

    return NextResponse.json({
      assets: assets.map((a) => ({
        id: a.id,
        trackId: a.track_id,
        trackTitle: a.track_title,
        title: a.title,
        assetKind: a.asset_kind,
        versionLabel: a.version_label,
        bpm: a.bpm,
        musicalKey: a.musical_key,
        storagePath: a.storage_path,
        createdAt: new Date(a.created_at).toISOString(),
      })),
      briefs: briefs.map((b) => ({
        id: b.id,
        title: b.title,
        briefType: b.brief_type,
        clientProject: b.client_project,
        language: b.language,
        moodTags: b.mood_tags || [],
        budgetInr: Number(b.budget_inr),
        deadline: b.deadline,
        description: b.description,
        status: b.status,
        myPitchStatus: b.my_pitch_status,
      })),
      pitches: pitches.map((p) => ({
        id: p.id,
        briefId: p.brief_id,
        briefTitle: p.brief_title,
        assetId: p.asset_id,
        assetTitle: p.asset_title,
        pitchNote: p.pitch_note,
        status: p.status,
        createdAt: new Date(p.created_at).toISOString(),
      })),
      tracks,
    });
  } catch (error) {
    console.error("[CREATORS_COMPOSER_GET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load Composer Studio workspace." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await getAuthenticatedCreator({ requiredRole: "composer" });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;
    const body = await req.json().catch(() => null);
    const action = String(body?.action ?? "");

    if (action === "create_asset") {
      const title = String(body?.title ?? "").trim();
      const assetKind = String(body?.assetKind ?? "Melody Demo");
      const versionLabel = String(body?.versionLabel ?? "v1").trim();
      const bpm = body?.bpm ? Number(body.bpm) : null;
      const musicalKey = body?.musicalKey
        ? String(body.musicalKey).trim()
        : null;
      const storagePath = String(body?.storagePath ?? "").trim();
      const trackId = body?.trackId ? Number(body.trackId) : null;

      if (
        !title ||
        !storagePath ||
        !["Melody Demo", "Vocal Guide", "MIDI", "Chord Sheet"].includes(
          assetKind
        )
      ) {
        return NextResponse.json(
          { error: "Title, asset type, and uploaded file are required." },
          { status: 400 }
        );
      }

      await queryCreatorDb(
        `INSERT INTO creators.composer_assets
           (creator_id, track_id, title, asset_kind, version_label, bpm, musical_key, storage_path)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          creatorId,
          trackId,
          title,
          assetKind,
          versionLabel || "v1",
          bpm && Number.isFinite(bpm) ? bpm : null,
          musicalKey,
          storagePath,
        ]
      );

      await logCreatorActivity(
        creatorId,
        "composition_uploaded",
        `Added ${assetKind} (${versionLabel}) "${title}" to Composition Vault`
      );
      return NextResponse.json({ success: true }, { status: 201 });
    }

    if (action === "submit_pitch") {
      const briefId = Number(body?.briefId);
      const assetId = body?.assetId ? Number(body.assetId) : null;
      const pitchNote = String(body?.pitchNote ?? "").trim();

      if (!Number.isInteger(briefId) || !pitchNote) {
        return NextResponse.json(
          { error: "Brief and pitch notes are required." },
          { status: 400 }
        );
      }

      const brief = await queryCreatorOne<{ id: number; title: string; status: string }>(
        `SELECT id::int, title, status FROM creators.sync_briefs WHERE id = $1`,
        [briefId]
      );

      if (!brief || brief.status !== "open") {
        return NextResponse.json(
          { error: "This sync brief is no longer open for submissions." },
          { status: 400 }
        );
      }

      await queryCreatorDb(
        `INSERT INTO creators.sync_pitches (brief_id, creator_id, asset_id, pitch_note)
         VALUES ($1, $2, $3, $4)`,
        [briefId, creatorId, assetId, pitchNote]
      );

      await logCreatorActivity(
        creatorId,
        "sync_pitch_submitted",
        `Submitted pitch for sync brief "${brief.title}"`
      );
      return NextResponse.json({ success: true }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("[CREATORS_COMPOSER_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Composer Studio action failed." },
      { status: 500 }
    );
  }
}

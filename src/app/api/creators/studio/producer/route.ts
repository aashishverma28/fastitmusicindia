import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import { logCreatorActivity, queryCreatorDb, queryCreatorOne, withCreatorTransaction } from "@/data/creators/db";

export const dynamic = "force-dynamic";

const DEFAULT_QC_TEMPLATES = [
  {
    checkKey: "wav_spec",
    label: "Master Format & Sample Rate",
    specTarget: "24-bit / 48 kHz Uncompressed WAV",
  },
  {
    checkKey: "loudness_lufs",
    label: "Streaming Loudness Target",
    specTarget: "-14.0 LUFS (±1.0 LU) Integrated",
  },
  {
    checkKey: "true_peak",
    label: "True Peak Ceiling",
    specTarget: "Max -1.0 dBTP (Zero Inter-Sample Clipping)",
  },
  {
    checkKey: "silence_trim",
    label: "Head/Tail Trim & Fade",
    specTarget: "Clean 0.2s–0.5s tail, no abrupt cutoffs",
  },
  {
    checkKey: "sample_clearance",
    label: "Third-Party Sample & Loop Clearance",
    specTarget: "100% Original or Cleared License Attached",
  },
];

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator({ requiredRole: "producer" });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const [deliverables, qcItems, timestampNotes, tracks] = await Promise.all([
      queryCreatorDb<{
        id: number;
        track_id: number | null;
        track_title: string | null;
        title: string;
        asset_type: "WAV Master" | "Stems" | "Instrumental";
        version_label: string;
        sample_rate: string;
        bit_depth: string;
        lufs: string | null;
        storage_path: string;
        file_size_bytes: string;
        created_at: string;
      }>(
        `SELECT d.id::int, d.track_id::int, t.title AS track_title, d.title,
                d.asset_type, d.version_label, d.sample_rate, d.bit_depth,
                d.lufs::text, d.storage_path, d.file_size_bytes::text, d.created_at
         FROM creators.producer_deliverables d
         LEFT JOIN creators.catalog_tracks t ON t.id = d.track_id
         WHERE d.creator_id = $1
         ORDER BY d.created_at DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        deliverable_id: number | null;
        track_id: number | null;
        check_key: string;
        label: string;
        spec_target: string;
        is_passed: boolean;
        sample_clearance_required: boolean;
        sample_clearance_notes: string | null;
        clearance_doc_path: string | null;
        updated_at: string;
      }>(
        `SELECT id::int, deliverable_id::int, track_id::int, check_key, label,
                spec_target, is_passed, sample_clearance_required,
                sample_clearance_notes, clearance_doc_path, updated_at
         FROM creators.audio_qc_items
         WHERE creator_id = $1
         ORDER BY id ASC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        deliverable_id: number | null;
        track_id: number | null;
        author_name: string;
        author_role: string;
        timestamp_seconds: number;
        note: string;
        is_resolved: boolean;
        creator_reply: string | null;
        created_at: string;
      }>(
        `SELECT n.id::int, n.deliverable_id::int, n.track_id::int,
                n.author_name, n.author_role, n.timestamp_seconds,
                n.note, n.is_resolved, n.creator_reply, n.created_at
         FROM creators.timestamp_notes n
         LEFT JOIN creators.producer_deliverables d ON d.id = n.deliverable_id
         LEFT JOIN creators.track_credits tc ON tc.track_id = n.track_id
         WHERE d.creator_id = $1 OR tc.creator_id = $1
         ORDER BY n.timestamp_seconds ASC, n.created_at DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        title: string;
        audio_preview_url: string | null;
      }>(
        `SELECT t.id::int, t.title, t.audio_preview_url
         FROM creators.track_credits tc
         JOIN creators.catalog_tracks t ON t.id = tc.track_id
         WHERE tc.creator_id = $1
         ORDER BY t.created_at DESC`,
        [creatorId]
      ),
    ]);

    return NextResponse.json({
      deliverables: deliverables.map((d) => ({
        id: d.id,
        trackId: d.track_id,
        trackTitle: d.track_title,
        title: d.title,
        assetType: d.asset_type,
        versionLabel: d.version_label,
        sampleRate: d.sample_rate,
        bitDepth: d.bit_depth,
        lufs: d.lufs ? Number(d.lufs) : null,
        storagePath: d.storage_path,
        fileSizeBytes: Number(d.file_size_bytes),
        createdAt: new Date(d.created_at).toISOString(),
      })),
      qcItems: qcItems.map((q) => ({
        id: q.id,
        deliverableId: q.deliverable_id,
        trackId: q.track_id,
        checkKey: q.check_key,
        label: q.label,
        specTarget: q.spec_target,
        isPassed: q.is_passed,
        sampleClearanceRequired: q.sample_clearance_required,
        sampleClearanceNotes: q.sample_clearance_notes,
        clearanceDocPath: q.clearance_doc_path,
        updatedAt: new Date(q.updated_at).toISOString(),
      })),
      timestampNotes: timestampNotes.map((n) => ({
        id: n.id,
        deliverableId: n.deliverable_id,
        trackId: n.track_id,
        authorName: n.author_name,
        authorRole: n.author_role,
        timestampSeconds: n.timestamp_seconds,
        note: n.note,
        isResolved: n.is_resolved,
        creatorReply: n.creator_reply,
        createdAt: new Date(n.created_at).toISOString(),
      })),
      tracks: tracks.map((t) => ({
        id: t.id,
        title: t.title,
        audioPreviewUrl: t.audio_preview_url,
      })),
    });
  } catch (error) {
    console.error("[CREATORS_PRODUCER_GET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load Producer Studio workspace." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await getAuthenticatedCreator({ requiredRole: "producer" });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;
    const body = await req.json().catch(() => null);
    const action = String(body?.action ?? "");

    if (action === "create_deliverable") {
      const title = String(body?.title ?? "").trim();
      const assetType = String(body?.assetType ?? "WAV Master");
      const versionLabel = String(body?.versionLabel ?? "v1").trim();
      const sampleRate = String(body?.sampleRate ?? "48 kHz").trim();
      const bitDepth = String(body?.bitDepth ?? "24-bit").trim();
      const lufs = Number(body?.lufs ?? -14);
      const storagePath = String(body?.storagePath ?? "").trim();
      const fileSizeBytes = Number(body?.fileSizeBytes ?? 0);
      const trackId = body?.trackId ? Number(body.trackId) : null;

      if (
        !title ||
        !storagePath ||
        !["WAV Master", "Stems", "Instrumental"].includes(assetType)
      ) {
        return NextResponse.json(
          { error: "Title, asset type, and uploaded file are required." },
          { status: 400 }
        );
      }

      await withCreatorTransaction(async (client) => {
        const delivRes = await client.query<{ id: number }>(
          `INSERT INTO creators.producer_deliverables
             (track_id, creator_id, title, asset_type, version_label, sample_rate, bit_depth, lufs, storage_path, file_size_bytes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id::int`,
          [
            trackId,
            creatorId,
            title,
            assetType,
            versionLabel || "v1",
            sampleRate,
            bitDepth,
            Number.isFinite(lufs) ? lufs : -14,
            storagePath,
            Number.isFinite(fileSizeBytes) ? fileSizeBytes : 0,
          ]
        );
        const deliverableId = delivRes.rows[0].id;

        for (const tpl of DEFAULT_QC_TEMPLATES) {
          await client.query(
            `INSERT INTO creators.audio_qc_items
               (deliverable_id, creator_id, track_id, check_key, label, spec_target, is_passed)
             VALUES ($1, $2, $3, $4, $5, $6, false)`,
            [
              deliverableId,
              creatorId,
              trackId,
              tpl.checkKey,
              tpl.label,
              tpl.specTarget,
            ]
          );
        }
      });

      await logCreatorActivity(
        creatorId,
        "deliverable_uploaded",
        `Uploaded ${assetType} (${versionLabel}) for "${title}"`
      );
      return NextResponse.json({ success: true }, { status: 201 });
    }

    if (action === "update_qc") {
      const qcItemId = Number(body?.qcItemId);
      const isPassed = Boolean(body?.isPassed);
      const sampleClearanceRequired = Boolean(body?.sampleClearanceRequired);
      const sampleClearanceNotes = body?.sampleClearanceNotes
        ? String(body.sampleClearanceNotes).trim()
        : null;

      if (!Number.isInteger(qcItemId)) {
        return NextResponse.json({ error: "Invalid QC item." }, { status: 400 });
      }

      const updated = await queryCreatorOne<{ id: number }>(
        `UPDATE creators.audio_qc_items
         SET is_passed = $1,
             sample_clearance_required = $2,
             sample_clearance_notes = COALESCE($3, sample_clearance_notes),
             updated_at = now()
         WHERE id = $4 AND creator_id = $5
         RETURNING id::int`,
        [
          isPassed,
          sampleClearanceRequired,
          sampleClearanceNotes,
          qcItemId,
          creatorId,
        ]
      );

      if (!updated) {
        return NextResponse.json(
          { error: "QC item not found." },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true });
    }

    if (action === "add_note") {
      const deliverableId = body?.deliverableId
        ? Number(body.deliverableId)
        : null;
      const trackId = body?.trackId ? Number(body.trackId) : null;
      const timestampSeconds = Math.max(
        0,
        Math.floor(Number(body?.timestampSeconds ?? 0))
      );
      const note = String(body?.note ?? "").trim();

      if (!note || (!deliverableId && !trackId)) {
        return NextResponse.json(
          { error: "Select a deliverable or track and enter a note." },
          { status: 400 }
        );
      }

      await queryCreatorDb(
        `INSERT INTO creators.timestamp_notes
           (deliverable_id, track_id, author_name, author_role, timestamp_seconds, note)
         VALUES ($1, $2, $3, 'Producer', $4, $5)`,
        [
          deliverableId,
          trackId,
          auth.account.stageName || auth.account.fullName,
          timestampSeconds,
          note,
        ]
      );

      await logCreatorActivity(
        creatorId,
        "timestamp_note",
        `Added studio mix note at ${Math.floor(timestampSeconds / 60)}:${String(timestampSeconds % 60).padStart(2, "0")}`
      );
      return NextResponse.json({ success: true }, { status: 201 });
    }

    if (action === "reply_note") {
      const noteId = Number(body?.noteId);
      const creatorReply = String(body?.creatorReply ?? "").trim();
      const isResolved = Boolean(body?.isResolved);

      if (!Number.isInteger(noteId)) {
        return NextResponse.json({ error: "Invalid note ID." }, { status: 400 });
      }

      await queryCreatorDb(
        `UPDATE creators.timestamp_notes n
         SET creator_reply = COALESCE(NULLIF($1, ''), n.creator_reply),
             is_resolved = $2
         WHERE n.id = $3
           AND (
             EXISTS (
               SELECT 1 FROM creators.producer_deliverables d
               WHERE d.id = n.deliverable_id AND d.creator_id = $4
             )
             OR EXISTS (
               SELECT 1 FROM creators.track_credits tc
               WHERE tc.track_id = n.track_id AND tc.creator_id = $4
             )
           )`,
        [creatorReply, isResolved, noteId, creatorId]
      );

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("[CREATORS_PRODUCER_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Producer Studio action failed." },
      { status: 500 }
    );
  }
}

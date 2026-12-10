import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import {
  logCreatorActivity,
  queryCreatorDb,
  queryCreatorOne,
  withCreatorTransaction,
} from "@/data/creators/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator({ requiredRole: "lyricist" });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const [workRows, versionRows, commentRows, tracks] = await Promise.all([
      queryCreatorDb<{
        id: number;
        track_id: number | null;
        track_title: string | null;
        title: string;
        script_language: "Assamese" | "Bengali" | "Hindi" | "Romanised";
        current_version: number;
        lyrics_utf8: string;
        lrc_content: string;
        approval_status:
          | "draft"
          | "submitted"
          | "revision_requested"
          | "approved";
        updated_at: string;
      }>(
        `SELECT w.id::int, w.track_id::int, t.title AS track_title, w.title,
                w.script_language, w.current_version, w.lyrics_utf8,
                w.lrc_content, w.approval_status, w.updated_at
         FROM creators.lyric_works w
         LEFT JOIN creators.catalog_tracks t ON t.id = w.track_id
         WHERE w.creator_id = $1
         ORDER BY w.updated_at DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        lyric_work_id: number;
        version_number: number;
        lyrics_utf8: string;
        lrc_content: string;
        change_summary: string | null;
        created_at: string;
      }>(
        `SELECT v.id::int, v.lyric_work_id::int, v.version_number,
                v.lyrics_utf8, v.lrc_content, v.change_summary, v.created_at
         FROM creators.lyric_versions v
         JOIN creators.lyric_works w ON w.id = v.lyric_work_id
         WHERE w.creator_id = $1
         ORDER BY v.version_number DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        lyric_work_id: number;
        line_number: number;
        line_excerpt: string | null;
        reviewer_name: string;
        comment: string;
        status: "open" | "resolved";
        created_at: string;
      }>(
        `SELECT c.id::int, c.lyric_work_id::int, c.line_number,
                c.line_excerpt, c.reviewer_name, c.comment, c.status, c.created_at
         FROM creators.lyric_comments c
         JOIN creators.lyric_works w ON w.id = c.lyric_work_id
         WHERE w.creator_id = $1
         ORDER BY c.line_number ASC, c.created_at DESC`,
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
      works: workRows.map((w) => ({
        id: w.id,
        trackId: w.track_id,
        trackTitle: w.track_title,
        title: w.title,
        scriptLanguage: w.script_language,
        currentVersion: w.current_version,
        lyricsUtf8: w.lyrics_utf8,
        lrcContent: w.lrc_content,
        approvalStatus: w.approval_status,
        updatedAt: new Date(w.updated_at).toISOString(),
        versions: versionRows
          .filter((v) => v.lyric_work_id === w.id)
          .map((v) => ({
            id: v.id,
            versionNumber: v.version_number,
            lyricsUtf8: v.lyrics_utf8,
            lrcContent: v.lrc_content,
            changeSummary: v.change_summary,
            createdAt: new Date(v.created_at).toISOString(),
          })),
        comments: commentRows
          .filter((c) => c.lyric_work_id === w.id)
          .map((c) => ({
            id: c.id,
            lineNumber: c.line_number,
            lineExcerpt: c.line_excerpt,
            reviewerName: c.reviewer_name,
            comment: c.comment,
            status: c.status,
            createdAt: new Date(c.created_at).toISOString(),
          })),
      })),
      tracks,
    });
  } catch (error) {
    console.error("[CREATORS_LYRICIST_GET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load Lyricist Studio workspace." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await getAuthenticatedCreator({ requiredRole: "lyricist" });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;
    const body = await req.json().catch(() => null);
    const action = String(body?.action ?? "");

    if (action === "save_work") {
      const workId = body?.workId ? Number(body.workId) : null;
      const trackId = body?.trackId ? Number(body.trackId) : null;
      const title = String(body?.title ?? "").trim();
      const scriptLanguage = String(body?.scriptLanguage ?? "Hindi");
      const lyricsUtf8 = String(body?.lyricsUtf8 ?? "");
      const lrcContent = String(body?.lrcContent ?? "");
      const changeSummary =
        String(body?.changeSummary ?? "").trim() || "Updated lyric sheet";
      const approvalStatus =
        body?.approvalStatus === "submitted" ? "submitted" : "draft";

      if (
        !title ||
        !["Assamese", "Bengali", "Hindi", "Romanised"].includes(scriptLanguage)
      ) {
        return NextResponse.json(
          { error: "Title and valid script language are required." },
          { status: 400 }
        );
      }

      const savedId = await withCreatorTransaction(async (client) => {
        if (workId && Number.isInteger(workId)) {
          const existing = await client.query<{
            id: number;
            current_version: number;
          }>(
            `SELECT id::int, current_version FROM creators.lyric_works
             WHERE id = $1 AND creator_id = $2 FOR UPDATE`,
            [workId, creatorId]
          );

          if (existing.rows.length === 0) {
            throw new Error("NOT_FOUND");
          }

          const nextVersion = existing.rows[0].current_version + 1;
          await client.query(
            `UPDATE creators.lyric_works
             SET title = $1,
                 track_id = $2,
                 script_language = $3,
                 current_version = $4,
                 lyrics_utf8 = $5,
                 lrc_content = $6,
                 approval_status = $7,
                 updated_at = now()
             WHERE id = $8`,
            [
              title,
              trackId,
              scriptLanguage,
              nextVersion,
              lyricsUtf8,
              lrcContent,
              approvalStatus,
              workId,
            ]
          );

          await client.query(
            `INSERT INTO creators.lyric_versions
               (lyric_work_id, version_number, lyrics_utf8, lrc_content, change_summary)
             VALUES ($1, $2, $3, $4, $5)`,
            [workId, nextVersion, lyricsUtf8, lrcContent, changeSummary]
          );

          return workId;
        }

        const inserted = await client.query<{ id: number }>(
          `INSERT INTO creators.lyric_works
             (track_id, creator_id, title, script_language, current_version, lyrics_utf8, lrc_content, approval_status)
           VALUES ($1, $2, $3, $4, 1, $5, $6, $7)
           RETURNING id::int`,
          [
            trackId,
            creatorId,
            title,
            scriptLanguage,
            lyricsUtf8,
            lrcContent,
            approvalStatus,
          ]
        );
        const newWorkId = inserted.rows[0].id;

        await client.query(
          `INSERT INTO creators.lyric_versions
             (lyric_work_id, version_number, lyrics_utf8, lrc_content, change_summary)
           VALUES ($1, 1, $2, $3, $4)`,
          [newWorkId, lyricsUtf8, lrcContent, changeSummary]
        );

        return newWorkId;
      });

      await logCreatorActivity(
        creatorId,
        "lyrics_saved",
        `Saved ${scriptLanguage} lyrics for "${title}" (${approvalStatus})`
      );

      return NextResponse.json({ success: true, workId: savedId });
    }

    if (action === "resolve_comment") {
      const commentId = Number(body?.commentId);
      const status = body?.status === "open" ? "open" : "resolved";

      if (!Number.isInteger(commentId)) {
        return NextResponse.json(
          { error: "Invalid comment ID." },
          { status: 400 }
        );
      }

      const row = await queryCreatorOne<{ id: number }>(
        `UPDATE creators.lyric_comments c
         SET status = $1
         FROM creators.lyric_works w
         WHERE c.lyric_work_id = w.id AND c.id = $2 AND w.creator_id = $3
         RETURNING c.id::int`,
        [status, commentId, creatorId]
      );

      if (!row) {
        return NextResponse.json(
          { error: "Lyric comment not found." },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Lyric document not found." },
        { status: 404 }
      );
    }
    console.error("[CREATORS_LYRICIST_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Lyricist Studio action failed." },
      { status: 500 }
    );
  }
}

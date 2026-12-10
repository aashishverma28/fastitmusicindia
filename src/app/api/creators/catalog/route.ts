import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import { logCreatorActivity, queryCreatorDb, queryCreatorOne } from "@/data/creators/db";
import type { CreatorRole, TrackStatus } from "@/data/creators/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const [trackRows, discrepancyRows] = await Promise.all([
      queryCreatorDb<{
        id: number;
        title: string;
        primary_artist: string;
        language: string;
        status: TrackStatus;
        isrc: string | null;
        iswc: string | null;
        c_line: string;
        p_line: string;
        credited_roles: string[];
        spotify_url: string | null;
        apple_music_url: string | null;
        youtube_music_url: string | null;
        jiosaavn_url: string | null;
        gaana_url: string | null;
        wynk_url: string | null;
        audio_preview_url: string | null;
        release_date: string | null;
      }>(
        `SELECT t.id::int, t.title, t.primary_artist, t.language, t.status,
                t.isrc, t.iswc, t.c_line, t.p_line, tc.credited_roles,
                t.spotify_url, t.apple_music_url, t.youtube_music_url,
                t.jiosaavn_url, t.gaana_url, t.wynk_url, t.audio_preview_url,
                t.release_date::text
         FROM creators.track_credits tc
         JOIN creators.catalog_tracks t ON t.id = tc.track_id
         WHERE tc.creator_id = $1
         ORDER BY t.created_at DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        track_id: number;
        track_title: string;
        claimed_role: string;
        description: string;
        status: string;
        created_at: string;
      }>(
        `SELECT r.id::int, r.track_id::int, t.title AS track_title,
                r.claimed_role, r.description, r.status, r.created_at
         FROM creators.credit_discrepancy_reports r
         JOIN creators.catalog_tracks t ON t.id = r.track_id
         WHERE r.creator_id = $1
         ORDER BY r.created_at DESC`,
        [creatorId]
      ),
    ]);

    return NextResponse.json({
      tracks: trackRows.map((t) => ({
        id: t.id,
        title: t.title,
        primaryArtist: t.primary_artist,
        language: t.language,
        status: t.status,
        isrc: t.isrc,
        iswc: t.iswc,
        cLine: t.c_line,
        pLine: t.p_line,
        creditedRoles: (t.credited_roles || []).filter(
          (r): r is CreatorRole =>
            r === "producer" || r === "composer" || r === "lyricist"
        ),
        dspLinks: {
          spotify: t.spotify_url,
          appleMusic: t.apple_music_url,
          youtubeMusic: t.youtube_music_url,
          jiosaavn: t.jiosaavn_url,
          gaana: t.gaana_url,
          wynk: t.wynk_url,
        },
        audioPreviewUrl: t.audio_preview_url,
        releaseDate: t.release_date,
      })),
      discrepancies: discrepancyRows.map((d) => ({
        id: d.id,
        trackId: d.track_id,
        trackTitle: d.track_title,
        claimedRole: d.claimed_role,
        description: d.description,
        status: d.status,
        createdAt: new Date(d.created_at).toISOString(),
      })),
    });
  } catch (error) {
    console.error("[CREATORS_CATALOG_GET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load catalog credits." },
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
    const trackId = Number(body?.trackId);
    const claimedRole = String(body?.claimedRole ?? "").trim();
    const description = String(body?.description ?? "").trim();

    if (!Number.isInteger(trackId) || !claimedRole || !description) {
      return NextResponse.json(
        { error: "Track, claimed role, and discrepancy details are required." },
        { status: 400 }
      );
    }

    const track = await queryCreatorOne<{ id: number; title: string }>(
      `SELECT t.id::int, t.title
       FROM creators.track_credits tc
       JOIN creators.catalog_tracks t ON t.id = tc.track_id
       WHERE tc.creator_id = $1 AND t.id = $2`,
      [creatorId, trackId]
    );

    if (!track) {
      return NextResponse.json(
        { error: "Track not found in your catalog." },
        { status: 404 }
      );
    }

    const inserted = await queryCreatorOne<{
      id: number;
      track_id: number;
      claimed_role: string;
      description: string;
      status: string;
      created_at: string;
    }>(
      `INSERT INTO creators.credit_discrepancy_reports
         (track_id, creator_id, claimed_role, description)
       VALUES ($1, $2, $3, $4)
       RETURNING id::int, track_id::int, claimed_role, description, status, created_at`,
      [trackId, creatorId, claimedRole, description]
    );

    await logCreatorActivity(
      creatorId,
      "credit_discrepancy",
      `Submitted credit discrepancy report for "${track.title}" (${claimedRole})`
    );

    return NextResponse.json(
      {
        discrepancy: {
          id: inserted!.id,
          trackId: inserted!.track_id,
          trackTitle: track.title,
          claimedRole: inserted!.claimed_role,
          description: inserted!.description,
          status: inserted!.status,
          createdAt: new Date(inserted!.created_at).toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[CREATORS_CATALOG_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to submit credit discrepancy report." },
      { status: 500 }
    );
  }
}

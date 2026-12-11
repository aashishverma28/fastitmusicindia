import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

interface TrackPayload {
  id?: string;
  trackNumber?: number;
  title?: string;
  audioFileUrl?: string;
  duration?: number | string;
  featuredArtists?: string;
  lyricist?: string;
  composer?: string;
  producer?: string;
  mixer?: string;
  master?: string;
}

function isWavUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== "string") return false;
  const cleanUrl = url.split("?")[0].split("#")[0].trim().toLowerCase();
  return cleanUrl.endsWith(".wav");
}

function getYouTubeId(url: string | undefined | null): string {
  if (!url || typeof url !== "string") return "";
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : "";
}

function normalizeOptionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeDuration(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0;
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || (session.user.role !== "ARTIST" && session.user.role !== "LABEL")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      artistId: selectedArtistId,
      title,
      type,
      albumTitle,
      genre,
      subGenre,
      language,
      releaseDate,
      copyrightHolder,
      copyrightYear,
      isExplicit,
      artworkUrl,
      tracks,
      // Legacy / Label fields preserved for Label portal compatibility
      youtubeUrl,
      spotifyUrl,
      appleMusicUrl,
      ytMusicUrl,
      jioSaavnUrl,
    } = body;

    const cleanTitle = typeof title === "string" ? title.trim() : "";
    const cleanType = typeof type === "string" ? type.trim() : "Single";
    const cleanAlbumTitle = cleanType === "Album" ? normalizeOptionalText(albumTitle) : null;
    const cleanGenre = typeof genre === "string" ? genre.trim() : "";
    const cleanLanguage = typeof language === "string" ? language.trim() : "";
    const parsedReleaseDate = releaseDate ? new Date(releaseDate) : null;

    if (!cleanTitle || !cleanType || !cleanGenre || !cleanLanguage || !parsedReleaseDate || Number.isNaN(parsedReleaseDate.getTime())) {
      return NextResponse.json(
        { error: "Release title, type, genre, language, and a valid release date are required." },
        { status: 400 }
      );
    }

    if (cleanType === "Album" && !cleanAlbumTitle) {
      return NextResponse.json({ error: "Album title is required when release type is Album." }, { status: 400 });
    }

    // Find the profile ID for the current user
    let artistId: string | null = null;
    let labelId: string | null = null;
    let defaultCopyrightHolder = "Artist";

    if (session.user.role === "ARTIST") {
      const artist = await prisma.artistProfile.findUnique({
        where: { userId: session.user.id },
      });
      if (!artist) return NextResponse.json({ error: "Artist profile not found" }, { status: 404 });
      artistId = artist.id;
      defaultCopyrightHolder = artist.stageName || "Artist";
    } else {
      const label = await prisma.labelProfile.findUnique({
        where: { userId: session.user.id },
      });
      if (!label) return NextResponse.json({ error: "Label profile not found" }, { status: 404 });
      labelId = label.id;
      defaultCopyrightHolder = label.labelName || "Label";

      if (!selectedArtistId) {
        return NextResponse.json({ error: "Artist selection is required for label submissions" }, { status: 400 });
      }
      artistId = selectedArtistId;
    }

    const isArtistSubmission = session.user.role === "ARTIST";
    const trackPayloads: TrackPayload[] = Array.isArray(tracks) ? tracks : [];

    if (isArtistSubmission && trackPayloads.length === 0) {
      return NextResponse.json({ error: "At least one track with audio and credits is required." }, { status: 400 });
    }

    if (trackPayloads.length > 0) {
      for (let i = 0; i < trackPayloads.length; i++) {
        const track = trackPayloads[i];
        const trackTitle = (typeof track.title === "string" && track.title.trim()) || (trackPayloads.length === 1 ? cleanTitle : "");
        if (!trackTitle) {
          return NextResponse.json({ error: `Track ${i + 1} title is required.` }, { status: 400 });
        }
        if (!normalizeOptionalText(track.featuredArtists)) {
          return NextResponse.json({ error: `Track ${i + 1}: Artist name(s) are required.` }, { status: 400 });
        }
        if (!normalizeOptionalText(track.lyricist)) {
          return NextResponse.json({ error: `Track ${i + 1}: Writer / Lyricist credit is required.` }, { status: 400 });
        }
        if (!normalizeOptionalText(track.producer)) {
          return NextResponse.json({ error: `Track ${i + 1}: Music Producer credit is required.` }, { status: 400 });
        }
        if (!isWavUrl(track.audioFileUrl)) {
          return NextResponse.json({ error: `Track ${i + 1}: Please upload a valid .wav audio file.` }, { status: 400 });
        }
      }
    }

    const parsedYear = Number(copyrightYear);
    const finalCopyrightYear =
      Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100
        ? parsedYear
        : new Date().getFullYear();
    const finalCopyrightHolder = normalizeOptionalText(copyrightHolder) || defaultCopyrightHolder;

    const ytId = isArtistSubmission ? "" : getYouTubeId(youtubeUrl);
    const finalCoverArtUrl =
      normalizeOptionalText(artworkUrl) || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null);

    const tracksToCreate =
      trackPayloads.length > 0
        ? trackPayloads.map((track, index) => ({
            trackNumber: typeof track.trackNumber === "number" && track.trackNumber > 0 ? track.trackNumber : index + 1,
            title: (typeof track.title === "string" && track.title.trim()) || cleanTitle,
            audioFileUrl: track.audioFileUrl!.trim(),
            duration: normalizeDuration(track.duration),
            featuredArtists: normalizeOptionalText(track.featuredArtists),
            lyricist: normalizeOptionalText(track.lyricist),
            composer: normalizeOptionalText(track.composer),
            producer: normalizeOptionalText(track.producer),
            mixer: normalizeOptionalText(track.mixer),
            master: normalizeOptionalText(track.master),
          }))
        : [
            {
              trackNumber: 1,
              title: cleanTitle,
              audioFileUrl: normalizeOptionalText(youtubeUrl) || "https://mock-audio-url.mp3",
              duration: 180,
            },
          ];

    // Create Release with Tracks in a single operation
    const result = await prisma.release.create({
      data: {
        artistId: artistId as string,
        title: cleanTitle,
        type: cleanType,
        albumTitle: cleanAlbumTitle,
        genre: cleanGenre,
        subGenre: normalizeOptionalText(subGenre),
        language: cleanLanguage,
        releaseDate: parsedReleaseDate,
        copyrightHolder: finalCopyrightHolder,
        copyrightYear: finalCopyrightYear,
        isExplicit: Boolean(isExplicit),
        coverArtUrl: finalCoverArtUrl,
        youtubeUrl: isArtistSubmission ? null : normalizeOptionalText(youtubeUrl),
        spotifyUrl: isArtistSubmission ? null : normalizeOptionalText(spotifyUrl),
        appleMusicUrl: isArtistSubmission ? null : normalizeOptionalText(appleMusicUrl),
        ytMusicUrl: isArtistSubmission ? null : normalizeOptionalText(ytMusicUrl),
        jioSaavnUrl: isArtistSubmission ? null : normalizeOptionalText(jioSaavnUrl),
        status: "SUBMITTED",
        allowEdit: false,
        labelId,
        tracks: {
          create: tracksToCreate,
        },
      },
      include: {
        tracks: { orderBy: { trackNumber: "asc" } },
      },
    });

    return NextResponse.json({ success: true, releaseId: result.id, release: result });
  } catch (error: unknown) {
    console.error("Release submission error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: "Failed to submit release: " + message }, { status: 500 });
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const releases = await prisma.release.findMany({
      where: {
        OR: [{ artist: { userId: session.user.id } }, { label: { userId: session.user.id } }],
      },
      include: {
        artist: {
          select: {
            stageName: true,
          },
        },
        tracks: {
          orderBy: { trackNumber: "asc" },
        },
        revenues: {
          select: {
            id: true,
            platform: true,
            period: true,
            streams: true,
            revenueAmount: true,
            currency: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const formattedReleases = releases.map((rel) => ({
      ...rel,
      totalStreams: rel.revenues.reduce((sum, r) => sum + r.streams, 0),
      totalEarnings: rel.revenues.reduce((sum, r) => sum + r.revenueAmount, 0),
    }));

    return NextResponse.json({ releases: formattedReleases });
  } catch {
    return NextResponse.json({ error: "Failed to fetch releases" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      id,
      title,
      type,
      albumTitle,
      genre,
      subGenre,
      language,
      releaseDate,
      copyrightHolder,
      copyrightYear,
      isExplicit,
      artworkUrl,
      tracks,
      youtubeUrl,
      spotifyUrl,
      appleMusicUrl,
      ytMusicUrl,
      jioSaavnUrl,
    } = body;

    if (!id) {
      return NextResponse.json({ error: "Release ID is required" }, { status: 400 });
    }

    const existing = await prisma.release.findFirst({
      where: {
        id,
        OR: [{ artist: { userId: session.user.id } }, { label: { userId: session.user.id } }],
      },
      include: {
        tracks: { orderBy: { trackNumber: "asc" } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Release not found or access denied" }, { status: 404 });
    }

    if (!existing.allowEdit) {
      return NextResponse.json(
        {
          error:
            "Editing is locked after submission. Updates are only allowed when Admin asks you to update details.",
        },
        { status: 403 }
      );
    }

    const cleanTitle = typeof title === "string" ? title.trim() : existing.title;
    const cleanType = typeof type === "string" ? type.trim() : existing.type;
    const cleanAlbumTitle = cleanType === "Album" ? normalizeOptionalText(albumTitle) : null;
    const parsedReleaseDate = releaseDate ? new Date(releaseDate) : existing.releaseDate;

    if (!cleanTitle || !parsedReleaseDate || Number.isNaN(parsedReleaseDate.getTime())) {
      return NextResponse.json({ error: "Valid release title and date are required." }, { status: 400 });
    }

    if (cleanType === "Album" && !cleanAlbumTitle) {
      return NextResponse.json({ error: "Album title is required when release type is Album." }, { status: 400 });
    }

    const isArtistEdit = session.user.role === "ARTIST";
    const trackPayloads: TrackPayload[] = Array.isArray(tracks) ? tracks : [];

    if (trackPayloads.length > 0) {
      for (let i = 0; i < trackPayloads.length; i++) {
        const track = trackPayloads[i];
        const trackTitle = (typeof track.title === "string" && track.title.trim()) || (trackPayloads.length === 1 ? cleanTitle : "");
        if (!trackTitle) {
          return NextResponse.json({ error: `Track ${i + 1} title is required.` }, { status: 400 });
        }
        if (isArtistEdit) {
          if (!normalizeOptionalText(track.featuredArtists)) {
            return NextResponse.json({ error: `Track ${i + 1}: Artist name(s) are required.` }, { status: 400 });
          }
          if (!normalizeOptionalText(track.lyricist)) {
            return NextResponse.json({ error: `Track ${i + 1}: Writer / Lyricist credit is required.` }, { status: 400 });
          }
          if (!normalizeOptionalText(track.producer)) {
            return NextResponse.json({ error: `Track ${i + 1}: Music Producer credit is required.` }, { status: 400 });
          }
          if (!isWavUrl(track.audioFileUrl)) {
            return NextResponse.json({ error: `Track ${i + 1}: Please upload a valid .wav audio file.` }, { status: 400 });
          }
        }
      }
    }

    const parsedYear = Number(copyrightYear);
    const finalCopyrightYear =
      Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100
        ? parsedYear
        : existing.copyrightYear;

    const ytId = isArtistEdit ? "" : getYouTubeId(youtubeUrl);
    const finalCoverArtUrl =
      artworkUrl !== undefined
        ? normalizeOptionalText(artworkUrl) || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null)
        : existing.coverArtUrl;

    const updated = await prisma.$transaction(async (tx) => {
      const release = await tx.release.update({
        where: { id },
        data: {
          title: cleanTitle,
          type: cleanType,
          albumTitle: cleanAlbumTitle,
          genre: typeof genre === "string" && genre.trim() ? genre.trim() : existing.genre,
          subGenre: subGenre !== undefined ? normalizeOptionalText(subGenre) : existing.subGenre,
          language: typeof language === "string" && language.trim() ? language.trim() : existing.language,
          releaseDate: parsedReleaseDate,
          copyrightHolder: normalizeOptionalText(copyrightHolder) || existing.copyrightHolder,
          copyrightYear: finalCopyrightYear,
          isExplicit: typeof isExplicit === "boolean" ? isExplicit : existing.isExplicit,
          coverArtUrl: finalCoverArtUrl,
          youtubeUrl: isArtistEdit ? null : youtubeUrl !== undefined ? normalizeOptionalText(youtubeUrl) : existing.youtubeUrl,
          spotifyUrl: existing.spotifyUrl,
          appleMusicUrl: existing.appleMusicUrl,
          ytMusicUrl: existing.ytMusicUrl,
          jioSaavnUrl: existing.jioSaavnUrl,
          status: "SUBMITTED",
          allowEdit: false,
        },
      });

      if (trackPayloads.length > 0) {
        const existingTrackIds = new Set(existing.tracks.map((t) => t.id));
        const keptTrackIds = new Set<string>();

        for (let i = 0; i < trackPayloads.length; i++) {
          const track = trackPayloads[i];
          const trackData = {
            trackNumber: typeof track.trackNumber === "number" && track.trackNumber > 0 ? track.trackNumber : i + 1,
            title: (typeof track.title === "string" && track.title.trim()) || cleanTitle,
            audioFileUrl: track.audioFileUrl!.trim(),
            duration: normalizeDuration(track.duration),
            featuredArtists: normalizeOptionalText(track.featuredArtists),
            lyricist: normalizeOptionalText(track.lyricist),
            composer: normalizeOptionalText(track.composer),
            producer: normalizeOptionalText(track.producer),
            mixer: normalizeOptionalText(track.mixer),
            master: normalizeOptionalText(track.master),
          };

          if (track.id && existingTrackIds.has(track.id)) {
            keptTrackIds.add(track.id);
            await tx.track.update({
              where: { id: track.id },
              data: trackData,
            });
          } else {
            await tx.track.create({
              data: {
                releaseId: id,
                ...trackData,
              },
            });
          }
        }

        const removedTrackIds = existing.tracks.filter((t) => !keptTrackIds.has(t.id)).map((t) => t.id);
        if (removedTrackIds.length > 0) {
          await tx.track.deleteMany({
            where: { id: { in: removedTrackIds }, releaseId: id },
          });
        }
      } else if (!isArtistEdit && existing.tracks[0]) {
        await tx.track.update({
          where: { id: existing.tracks[0].id },
          data: {
            title: cleanTitle,
            audioFileUrl: normalizeOptionalText(youtubeUrl) || existing.tracks[0].audioFileUrl,
          },
        });
      }

      return tx.release.findUnique({
        where: { id: release.id },
        include: { tracks: { orderBy: { trackNumber: "asc" } } },
      });
    });

    return NextResponse.json({ success: true, release: updated });
  } catch (error: unknown) {
    console.error("Release update error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: "Failed to update release: " + message }, { status: 500 });
  }
}

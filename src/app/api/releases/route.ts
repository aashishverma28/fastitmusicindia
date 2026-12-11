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

interface NormalizedTrackData {
  trackNumber: number;
  title: string;
  audioFileUrl: string;
  duration: number;
  featuredArtists: string | null;
  lyricist: string | null;
  composer: string | null;
  producer: string | null;
  mixer: string | null;
  master: string | null;
}

function isWavUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== "string") return false;
  const cleanUrl = url.split("?")[0].split("#")[0].trim().toLowerCase();
  return cleanUrl.endsWith(".wav");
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

function validateAndNormalizeTracks(
  rawTracks: unknown,
  releaseTitle: string
): { tracks?: (NormalizedTrackData & { id?: string })[]; error?: string } {
  const trackPayloads: TrackPayload[] = Array.isArray(rawTracks) ? rawTracks : [];
  if (trackPayloads.length === 0) {
    return { error: "At least one track with audio and credits is required." };
  }

  const normalized: (NormalizedTrackData & { id?: string })[] = [];

  for (let i = 0; i < trackPayloads.length; i++) {
    const track = trackPayloads[i];
    const trackTitle =
      (typeof track.title === "string" && track.title.trim()) ||
      (trackPayloads.length === 1 ? releaseTitle : "");

    if (!trackTitle) {
      return { error: `Track ${i + 1} title is required.` };
    }
    if (!normalizeOptionalText(track.featuredArtists)) {
      return { error: `Track ${i + 1}: Artist name(s) are required.` };
    }
    if (!normalizeOptionalText(track.lyricist)) {
      return { error: `Track ${i + 1}: Writer / Lyricist credit is required.` };
    }
    if (!normalizeOptionalText(track.producer)) {
      return { error: `Track ${i + 1}: Music Producer credit is required.` };
    }
    if (!isWavUrl(track.audioFileUrl)) {
      return { error: `Track ${i + 1}: Please upload a valid .wav audio file.` };
    }

    normalized.push({
      id: typeof track.id === "string" && track.id.trim() ? track.id.trim() : undefined,
      trackNumber: typeof track.trackNumber === "number" && track.trackNumber > 0 ? track.trackNumber : i + 1,
      title: trackTitle,
      audioFileUrl: track.audioFileUrl!.trim(),
      duration: normalizeDuration(track.duration),
      featuredArtists: normalizeOptionalText(track.featuredArtists),
      lyricist: normalizeOptionalText(track.lyricist),
      composer: normalizeOptionalText(track.composer),
      producer: normalizeOptionalText(track.producer),
      mixer: normalizeOptionalText(track.mixer),
      master: normalizeOptionalText(track.master),
    });
  }

  return { tracks: normalized };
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
      pLine,
      copyrightYear,
      isExplicit,
      artworkUrl,
      tracks,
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

    const { tracks: normalizedTracks, error: trackValidationError } = validateAndNormalizeTracks(tracks, cleanTitle);
    if (trackValidationError || !normalizedTracks) {
      return NextResponse.json({ error: trackValidationError || "Invalid track data." }, { status: 400 });
    }

    const parsedYear = Number(copyrightYear);
    const finalCopyrightYear =
      Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100
        ? parsedYear
        : new Date().getFullYear();
    const finalCopyrightHolder = normalizeOptionalText(copyrightHolder) || defaultCopyrightHolder;
    const finalPLine = normalizeOptionalText(pLine);
    const finalCoverArtUrl = normalizeOptionalText(artworkUrl);

    const tracksToCreate = normalizedTracks.map((track) => ({
      trackNumber: track.trackNumber,
      title: track.title,
      audioFileUrl: track.audioFileUrl,
      duration: track.duration,
      featuredArtists: track.featuredArtists,
      lyricist: track.lyricist,
      composer: track.composer,
      producer: track.producer,
      mixer: track.mixer,
      master: track.master,
    }));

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
        pLine: finalPLine,
        copyrightYear: finalCopyrightYear,
        isExplicit: Boolean(isExplicit),
        coverArtUrl: finalCoverArtUrl,
        youtubeUrl: null,
        spotifyUrl: null,
        appleMusicUrl: null,
        ytMusicUrl: null,
        jioSaavnUrl: null,
        smartlinkUrl: null,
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
    if (!session || (session.user.role !== "ARTIST" && session.user.role !== "LABEL")) {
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
      pLine,
      copyrightYear,
      isExplicit,
      artworkUrl,
      tracks,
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

    const { tracks: normalizedTracks, error: trackValidationError } = validateAndNormalizeTracks(tracks, cleanTitle);
    if (trackValidationError || !normalizedTracks) {
      return NextResponse.json({ error: trackValidationError || "Invalid track data." }, { status: 400 });
    }

    const parsedYear = Number(copyrightYear);
    const finalCopyrightYear =
      Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100
        ? parsedYear
        : existing.copyrightYear;

    const finalCoverArtUrl =
      artworkUrl !== undefined ? normalizeOptionalText(artworkUrl) : existing.coverArtUrl;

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
          copyrightHolder:
            copyrightHolder !== undefined
              ? normalizeOptionalText(copyrightHolder) || existing.copyrightHolder
              : existing.copyrightHolder,
          pLine: pLine !== undefined ? normalizeOptionalText(pLine) : existing.pLine,
          copyrightYear: finalCopyrightYear,
          isExplicit: typeof isExplicit === "boolean" ? isExplicit : existing.isExplicit,
          coverArtUrl: finalCoverArtUrl,
          youtubeUrl: null,
          spotifyUrl: existing.spotifyUrl,
          appleMusicUrl: existing.appleMusicUrl,
          ytMusicUrl: existing.ytMusicUrl,
          jioSaavnUrl: existing.jioSaavnUrl,
          status: "SUBMITTED",
          allowEdit: false,
        },
      });

      const existingTrackIds = new Set(existing.tracks.map((t) => t.id));
      const keptTrackIds = new Set<string>();

      for (const track of normalizedTracks) {
        const trackData = {
          trackNumber: track.trackNumber,
          title: track.title,
          audioFileUrl: track.audioFileUrl,
          duration: track.duration,
          featuredArtists: track.featuredArtists,
          lyricist: track.lyricist,
          composer: track.composer,
          producer: track.producer,
          mixer: track.mixer,
          master: track.master,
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

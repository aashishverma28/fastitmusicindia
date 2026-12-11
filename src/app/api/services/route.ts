import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  isValidAppleMusicArtistUrl,
  isValidInstagramProfileUrl,
  isValidSpotifyArtistInput,
  normalizeInstagramHandle,
  normalizeText,
  ServiceRequestTypeValue,
  VALID_SERVICE_TYPES,
} from "@/lib/service-requests";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user.role !== "ARTIST" && session.user.role !== "LABEL")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role === "ARTIST") {
      const artist = await prisma.artistProfile.findUnique({
        where: { userId: session.user.id },
        select: {
          id: true,
          stageName: true,
          fullName: true,
          instagramUrl: true,
          spotifyUrl: true,
          appleMusicUrl: true,
        },
      });

      if (!artist) {
        return NextResponse.json({ error: "Artist profile not found" }, { status: 404 });
      }

      const [releases, requests] = await Promise.all([
        prisma.release.findMany({
          where: { artistId: artist.id },
          select: {
            id: true,
            title: true,
            albumTitle: true,
            type: true,
            status: true,
            isrc: true,
            artistId: true,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.serviceRequest.findMany({
          where: { artistId: artist.id },
          include: {
            artist: { select: { id: true, stageName: true } },
            label: { select: { id: true, labelName: true } },
            release: { select: { id: true, title: true, albumTitle: true, type: true, isrc: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return NextResponse.json({
        mode: "ARTIST",
        artist,
        artists: [artist],
        releases,
        requests,
      });
    }

    // LABEL mode
    const label = await prisma.labelProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true, labelName: true },
    });

    if (!label) {
      return NextResponse.json({ error: "Label profile not found" }, { status: 404 });
    }

    const artists = await prisma.artistProfile.findMany({
      where: {
        OR: [{ labelId: label.id }, { releases: { some: { labelId: label.id } } }],
      },
      select: {
        id: true,
        stageName: true,
        fullName: true,
        instagramUrl: true,
        spotifyUrl: true,
        appleMusicUrl: true,
      },
      orderBy: { stageName: "asc" },
    });

    const artistIds = artists.map((a) => a.id);

    const [releases, requests] = await Promise.all([
      prisma.release.findMany({
        where: {
          OR: [{ labelId: label.id }, ...(artistIds.length > 0 ? [{ artistId: { in: artistIds } }] : [])],
        },
        select: {
          id: true,
          title: true,
          albumTitle: true,
          type: true,
          status: true,
          isrc: true,
          artistId: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.serviceRequest.findMany({
        where: {
          OR: [{ labelId: label.id }, ...(artistIds.length > 0 ? [{ artistId: { in: artistIds } }] : [])],
        },
        include: {
          artist: { select: { id: true, stageName: true } },
          label: { select: { id: true, labelName: true } },
          release: { select: { id: true, title: true, albumTitle: true, type: true, isrc: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      mode: "LABEL",
      label,
      artists,
      releases,
      requests,
    });
  } catch (error) {
    console.error("Failed to fetch service requests:", error);
    return NextResponse.json({ error: "Failed to fetch service requests" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user.role !== "ARTIST" && session.user.role !== "LABEL")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const rawType = typeof body.serviceType === "string" ? body.serviceType.trim() : "";

    if (!VALID_SERVICE_TYPES.includes(rawType as ServiceRequestTypeValue)) {
      return NextResponse.json({ error: "Invalid service request type." }, { status: 400 });
    }
    const serviceType = rawType as ServiceRequestTypeValue;

    let targetArtistId: string | null = null;
    let labelId: string | null = null;

    if (session.user.role === "ARTIST") {
      const artist = await prisma.artistProfile.findUnique({
        where: { userId: session.user.id },
        select: { id: true, labelId: true },
      });
      if (!artist) {
        return NextResponse.json({ error: "Artist profile not found" }, { status: 404 });
      }
      targetArtistId = artist.id;
      labelId = artist.labelId || null;
    } else {
      const label = await prisma.labelProfile.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });
      if (!label) {
        return NextResponse.json({ error: "Label profile not found" }, { status: 404 });
      }
      labelId = label.id;

      const selectedArtistId = normalizeText(body.artistId);
      if (!selectedArtistId) {
        return NextResponse.json({ error: "Please select an artist from your roster." }, { status: 400 });
      }

      const rosterArtist = await prisma.artistProfile.findFirst({
        where: {
          id: selectedArtistId,
          OR: [{ labelId: label.id }, { releases: { some: { labelId: label.id } } }],
        },
        select: { id: true },
      });

      if (!rosterArtist) {
        return NextResponse.json(
          { error: "Selected artist was not found in your label roster." },
          { status: 403 }
        );
      }
      targetArtistId = rosterArtist.id;
    }

    const releaseId = normalizeText(body.releaseId);
    if (releaseId) {
      const ownedRelease = await prisma.release.findFirst({
        where: {
          id: releaseId,
          artistId: targetArtistId,
          ...(session.user.role === "LABEL" && labelId
            ? { OR: [{ labelId }, { artist: { labelId } }] }
            : {}),
        },
        select: { id: true },
      });
      if (!ownedRelease) {
        return NextResponse.json(
          { error: "Selected release does not belong to this artist." },
          { status: 400 }
        );
      }
    }

    const trackOrIsrc = normalizeText(body.trackOrIsrc);
    const notes = normalizeText(body.notes);
    const createNewProfile = Boolean(body.createNewProfile);

    let platforms = "";
    let instagramHandle: string | null = null;
    let instagramUrl: string | null = null;
    let spotifyArtistUrl: string | null = null;
    let appleMusicArtistUrl: string | null = null;

    if (serviceType === "INSTAGRAM_REEL_LINK") {
      instagramHandle = normalizeInstagramHandle(body.instagramHandle);
      instagramUrl = normalizeText(body.instagramUrl);

      if (!instagramHandle && !instagramUrl) {
        return NextResponse.json(
          { error: "Please enter an Instagram handle or Instagram profile URL." },
          { status: 400 }
        );
      }
      if (instagramUrl && !isValidInstagramProfileUrl(instagramUrl)) {
        return NextResponse.json(
          { error: "Please enter a valid Instagram profile URL (https://instagram.com/...)." },
          { status: 400 }
        );
      }
      if (!instagramHandle && instagramUrl) {
        try {
          const parsed = new URL(instagramUrl);
          const firstSegment = parsed.pathname.split("/").filter(Boolean)[0];
          if (firstSegment) instagramHandle = `@${firstSegment.replace(/^@+/, "")}`;
        } catch {
          // ignored
        }
      }
      platforms = "Instagram";
    } else {
      const requestedPlatforms: string[] = Array.isArray(body.platforms)
        ? body.platforms.filter((p: unknown) => p === "Spotify" || p === "Apple Music")
        : [];
      const uniquePlatforms = Array.from(new Set(requestedPlatforms));

      if (uniquePlatforms.length === 0) {
        return NextResponse.json(
          { error: "Please select Spotify, Apple Music, or both platforms to link." },
          { status: 400 }
        );
      }

      spotifyArtistUrl = normalizeText(body.spotifyArtistUrl);
      appleMusicArtistUrl = normalizeText(body.appleMusicArtistUrl);

      if (uniquePlatforms.includes("Spotify")) {
        if (!spotifyArtistUrl && !createNewProfile) {
          return NextResponse.json(
            { error: "Enter the Spotify Artist URL/URI or choose to create a new Spotify Artist profile." },
            { status: 400 }
          );
        }
        if (spotifyArtistUrl && !isValidSpotifyArtistInput(spotifyArtistUrl)) {
          return NextResponse.json(
            { error: "Please enter a valid Spotify artist link or URI (spotify:artist:...)." },
            { status: 400 }
          );
        }
      } else {
        spotifyArtistUrl = null;
      }

      if (uniquePlatforms.includes("Apple Music")) {
        if (!appleMusicArtistUrl && !createNewProfile) {
          return NextResponse.json(
            { error: "Enter the Apple Music Artist URL or choose to create a new Apple Music profile." },
            { status: 400 }
          );
        }
        if (appleMusicArtistUrl && !isValidAppleMusicArtistUrl(appleMusicArtistUrl)) {
          return NextResponse.json(
            { error: "Please enter a valid Apple Music artist link (https://music.apple.com/...)." },
            { status: 400 }
          );
        }
      } else {
        appleMusicArtistUrl = null;
      }

      platforms = uniquePlatforms.join(", ");
    }

    const created = await prisma.$transaction(async (tx) => {
      const request = await tx.serviceRequest.create({
        data: {
          requesterUserId: session.user.id,
          artistId: targetArtistId,
          labelId,
          releaseId,
          serviceType,
          platforms,
          instagramHandle,
          instagramUrl,
          spotifyArtistUrl,
          appleMusicArtistUrl,
          createNewProfile,
          trackOrIsrc,
          notes,
          status: "PENDING",
        },
        include: {
          artist: { select: { id: true, stageName: true } },
          label: { select: { id: true, labelName: true } },
          release: { select: { id: true, title: true, albumTitle: true, type: true, isrc: true } },
        },
      });

      const artistUpdates: {
        instagramUrl?: string;
        spotifyUrl?: string;
        appleMusicUrl?: string;
      } = {};
      if (instagramUrl) artistUpdates.instagramUrl = instagramUrl;
      if (spotifyArtistUrl) artistUpdates.spotifyUrl = spotifyArtistUrl;
      if (appleMusicArtistUrl) artistUpdates.appleMusicUrl = appleMusicArtistUrl;

      if (Object.keys(artistUpdates).length > 0) {
        await tx.artistProfile.update({
          where: { id: targetArtistId },
          data: artistUpdates,
        });
      }

      return request;
    });

    return NextResponse.json({ success: true, request: created });
  } catch (error: unknown) {
    console.error("Service request creation error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to submit linking request: " + message },
      { status: 500 }
    );
  }
}

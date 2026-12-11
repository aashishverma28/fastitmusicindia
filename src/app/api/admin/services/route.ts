import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  buildServiceStatusNotification,
  isValidAppleMusicArtistUrl,
  isValidInstagramProfileUrl,
  isValidSpotifyArtistInput,
  normalizeText,
  ServiceRequestStatusValue,
  ServiceRequestTypeValue,
  VALID_SERVICE_STATUSES,
} from "@/lib/service-requests";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const requests = await prisma.serviceRequest.findMany({
      include: {
        artist: {
          select: {
            id: true,
            userId: true,
            stageName: true,
            fullName: true,
            instagramUrl: true,
            spotifyUrl: true,
            appleMusicUrl: true,
          },
        },
        label: {
          select: {
            id: true,
            labelName: true,
          },
        },
        release: {
          select: {
            id: true,
            title: true,
            albumTitle: true,
            type: true,
            isrc: true,
          },
        },
        requester: {
          select: {
            email: true,
            username: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ requests });
  } catch (error) {
    console.error("Admin services fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch service requests" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const id = normalizeText(body.id);
    const statusRaw = normalizeText(body.status);

    if (!id || !statusRaw || !VALID_SERVICE_STATUSES.includes(statusRaw as ServiceRequestStatusValue)) {
      return NextResponse.json({ error: "Valid request ID and status are required." }, { status: 400 });
    }

    const status = statusRaw as ServiceRequestStatusValue;
    const adminNotes = normalizeText(body.adminNotes);
    const instagramUrl = body.instagramUrl !== undefined ? normalizeText(body.instagramUrl) : undefined;
    const spotifyArtistUrl =
      body.spotifyArtistUrl !== undefined ? normalizeText(body.spotifyArtistUrl) : undefined;
    const appleMusicArtistUrl =
      body.appleMusicArtistUrl !== undefined ? normalizeText(body.appleMusicArtistUrl) : undefined;

    if (instagramUrl && !isValidInstagramProfileUrl(instagramUrl)) {
      return NextResponse.json({ error: "Invalid Instagram URL provided." }, { status: 400 });
    }
    if (spotifyArtistUrl && !isValidSpotifyArtistInput(spotifyArtistUrl)) {
      return NextResponse.json({ error: "Invalid Spotify Artist URL/URI provided." }, { status: 400 });
    }
    if (appleMusicArtistUrl && !isValidAppleMusicArtistUrl(appleMusicArtistUrl)) {
      return NextResponse.json({ error: "Invalid Apple Music Artist URL provided." }, { status: 400 });
    }

    const existing = await prisma.serviceRequest.findUnique({
      where: { id },
      include: {
        artist: { select: { id: true, userId: true, stageName: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Service request not found" }, { status: 404 });
    }

    const resolvedAt = status === "COMPLETED" || status === "REJECTED" ? new Date() : null;
    const finalInstagramUrl = instagramUrl !== undefined ? instagramUrl : existing.instagramUrl;
    const finalSpotifyUrl = spotifyArtistUrl !== undefined ? spotifyArtistUrl : existing.spotifyArtistUrl;
    const finalAppleUrl =
      appleMusicArtistUrl !== undefined ? appleMusicArtistUrl : existing.appleMusicArtistUrl;

    const updated = await prisma.$transaction(async (tx) => {
      const request = await tx.serviceRequest.update({
        where: { id },
        data: {
          status,
          adminNotes,
          reviewedBy: session.user.id,
          resolvedAt,
          instagramUrl: finalInstagramUrl,
          spotifyArtistUrl: finalSpotifyUrl,
          appleMusicArtistUrl: finalAppleUrl,
        },
        include: {
          artist: {
            select: {
              id: true,
              userId: true,
              stageName: true,
              fullName: true,
              instagramUrl: true,
              spotifyUrl: true,
              appleMusicUrl: true,
            },
          },
          label: { select: { id: true, labelName: true } },
          release: { select: { id: true, title: true, albumTitle: true, type: true, isrc: true } },
          requester: { select: { email: true, username: true, role: true } },
        },
      });

      if (status === "COMPLETED") {
        const profileUpdates: {
          instagramUrl?: string;
          spotifyUrl?: string;
          appleMusicUrl?: string;
        } = {};
        if (finalInstagramUrl) profileUpdates.instagramUrl = finalInstagramUrl;
        if (finalSpotifyUrl) profileUpdates.spotifyUrl = finalSpotifyUrl;
        if (finalAppleUrl) profileUpdates.appleMusicUrl = finalAppleUrl;

        if (Object.keys(profileUpdates).length > 0) {
          await tx.artistProfile.update({
            where: { id: existing.artistId },
            data: profileUpdates,
          });
        }
      }

      const notificationPayload = buildServiceStatusNotification(
        status,
        existing.serviceType as ServiceRequestTypeValue,
        existing.artist.stageName,
        existing.platforms,
        adminNotes
      );

      const recipientIds = new Set<string>([existing.requesterUserId, existing.artist.userId]);
      for (const userId of recipientIds) {
        await tx.notification.create({
          data: {
            userId,
            ...notificationPayload,
          },
        });
      }

      return request;
    });

    return NextResponse.json({ success: true, request: updated });
  } catch (error: unknown) {
    console.error("Admin service update error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to update service request: " + message },
      { status: 500 }
    );
  }
}

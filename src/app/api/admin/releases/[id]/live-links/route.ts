import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { isValidExternalSmartlinkUrl } from "@/lib/release-form";

function normalizeOptionalUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isValidSpotifyUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "open.spotify.com" || parsed.hostname === "spotify.link")
    );
  } catch {
    return false;
  }
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

async function handleLiveLinksUpdate(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();

    const spotifyUrl = normalizeOptionalUrl(body.spotifyUrl);
    const appleMusicUrl = normalizeOptionalUrl(body.appleMusicUrl);
    const ytMusicUrl = normalizeOptionalUrl(body.ytMusicUrl);
    const jioSaavnUrl = normalizeOptionalUrl(body.jioSaavnUrl);
    const smartlinkUrl = normalizeOptionalUrl(body.smartlinkUrl);
    const isrc = normalizeOptionalUrl(body.isrc);
    const upc = normalizeOptionalUrl(body.upc);

    if (spotifyUrl && !isValidSpotifyUrl(spotifyUrl)) {
      return NextResponse.json(
        { error: "Please enter a valid Spotify URL (https://open.spotify.com/...)." },
        { status: 400 }
      );
    }

    if (smartlinkUrl && !isValidExternalSmartlinkUrl(smartlinkUrl)) {
      return NextResponse.json(
        { error: "Smartlink URL must be an https:// link from smartlink.fastitmusic.in or fastit.link." },
        { status: 400 }
      );
    }

    for (const [name, url] of [
      ["Apple Music URL", appleMusicUrl],
      ["YouTube Music URL", ytMusicUrl],
      ["JioSaavn URL", jioSaavnUrl],
    ] as const) {
      if (url && !isValidHttpUrl(url)) {
        return NextResponse.json({ error: `${name} must be a valid URL.` }, { status: 400 });
      }
    }

    const existing = await prisma.release.findUnique({
      where: { id },
      include: {
        artist: { select: { userId: true } },
        label: { select: { userId: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }

    if (existing.status !== "LIVE") {
      return NextResponse.json(
        { error: "Store links and Spotify link can only be added once the release is marked as Live." },
        { status: 400 }
      );
    }

    const spotifyNewlySet = Boolean(spotifyUrl && spotifyUrl !== existing.spotifyUrl);

    const updated = await prisma.release.update({
      where: { id },
      data: {
        spotifyUrl,
        appleMusicUrl,
        ytMusicUrl,
        jioSaavnUrl,
        ...(body.smartlinkUrl !== undefined ? { smartlinkUrl } : {}),
        isrc,
        upc,
      },
    });

    if (spotifyNewlySet) {
      const recipientUserIds = Array.from(
        new Set(
          [existing.artist?.userId, existing.label?.userId].filter((u): u is string => Boolean(u))
        )
      );
      if (recipientUserIds.length > 0) {
        try {
          await prisma.notification.createMany({
            data: recipientUserIds.map((userId) => ({
              userId,
              type: "SMARTLINK_READY",
              title: "Spotify Link Added — Create Smartlink Ready",
              message: `Admin added the Spotify link for "${existing.title}". Click Create Smartlink in your catalog to launch it on smartlink.fastitmusic.in.`,
            })),
          });
        } catch (notifErr) {
          console.warn("[ADMIN] Failed to create Spotify link notification:", notifErr);
        }
      }
    }

    return NextResponse.json({ success: true, release: updated });
  } catch (error: unknown) {
    console.error("Failed to save live links:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleLiveLinksUpdate(req, context);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleLiveLinksUpdate(req, context);
}

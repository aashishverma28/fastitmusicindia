import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
  EXTERNAL_SMARTLINK_CREATE_URL,
  isValidExternalSmartlinkUrl,
} from "@/lib/release-form";

async function saveExternalSmartlink(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const rawUrl = typeof body.smartlinkUrl === "string" ? body.smartlinkUrl.trim() : "";

    const release = await prisma.release.findFirst({
      where: {
        id,
        OR: [{ artist: { userId: session.user.id } }, { label: { userId: session.user.id } }],
      },
      select: {
        id: true,
        status: true,
        spotifyUrl: true,
        smartlinkUrl: true,
      },
    });

    if (!release) {
      return NextResponse.json({ error: "Release not found or access denied" }, { status: 404 });
    }

    if (release.status !== "LIVE" || !release.spotifyUrl) {
      return NextResponse.json(
        {
          error:
            "Smartlink can only be created once the song is marked as Live and Admin has added the Spotify link.",
        },
        { status: 400 }
      );
    }

    if (!rawUrl) {
      return NextResponse.json(
        {
          error: "Please enter a valid Smartlink URL from https://smartlink.fastitmusic.in/.",
          createUrl: EXTERNAL_SMARTLINK_CREATE_URL,
        },
        { status: 400 }
      );
    }

    if (!isValidExternalSmartlinkUrl(rawUrl)) {
      return NextResponse.json(
        {
          error:
            "Smartlink URL must be an https:// link from smartlink.fastitmusic.in or fastit.link.",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.release.update({
      where: { id: release.id },
      data: { smartlinkUrl: rawUrl },
      select: { id: true, smartlinkUrl: true },
    });

    return NextResponse.json({
      success: true,
      smartlinkUrl: updated.smartlinkUrl,
      createUrl: EXTERNAL_SMARTLINK_CREATE_URL,
    });
  } catch (error: unknown) {
    console.error("Failed to save external smartlink:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  return saveExternalSmartlink(req, context);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  return saveExternalSmartlink(req, context);
}

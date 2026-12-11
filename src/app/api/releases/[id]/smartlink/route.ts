import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

function toUrlSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    let body: { customSlug?: string } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const release = await prisma.release.findFirst({
      where: {
        id,
        OR: [{ artist: { userId: session.user.id } }, { label: { userId: session.user.id } }],
      },
      select: {
        id: true,
        title: true,
        status: true,
        spotifyUrl: true,
        smartlinkSlug: true,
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

    const requestedRawSlug =
      typeof body.customSlug === "string" && body.customSlug.trim() ? body.customSlug : "";

    if (!requestedRawSlug && release.smartlinkSlug) {
      return NextResponse.json({
        success: true,
        smartlinkSlug: release.smartlinkSlug,
        smartlinkPath: `/smartlink/${release.smartlinkSlug}`,
      });
    }

    const baseSlug = toUrlSlug(requestedRawSlug || release.title) || `release-${release.id.slice(-6)}`;
    let candidateSlug = baseSlug;

    const existingOwner = await prisma.release.findUnique({
      where: { smartlinkSlug: candidateSlug },
      select: { id: true },
    });

    if (existingOwner && existingOwner.id !== release.id) {
      if (requestedRawSlug) {
        return NextResponse.json(
          { error: "That custom Smartlink URL is already taken. Please choose another slug." },
          { status: 409 }
        );
      }
      candidateSlug = `${baseSlug}-${release.id.slice(-5).toLowerCase()}`;
    }

    const updated = await prisma.release.update({
      where: { id: release.id },
      data: { smartlinkSlug: candidateSlug },
      select: { id: true, smartlinkSlug: true },
    });

    return NextResponse.json({
      success: true,
      smartlinkSlug: updated.smartlinkSlug,
      smartlinkPath: `/smartlink/${updated.smartlinkSlug}`,
    });
  } catch (error: unknown) {
    console.error("Failed to create smartlink:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

export async function POST(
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
    const platform = typeof body.platform === "string" ? body.platform.trim() : "";
    const period = typeof body.period === "string" ? body.period.trim() : "";
    const streams = Number(body.streams);
    const revenueAmount = Number(body.revenueAmount);
    const currency =
      typeof body.currency === "string" && body.currency.trim()
        ? body.currency.trim().toUpperCase()
        : "INR";
    const trackId =
      typeof body.trackId === "string" && body.trackId.trim() ? body.trackId.trim() : null;

    if (!platform || !period) {
      return NextResponse.json(
        { error: "Platform and period (YYYY-MM) are required." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(streams) || streams < 0) {
      return NextResponse.json(
        { error: "Streams must be a non-negative whole number." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(revenueAmount) || revenueAmount < 0) {
      return NextResponse.json(
        { error: "Earning amount must be a non-negative valid number." },
        { status: 400 }
      );
    }

    const release = await prisma.release.findUnique({
      where: { id },
      include: {
        artist: { select: { id: true, userId: true } },
        label: { select: { id: true, userId: true } },
        tracks: { select: { id: true, title: true } },
      },
    });

    if (!release) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }

    if (release.status !== "LIVE") {
      return NextResponse.json(
        { error: "Song earnings can only be added once the release is marked as Live." },
        { status: 400 }
      );
    }

    if (trackId && !release.tracks.some((t) => t.id === trackId)) {
      return NextResponse.json(
        { error: "Selected track does not belong to this release." },
        { status: 400 }
      );
    }

    const createdRevenue = await prisma.revenue.create({
      data: {
        artistId: release.artistId,
        labelId: release.labelId,
        releaseId: release.id,
        trackId,
        platform,
        period,
        streams,
        revenueAmount,
        currency,
      },
      include: {
        track: { select: { id: true, title: true, trackNumber: true } },
      },
    });

    const recipientUserIds = Array.from(
      new Set([release.artist?.userId, release.label?.userId].filter((u): u is string => Boolean(u)))
    );

    if (recipientUserIds.length > 0) {
      try {
        await prisma.notification.createMany({
          data: recipientUserIds.map((userId) => ({
            userId,
            type: "RELEASE_EARNING",
            title: "New Song Earnings Added",
            message: `Earnings of ${currency} ${revenueAmount.toFixed(2)} (${streams.toLocaleString()} streams on ${platform} for ${period}) recorded for "${release.title}".`,
          })),
        });
      } catch (notifErr) {
        console.warn("[ADMIN] Failed to create earning notification:", notifErr);
      }
    }

    return NextResponse.json({ success: true, revenue: createdRevenue });
  } catch (error: unknown) {
    console.error("Failed to record song earning:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const revenueId = searchParams.get("revenueId")?.trim();

    if (!revenueId) {
      return NextResponse.json({ error: "revenueId is required" }, { status: 400 });
    }

    const deleted = await prisma.revenue.deleteMany({
      where: {
        id: revenueId,
        releaseId: id,
      },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "Earning record not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Failed to delete song earning:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

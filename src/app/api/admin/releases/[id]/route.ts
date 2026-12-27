import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  canManageAccountsAndReleases,
  deleteReleasesTx,
} from "@/lib/admin-deletion";

/**
 * Allows Admin and Staff (EMPLOYEE) to permanently remove an uploaded Release
 * along with its tracks, distribution rows, and release revenue logs.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    const requesterRole = (session?.user as { role?: string } | undefined)?.role;

    if (!session?.user || !canManageAccountsAndReleases(requesterRole)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.release.findUnique({
      where: { id },
      select: { id: true, title: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }

    const deletedCount = await prisma.$transaction((tx) =>
      deleteReleasesTx(tx, [existing.id])
    );

    return NextResponse.json({
      success: true,
      deletedCount,
      title: existing.title,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete release";
    console.error("Delete uploaded release error:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

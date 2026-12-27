import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  canManageAccountsAndReleases,
  deleteArtistAccountTx,
  deleteLabelAccountTx,
} from "@/lib/admin-deletion";

/**
 * Allows Admin and Staff (EMPLOYEE) to permanently delete an Artist or Label account.
 */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    const requesterRole = (session?.user as { role?: string } | undefined)?.role;

    if (!session?.user || !canManageAccountsAndReleases(requesterRole)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    if (id === session.user.id) {
      return NextResponse.json(
        { error: "You cannot delete your own active account." },
        { status: 403 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    if (targetUser.role !== "ARTIST" && targetUser.role !== "LABEL") {
      return NextResponse.json(
        { error: "Only Artist and Record Label accounts can be removed here." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const deleteRosterArtists = searchParams.get("deleteRosterArtists") === "true";

    if (targetUser.role === "ARTIST") {
      await prisma.$transaction((tx) => deleteArtistAccountTx(tx, targetUser.id));
      return NextResponse.json({
        success: true,
        deletedRole: "ARTIST",
        email: targetUser.email,
      });
    }

    const labelSummary = await prisma.$transaction((tx) =>
      deleteLabelAccountTx(tx, targetUser.id, deleteRosterArtists)
    );

    return NextResponse.json({
      success: true,
      deletedRole: "LABEL",
      email: targetUser.email,
      ...labelSummary,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete account";
    console.error("Delete user account error:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma as db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { findUserByIdentifier, normalizeLoginIdentifier } from "@/lib/auth";
import { sendPasswordResetEmail } from "@/lib/mail";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const identifier = normalizeLoginIdentifier(body?.email);

    if (!identifier) {
      return NextResponse.json(
        { success: false, message: "Email or username is required" },
        { status: 400 }
      );
    }

    const user = await findUserByIdentifier(identifier);

    if (!user) {
      // Return success anyway to prevent account enumeration
      return NextResponse.json({
        success: true,
        message: "If an account exists, a password reset email has been sent.",
      });
    }

    // Generate a clean, unambiguous temporary password
    const newPassword = crypto.randomBytes(6).toString("hex");
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update the user
    await db.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    // Send the email to the user's registered email address
    const emailResult = await sendPasswordResetEmail(user.email, newPassword, user.username || undefined);

    if (!emailResult.success) {
       console.error("Failed to send reset email", emailResult.error);
       return NextResponse.json(
        { success: false, message: "Failed to send reset email." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "If an account exists, a password reset email has been sent.",
    });
  } catch (error) {
    console.error("Password reset error:", error);
    return NextResponse.json(
      { success: false, message: "Something went wrong." },
      { status: 500 }
    );
  }
}

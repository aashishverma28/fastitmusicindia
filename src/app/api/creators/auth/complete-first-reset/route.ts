import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import {
  getAuthenticatedCreator,
  issueCreatorSessionCookie,
} from "@/data/creators/authSession";
import { logCreatorActivity, queryCreatorDb } from "@/data/creators/db";

export const dynamic = "force-dynamic";

function isStrongPassword(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters long.";
  if (!/[A-Z]/.test(password))
    return "Password must include at least one uppercase letter.";
  if (!/[a-z]/.test(password))
    return "Password must include at least one lowercase letter.";
  if (!/[0-9]/.test(password))
    return "Password must include at least one number.";
  if (!/[^A-Za-z0-9]/.test(password))
    return "Password must include at least one special character.";
  return null;
}

export async function POST(req: Request) {
  try {
    const auth = await getAuthenticatedCreator({ allowMustReset: true });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => null);
    const newPassword = String(body?.newPassword ?? "");
    const confirmPassword = String(body?.confirmPassword ?? "");

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: "Passwords do not match." },
        { status: 400 }
      );
    }

    const strengthError = isStrongPassword(newPassword);
    if (strengthError) {
      return NextResponse.json({ error: strengthError }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await queryCreatorDb(
      `UPDATE creators.accounts
       SET password_hash = $1, must_reset_password = false, updated_at = now()
       WHERE id = $2`,
      [passwordHash, auth.account.id]
    );

    await logCreatorActivity(
      auth.account.id,
      "password_initialized",
      "Completed mandatory first-time password setup"
    );

    const updatedAccount = { ...auth.account, mustResetPassword: false };
    const res = NextResponse.json({ account: updatedAccount });

    await issueCreatorSessionCookie(res, {
      id: updatedAccount.id,
      creatorCode: updatedAccount.creatorCode,
      email: updatedAccount.email,
      stage: "active",
      rememberMe: auth.token.rememberMe,
    });

    return res;
  } catch (error) {
    console.error("[CREATORS_FIRST_RESET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to save new password." },
      { status: 500 }
    );
  }
}

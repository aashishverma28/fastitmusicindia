import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import {
  logCreatorActivity,
  queryCreatorDb,
  queryCreatorOne,
} from "@/data/creators/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => null);
    const currentPassword = String(body?.currentPassword ?? "");
    const newPassword = String(body?.newPassword ?? "");
    const confirmPassword = String(body?.confirmPassword ?? "");

    if (!currentPassword || !newPassword || newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: "Please provide valid matching passwords." },
        { status: 400 }
      );
    }

    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      return NextResponse.json(
        {
          error:
            "New password must be 8+ characters with upper, lower, number, and symbol.",
        },
        { status: 400 }
      );
    }

    const row = await queryCreatorOne<{ password_hash: string }>(
      `SELECT password_hash FROM creators.accounts WHERE id = $1`,
      [auth.account.id]
    );

    if (!row || !(await bcrypt.compare(currentPassword, row.password_hash))) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await queryCreatorDb(
      `UPDATE creators.accounts SET password_hash = $1, updated_at = now() WHERE id = $2`,
      [nextHash, auth.account.id]
    );

    await logCreatorActivity(
      auth.account.id,
      "password_changed",
      "Updated Creator Portal account password"
    );

    return NextResponse.json({ message: "Password updated successfully." });
  } catch (error) {
    console.error("[CREATORS_CHANGE_PASSWORD_ERROR]", error);
    return NextResponse.json(
      { error: "Unable to change password." },
      { status: 500 }
    );
  }
}

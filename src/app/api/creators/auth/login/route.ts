import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { logCreatorActivity, queryCreatorDb, queryCreatorOne } from "@/data/creators/db";
import {
  issueCreatorSessionCookie,
  mapAccountRowToDTO,
} from "@/data/creators/authSession";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const identifier = String(body?.identifier ?? "").trim();
    const password = String(body?.password ?? "");
    const rememberMe = Boolean(body?.rememberMe);

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Please enter your Email or Creator ID and password." },
        { status: 400 }
      );
    }

    const accountRow = await queryCreatorOne<{
      id: number;
      creator_code: string;
      email: string;
      password_hash: string;
      full_name: string;
      stage_name: string | null;
      roles: string[];
      must_reset_password: boolean;
      status: "active" | "inactive";
      iprs_member_id: string | null;
      ipi_cae_number: string | null;
      kyc_status: "pending" | "submitted" | "verified" | "rejected";
      pan_number_masked: string | null;
      gstin: string | null;
      bank_account_holder: string | null;
      bank_account_number_masked: string | null;
      ifsc_code: string | null;
      upi_id: string | null;
      bank_name: string | null;
      last_login_at: string | null;
    }>(
      `SELECT id, creator_code, email, password_hash, full_name, stage_name, roles,
              must_reset_password, status, iprs_member_id, ipi_cae_number,
              kyc_status, pan_number_masked, gstin, bank_account_holder,
              bank_account_number_masked, ifsc_code, upi_id, bank_name, last_login_at
       FROM creators.accounts
       WHERE LOWER(email) = LOWER($1) OR LOWER(creator_code) = LOWER($1)
       LIMIT 1`,
      [identifier]
    );

    if (!accountRow) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const passwordValid = await bcrypt.compare(password, accountRow.password_hash);
    if (!passwordValid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (accountRow.status !== "active") {
      return NextResponse.json(
        {
          error:
            "Your account is inactive. Please contact Fastit Music Support.",
          code: "ACCOUNT_INACTIVE",
        },
        { status: 403 }
      );
    }

    const dto = mapAccountRowToDTO(accountRow);
    await queryCreatorDb(
      `UPDATE creators.accounts SET last_login_at = now(), updated_at = now() WHERE id = $1`,
      [dto.id]
    );

    const stage = dto.mustResetPassword ? "must_reset" : "active";
    if (stage === "active") {
      await logCreatorActivity(
        dto.id,
        "auth_login",
        "Signed in to Fastit Creator Portal"
      );
    }

    const res = NextResponse.json({
      account: dto,
      mustResetPassword: dto.mustResetPassword,
    });

    await issueCreatorSessionCookie(res, {
      id: dto.id,
      creatorCode: dto.creatorCode,
      email: dto.email,
      stage,
      rememberMe,
    });

    return res;
  } catch (error) {
    console.error("[CREATORS_LOGIN_ERROR]", error);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}

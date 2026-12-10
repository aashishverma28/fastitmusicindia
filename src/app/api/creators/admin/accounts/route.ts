import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { queryCreatorDb, queryCreatorOne } from "@/data/creators/db";
import type { CreatorRole } from "@/data/creators/types";
import {
  type AdminAccountRow,
  generateNextCreatorCode,
  generateSecureTempPassword,
  mapAdminAccountRow,
  normalizeIndianPhone,
  requireAdminSession,
  VALID_CREATOR_ROLES,
} from "./_adminGuard";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const guard = await requireAdminSession();
    if (!guard.ok) {
      return NextResponse.json(
        { error: guard.error },
        { status: guard.status }
      );
    }

    const [rows, nextCreatorCode] = await Promise.all([
      queryCreatorDb<AdminAccountRow>(
        `SELECT id, creator_code, email, full_name, stage_name, phone, roles,
                must_reset_password, status, iprs_member_id, ipi_cae_number,
                kyc_status, pan_number_masked, gstin, bank_account_holder,
                bank_account_number_masked, ifsc_code, upi_id, bank_name,
                created_by_admin_email, last_login_at, created_at
         FROM creators.accounts
         ORDER BY created_at DESC`
      ),
      generateNextCreatorCode(),
    ]);

    return NextResponse.json({
      accounts: rows.map(mapAdminAccountRow),
      nextCreatorCode,
    });
  } catch (error) {
    console.error("[ADMIN_CREATORS_GET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load creator accounts." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const guard = await requireAdminSession();
    if (!guard.ok) {
      return NextResponse.json(
        { error: guard.error },
        { status: guard.status }
      );
    }

    const body = await req.json().catch(() => null);
    const fullName = String(body?.fullName ?? "").trim();
    const stageName = body?.stageName ? String(body.stageName).trim() : null;
    const email = String(body?.email ?? "").trim().toLowerCase();
    const tempPassword =
      String(body?.temporaryPassword ?? "").trim() ||
      generateSecureTempPassword(12);

    const requestedRoles = Array.isArray(body?.roles)
      ? Array.from(
          new Set(
            body.roles.filter((r: unknown): r is CreatorRole =>
              VALID_CREATOR_ROLES.includes(r as CreatorRole)
            )
          )
        )
      : [];

    if (!fullName) {
      return NextResponse.json(
        { error: "Full Name is required." },
        { status: 400 }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid Email Address." },
        { status: 400 }
      );
    }

    if (requestedRoles.length === 0) {
      return NextResponse.json(
        { error: "Select at least one role (Producer, Composer, or Lyricist)." },
        { status: 400 }
      );
    }

    if (tempPassword.length < 8) {
      return NextResponse.json(
        { error: "Temporary password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const phoneParsed = normalizeIndianPhone(body?.phone);
    if (!phoneParsed.valid) {
      return NextResponse.json(
        {
          error:
            "Phone / WhatsApp number must be a valid 10-digit Indian mobile number (+91).",
        },
        { status: 400 }
      );
    }

    const existing = await queryCreatorOne<{ id: number }>(
      `SELECT id FROM creators.accounts WHERE LOWER(email) = LOWER($1)`,
      [email]
    );
    if (existing) {
      return NextResponse.json(
        { error: "A creator account with this email already exists." },
        { status: 409 }
      );
    }

    const creatorCode = await generateNextCreatorCode();
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const inserted = await queryCreatorOne<AdminAccountRow>(
      `INSERT INTO creators.accounts (
         creator_code, email, password_hash, full_name, stage_name, phone,
         roles, must_reset_password, status, created_by_admin_email
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, true, 'active', $8)
       RETURNING id, creator_code, email, full_name, stage_name, phone, roles,
                 must_reset_password, status, iprs_member_id, ipi_cae_number,
                 kyc_status, pan_number_masked, gstin, bank_account_holder,
                 bank_account_number_masked, ifsc_code, upi_id, bank_name,
                 created_by_admin_email, last_login_at, created_at`,
      [
        creatorCode,
        email,
        passwordHash,
        fullName,
        stageName,
        phoneParsed.value,
        requestedRoles,
        guard.adminEmail,
      ]
    );

    const nextCreatorCode = await generateNextCreatorCode();

    return NextResponse.json(
      {
        account: mapAdminAccountRow(inserted!),
        temporaryPassword: tempPassword,
        nextCreatorCode,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[ADMIN_CREATORS_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to generate creator credentials." },
      { status: 500 }
    );
  }
}

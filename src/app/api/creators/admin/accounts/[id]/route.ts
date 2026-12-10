import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { logCreatorActivity, queryCreatorOne } from "@/data/creators/db";
import type { CreatorRole } from "@/data/creators/types";
import {
  type AdminAccountRow,
  generateSecureTempPassword,
  mapAdminAccountRow,
  requireAdminSession,
  VALID_CREATOR_ROLES,
} from "../_adminGuard";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requireAdminSession();
    if (!guard.ok) {
      return NextResponse.json(
        { error: guard.error },
        { status: guard.status }
      );
    }

    const { id } = await ctx.params;
    const creatorId = Number(id);
    if (!Number.isInteger(creatorId) || creatorId <= 0) {
      return NextResponse.json(
        { error: "Invalid creator account ID." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => null);
    const action = String(body?.action ?? "");

    if (action === "edit_roles") {
      const roles = Array.isArray(body?.roles)
        ? Array.from(
            new Set(
              body.roles.filter((r: unknown): r is CreatorRole =>
                VALID_CREATOR_ROLES.includes(r as CreatorRole)
              )
            )
          )
        : [];

      if (roles.length === 0) {
        return NextResponse.json(
          { error: "At least one role must remain assigned." },
          { status: 400 }
        );
      }

      const updated = await queryCreatorOne<AdminAccountRow>(
        `UPDATE creators.accounts
         SET roles = $1, updated_at = now()
         WHERE id = $2
         RETURNING id, creator_code, email, full_name, stage_name, phone, roles,
                   must_reset_password, status, iprs_member_id, ipi_cae_number,
                   kyc_status, pan_number_masked, gstin, bank_account_holder,
                   bank_account_number_masked, ifsc_code, upi_id, bank_name,
                   created_by_admin_email, last_login_at, created_at`,
        [roles, creatorId]
      );

      if (!updated) {
        return NextResponse.json(
          { error: "Creator account not found." },
          { status: 404 }
        );
      }

      await logCreatorActivity(
        creatorId,
        "admin_roles_updated",
        `Admin updated assigned roles to: ${roles.join(", ")}`
      );

      return NextResponse.json({ account: mapAdminAccountRow(updated) });
    }

    if (action === "toggle_status") {
      const nextStatus = body?.status === "inactive" ? "inactive" : "active";

      const updated = await queryCreatorOne<AdminAccountRow>(
        `UPDATE creators.accounts
         SET status = $1, updated_at = now()
         WHERE id = $2
         RETURNING id, creator_code, email, full_name, stage_name, phone, roles,
                   must_reset_password, status, iprs_member_id, ipi_cae_number,
                   kyc_status, pan_number_masked, gstin, bank_account_holder,
                   bank_account_number_masked, ifsc_code, upi_id, bank_name,
                   created_by_admin_email, last_login_at, created_at`,
        [nextStatus, creatorId]
      );

      if (!updated) {
        return NextResponse.json(
          { error: "Creator account not found." },
          { status: 404 }
        );
      }

      await logCreatorActivity(
        creatorId,
        nextStatus === "inactive" ? "account_suspended" : "account_reactivated",
        `Account ${nextStatus === "inactive" ? "suspended" : "reactivated"} by ${guard.adminEmail}`
      );

      return NextResponse.json({ account: mapAdminAccountRow(updated) });
    }

    if (action === "reset_password") {
      const tempPassword = generateSecureTempPassword(12);
      const passwordHash = await bcrypt.hash(tempPassword, 10);

      const updated = await queryCreatorOne<AdminAccountRow>(
        `UPDATE creators.accounts
         SET password_hash = $1, must_reset_password = true, updated_at = now()
         WHERE id = $2
         RETURNING id, creator_code, email, full_name, stage_name, phone, roles,
                   must_reset_password, status, iprs_member_id, ipi_cae_number,
                   kyc_status, pan_number_masked, gstin, bank_account_holder,
                   bank_account_number_masked, ifsc_code, upi_id, bank_name,
                   created_by_admin_email, last_login_at, created_at`,
        [passwordHash, creatorId]
      );

      if (!updated) {
        return NextResponse.json(
          { error: "Creator account not found." },
          { status: 404 }
        );
      }

      await logCreatorActivity(
        creatorId,
        "admin_password_reset",
        `Temporary password reset issued by ${guard.adminEmail}`
      );

      return NextResponse.json({
        account: mapAdminAccountRow(updated),
        temporaryPassword: tempPassword,
      });
    }

    return NextResponse.json(
      { error: "Unsupported update action." },
      { status: 400 }
    );
  } catch (error) {
    console.error("[ADMIN_CREATORS_PATCH_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to update creator account." },
      { status: 500 }
    );
  }
}

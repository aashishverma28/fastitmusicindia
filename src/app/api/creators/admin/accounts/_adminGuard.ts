import crypto from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { queryCreatorDb } from "@/data/creators/db";
import type {
  AdminCreatorAccountDTO,
  CreatorRole,
} from "@/data/creators/types";

export const VALID_CREATOR_ROLES: CreatorRole[] = [
  "producer",
  "composer",
  "lyricist",
];

export interface AdminAccountRow {
  id: number;
  creator_code: string;
  email: string;
  full_name: string;
  stage_name: string | null;
  phone: string | null;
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
  created_by_admin_email: string;
  last_login_at: string | null;
  created_at: string;
}

export async function requireAdminSession(): Promise<
  | { ok: true; adminEmail: string; adminRole: string }
  | { ok: false; status: 401 | 403; error: string }
> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const role = (session.user as { role?: string }).role || "";
  if (role !== "ADMIN" && role !== "SUB_ADMIN") {
    return {
      ok: false,
      status: 403,
      error:
        "Only Fastit Music India Founders, Co-Founders, and Admins can manage creator credentials.",
    };
  }

  return {
    ok: true,
    adminEmail: session.user.email || "admin@fastitmusic.in",
    adminRole: role,
  };
}

export function resolveAdminLabel(
  email: string | null | undefined
): "Founder" | "Co-Founder" | "Admin" {
  const normalized = (email || "").trim().toLowerCase();
  if (
    normalized === "aasishverma2807@gmail.com" ||
    normalized === "admin@fastitmusic.in"
  ) {
    return "Founder";
  }
  if (
    normalized === "sahilmustakhussain260@gmail.com" ||
    normalized === "co-founder@fastitmusic.in"
  ) {
    return "Co-Founder";
  }
  return "Admin";
}

export function mapAdminAccountRow(
  row: AdminAccountRow
): AdminCreatorAccountDTO {
  return {
    id: Number(row.id),
    creatorCode: row.creator_code,
    email: row.email,
    fullName: row.full_name,
    stageName: row.stage_name,
    phone: row.phone ?? null,
    roles: (row.roles || []).filter((r): r is CreatorRole =>
      VALID_CREATOR_ROLES.includes(r as CreatorRole)
    ),
    mustResetPassword: Boolean(row.must_reset_password),
    status: row.status,
    iprsMemberId: row.iprs_member_id,
    ipiCaeNumber: row.ipi_cae_number,
    kycStatus: row.kyc_status,
    panNumberMasked: row.pan_number_masked,
    gstin: row.gstin,
    bankAccountHolder: row.bank_account_holder,
    bankAccountNumberMasked: row.bank_account_number_masked,
    ifscCode: row.ifsc_code,
    upiId: row.upi_id,
    bankName: row.bank_name,
    createdByAdminEmail: row.created_by_admin_email,
    createdByLabel: resolveAdminLabel(row.created_by_admin_email),
    createdAt: new Date(row.created_at).toISOString(),
    lastLoginAt: row.last_login_at
      ? new Date(row.last_login_at).toISOString()
      : null,
  };
}

export async function generateNextCreatorCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `FMI-CR-${year}-`;
  const rows = await queryCreatorDb<{ creator_code: string }>(
    `SELECT creator_code FROM creators.accounts WHERE creator_code LIKE $1`,
    [`${prefix}%`]
  );

  let maxSeq = 0;
  for (const r of rows) {
    const tail = r.creator_code.slice(prefix.length);
    const num = Number.parseInt(tail, 10);
    if (Number.isFinite(num) && num > maxSeq) {
      maxSeq = num;
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(3, "0")}`;
}

export function generateSecureTempPassword(length: number = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*?";
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];

  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

export function normalizeIndianPhone(input: unknown): {
  valid: boolean;
  value: string | null;
} {
  const raw = String(input ?? "").trim();
  if (!raw) return { valid: true, value: null };
  const digits = raw.replace(/\D/g, "");
  const tenDigits =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;

  if (!/^[6-9]\d{9}$/.test(tenDigits)) {
    return { valid: false, value: null };
  }
  return {
    valid: true,
    value: `+91 ${tenDigits.slice(0, 5)} ${tenDigits.slice(5)}`,
  };
}

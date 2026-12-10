import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { queryCreatorOne } from "./db";
import type { CreatorAccountDTO, CreatorRole } from "./types";

export const CREATOR_SESSION_COOKIE = "fmi_creator_session";

interface CreatorTokenPayload {
  sub: number;
  creatorCode: string;
  email: string;
  stage: "active" | "must_reset";
  rememberMe: boolean;
  iat: number;
  exp: number;
}

interface AccountRow {
  id: number;
  creator_code: string;
  email: string;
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
}

function getSigningSecret(): string {
  const secret =
    process.env.CREATOR_PORTAL_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("Creator session signing secret is not configured.");
  }
  return secret;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlDecode(input: string): string {
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(
    padded.replace(/-/g, "+").replace(/_/g, "/"),
    "base64"
  ).toString("utf8");
}

function signToken(payload: CreatorTokenPayload): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const data = `${header}.${body}`;
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(data)
    .digest();
  return `${data}.${base64UrlEncode(sig)}`;
}

function verifyToken(token: string): CreatorTokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const data = `${header}.${body}`;
    const expectedSig = base64UrlEncode(
      crypto.createHmac("sha256", getSigningSecret()).update(data).digest()
    );
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      return null;
    }

    const parsed = JSON.parse(base64UrlDecode(body)) as CreatorTokenPayload;
    if (
      typeof parsed.sub !== "number" ||
      typeof parsed.exp !== "number" ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function mapAccountRowToDTO(row: AccountRow): CreatorAccountDTO {
  return {
    id: Number(row.id),
    creatorCode: row.creator_code,
    email: row.email,
    fullName: row.full_name,
    stageName: row.stage_name,
    roles: (row.roles || []).filter((r): r is CreatorRole =>
      r === "producer" || r === "composer" || r === "lyricist"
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
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
  };
}

export async function issueCreatorSessionCookie(
  res: NextResponse,
  params: {
    id: number;
    creatorCode: string;
    email: string;
    stage: "active" | "must_reset";
    rememberMe: boolean;
  }
): Promise<void> {
  const now = Date.now();
  const ttlMs = params.rememberMe
    ? 30 * 24 * 60 * 60 * 1000
    : 12 * 60 * 60 * 1000;

  const token = signToken({
    sub: params.id,
    creatorCode: params.creatorCode,
    email: params.email,
    stage: params.stage,
    rememberMe: params.rememberMe,
    iat: now,
    exp: now + ttlMs,
  });

  res.cookies.set(CREATOR_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(params.rememberMe ? { maxAge: 30 * 24 * 60 * 60 } : {}),
  });
}

export function clearCreatorSessionCookie(res: NextResponse): void {
  res.cookies.set(CREATOR_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getAuthenticatedCreator(options?: {
  allowMustReset?: boolean;
  requiredRole?: CreatorRole;
}): Promise<
  | { ok: true; account: CreatorAccountDTO; token: CreatorTokenPayload }
  | { ok: false; status: number; error: string }
> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(CREATOR_SESSION_COOKIE)?.value;
  if (!rawToken) {
    return { ok: false, status: 401, error: "Not authenticated." };
  }

  const token = verifyToken(rawToken);
  if (!token) {
    return { ok: false, status: 401, error: "Session expired or invalid." };
  }

  const row = await queryCreatorOne<AccountRow>(
    `SELECT id, creator_code, email, full_name, stage_name, roles,
            must_reset_password, status, iprs_member_id, ipi_cae_number,
            kyc_status, pan_number_masked, gstin, bank_account_holder,
            bank_account_number_masked, ifsc_code, upi_id, bank_name, last_login_at
     FROM creators.accounts
     WHERE id = $1`,
    [token.sub]
  );

  if (!row) {
    return { ok: false, status: 401, error: "Creator account not found." };
  }

  if (row.status !== "active") {
    return {
      ok: false,
      status: 403,
      error: "Your account is inactive. Please contact Fastit Music Support.",
    };
  }

  const account = mapAccountRowToDTO(row);

  if (
    !options?.allowMustReset &&
    (account.mustResetPassword || token.stage === "must_reset")
  ) {
    return {
      ok: false,
      status: 403,
      error: "Password setup required before accessing the dashboard.",
    };
  }

  if (
    options?.requiredRole &&
    !account.roles.includes(options.requiredRole)
  ) {
    return {
      ok: false,
      status: 403,
      error: `Role permission '${options.requiredRole}' is required for this resource.`,
    };
  }

  return { ok: true, account, token };
}

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { checkMailHealth } from "@/lib/mail";

/**
 * Admin diagnostic endpoint verifying whether RESEND_API_KEY is valid and fastitmusic.in is verified.
 */
export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session || (session.user.role !== "ADMIN" && session.user.role !== "EMPLOYEE")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const health = await checkMailHealth();
  return NextResponse.json(health, { status: health.validKey && health.domainVerified ? 200 : 503 });
}

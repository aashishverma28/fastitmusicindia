import { NextResponse } from "next/server";
import { clearCreatorSessionCookie } from "@/data/creators/authSession";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json({ success: true });
  clearCreatorSessionCookie(res);
  return res;
}

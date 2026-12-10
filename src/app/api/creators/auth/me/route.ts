import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator({ allowMustReset: true });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    return NextResponse.json({ account: auth.account });
  } catch (error) {
    console.error("[CREATORS_ME_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to verify session." },
      { status: 500 }
    );
  }
}

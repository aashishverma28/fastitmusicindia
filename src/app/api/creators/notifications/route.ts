import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import { queryCreatorDb } from "@/data/creators/db";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request) {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const notificationId =
      typeof body?.notificationId === "number" ? body.notificationId : null;

    if (notificationId !== null) {
      await queryCreatorDb(
        `UPDATE creators.notifications
         SET is_read = true
         WHERE id = $1 AND creator_id = $2`,
        [notificationId, auth.account.id]
      );
    } else {
      await queryCreatorDb(
        `UPDATE creators.notifications
         SET is_read = true
         WHERE creator_id = $1 AND is_read = false`,
        [auth.account.id]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[CREATORS_NOTIFICATIONS_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to update notifications." },
      { status: 500 }
    );
  }
}

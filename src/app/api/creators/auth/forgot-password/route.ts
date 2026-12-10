import { NextResponse } from "next/server";
import { Resend } from "resend";
import { queryCreatorDb, queryCreatorOne } from "@/data/creators/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const identifier = String(body?.identifier ?? "").trim();

    if (!identifier) {
      return NextResponse.json(
        { error: "Please enter your Email Address or Creator ID." },
        { status: 400 }
      );
    }

    const matched = await queryCreatorOne<{
      id: number;
      email: string;
      creator_code: string;
      full_name: string;
    }>(
      `SELECT id, email, creator_code, full_name
       FROM creators.accounts
       WHERE LOWER(email) = LOWER($1) OR LOWER(creator_code) = LOWER($1)
       LIMIT 1`,
      [identifier]
    );

    await queryCreatorDb(
      `INSERT INTO creators.password_reset_requests (identifier_input, matched_creator_id)
       VALUES ($1, $2)`,
      [identifier, matched?.id ?? null]
    );

    const resendKey = process.env.RESEND_API_KEY;
    if (matched && resendKey) {
      try {
        const resend = new Resend(resendKey);
        await resend.emails.send({
          from: "Fastit Music India <onboarding@fastitmusic.in>",
          to: ["contact@fastitmusic.in"],
          subject: `Creator Password Reset Request (${matched.creator_code})`,
          html: `<p>Creator <strong>${matched.full_name}</strong> (${matched.email} / ${matched.creator_code}) requested a password reset via the Creator Portal.</p>`,
        });
      } catch (mailErr) {
        console.error("[CREATORS_FORGOT_PASSWORD_MAIL_WARN]", mailErr);
      }
    }

    return NextResponse.json({
      message:
        "Reset request logged. Fastit Music India Support (contact@fastitmusic.in) will issue temporary reset credentials after verification.",
    });
  } catch (error) {
    console.error("[CREATORS_FORGOT_PASSWORD_ERROR]", error);
    return NextResponse.json(
      { error: "Unable to submit reset request right now." },
      { status: 500 }
    );
  }
}

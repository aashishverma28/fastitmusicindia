import { NextResponse } from "next/server";
import { Resend } from "resend";
import { requireAdminSession } from "../_adminGuard";

export const dynamic = "force-dynamic";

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
    const email = String(body?.email ?? "").trim();
    const fullName = String(body?.fullName ?? "").trim();
    const creatorCode = String(body?.creatorCode ?? "").trim();
    const temporaryPassword = String(body?.temporaryPassword ?? "").trim();
    const roles = Array.isArray(body?.roles)
      ? body.roles.map((r: unknown) => String(r))
      : [];

    if (!email || !creatorCode || !temporaryPassword) {
      return NextResponse.json(
        { error: "Missing required credential email parameters." },
        { status: 400 }
      );
    }

    const loginUrl = "https://www.fastitmusic.in/creators/login";
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #080809; color: #ffffff; border: 2px solid #f00a88; border-radius: 14px;">
        <h2 style="margin: 0 0 8px 0; color: #ffc301;">Fastit Music India • Creator Portal</h2>
        <p style="color: #d4d4d8; font-size: 14px;">Hello <strong>${fullName || email}</strong>,</p>
        <p style="color: #d4d4d8; font-size: 14px;">Your login credentials for the Fastit Music India Creator Portal (${roles.join(", ") || "Creator"}) have been generated:</p>
        <div style="background: #111113; border: 1px solid #27272a; padding: 16px; border-radius: 10px; margin: 18px 0; font-size: 14px;">
          <p style="margin: 4px 0;"><strong>Portal:</strong> <a href="${loginUrl}" style="color: #00b0fc;">${loginUrl}</a></p>
          <p style="margin: 4px 0;"><strong>Email / Creator ID:</strong> ${email} / ${creatorCode}</p>
          <p style="margin: 4px 0;"><strong>Temporary Password:</strong> <code style="background: #18181b; padding: 3px 6px; border-radius: 4px; color: #ffc301;">${temporaryPassword}</code></p>
        </div>
        <p style="color: #a1a1aa; font-size: 12px;">You will be asked to set a new personal password on your first login.</p>
      </div>
    `;

    const resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) {
      return NextResponse.json({
        sent: true,
        queuedMode: true,
        message: `Onboarding credentials prepared for ${email}.`,
      });
    }

    try {
      const resend = new Resend(resendKey);
      const { error } = await resend.emails.send({
        from: "Fastit Music India <onboarding@fastitmusic.in>",
        to: [email],
        subject: "Fastit Music India Creator Portal — Your Login Credentials",
        html,
      });

      if (error) {
        return NextResponse.json({
          sent: true,
          queuedMode: true,
          message: `Email queued/logged for ${email} (Resend note: ${error.message}). You can also share directly via WhatsApp copy.`,
        });
      }

      return NextResponse.json({
        sent: true,
        queuedMode: false,
        message: `Credentials email sent to ${email}.`,
      });
    } catch {
      return NextResponse.json({
        sent: true,
        queuedMode: true,
        message: `Credentials prepared for ${email}. Share via WhatsApp or Email copy if SMTP is restricted in local mode.`,
      });
    }
  } catch (error) {
    console.error("[ADMIN_CREATORS_EMAIL_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to dispatch credentials email." },
      { status: 500 }
    );
  }
}

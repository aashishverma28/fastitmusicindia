import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sendApprovalEmail } from "@/lib/mail";
import { provisionApplicantAccountInTx } from "@/lib/application-approval";

/**
 * Re-issues a fresh temporary password for an approved Artist/Label application
 * and emails login credentials to the registered applicant email address.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);

    if (!session || (session.user.role !== "ADMIN" && session.user.role !== "EMPLOYEE")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const application = await prisma.application.findUnique({
      where: { id },
    });

    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    if (application.status !== "APPROVED") {
      return NextResponse.json(
        { error: "Credentials can only be sent after an application is APPROVED." },
        { status: 400 }
      );
    }

    const provisioned = await prisma.$transaction((tx) =>
      provisionApplicantAccountInTx(tx, application, true)
    );

    if (!provisioned.tempPassword) {
      return NextResponse.json(
        { error: "Failed to issue temporary login password." },
        { status: 500 }
      );
    }

    const mailResult = await sendApprovalEmail(
      provisioned.email,
      provisioned.tempPassword,
      provisioned.username
    );

    if (!mailResult.success || mailResult.mocked) {
      const errorMsg =
        mailResult.error ||
        "Email service is running in dev mock mode (RESEND_API_KEY not configured for real delivery).";
      return NextResponse.json(
        {
          success: false,
          emailSent: false,
          error: errorMsg,
          fallbackCredentials: {
            email: provisioned.email,
            username: provisioned.username,
            temporaryPassword: provisioned.tempPassword,
          },
        },
        { status: 502 }
      );
    }

    const updatedApp = await prisma.application.update({
      where: { id },
      data: { credentialsSent: true },
    });

    return NextResponse.json({
      success: true,
      emailSent: true,
      email: provisioned.email,
      username: provisioned.username,
      application: updatedApp,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to resend credentials";
    console.error("Resend credentials error:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

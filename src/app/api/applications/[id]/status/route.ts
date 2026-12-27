import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { sendApprovalEmail, sendExistingUserApprovalEmail } from "@/lib/mail";
import {
  provisionApplicantAccountInTx,
  type ProvisionedUserResult,
} from "@/lib/application-approval";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);

    if (!session || (session.user.role !== "ADMIN" && session.user.role !== "EMPLOYEE")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { status, adminNotes, rejectionReason } = await req.json();

    const application = await prisma.application.findUnique({
      where: { id },
    });

    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedApp = await tx.application.update({
        where: { id },
        data: {
          status,
          adminNotes,
          rejectionReason,
          reviewedBy: session.user.email,
          reviewedAt: new Date(),
        },
      });

      let provisioned: ProvisionedUserResult | null = null;
      if (status === "APPROVED") {
        provisioned = await provisionApplicantAccountInTx(tx, application, false);
      }

      return { application: updatedApp, provisioned };
    });

    let finalApplication = result.application;
    let emailSent = true;
    let emailError: string | undefined;
    let fallbackCredentials:
      | { email: string; username: string; temporaryPassword: string }
      | undefined;

    if (status === "APPROVED" && result.provisioned) {
      const { email, tempPassword, username, isNewUser } = result.provisioned;
      console.log(`[AUTH] Application approved for: ${email} | Username: ${username} | NewUser: ${isNewUser}`);

      const mailResult = tempPassword
        ? await sendApprovalEmail(email, tempPassword, username)
        : await sendExistingUserApprovalEmail(email, username, application.type);

      if (mailResult.success && !mailResult.mocked) {
        finalApplication = await prisma.application.update({
          where: { id },
          data: { credentialsSent: true },
        });
        emailSent = true;
      } else {
        emailSent = false;
        emailError =
          mailResult.error ||
          "Email running in dev mock mode (RESEND_API_KEY not configured for real delivery).";
        console.error("[AUTH] Failed to send approval email for:", email, emailError);

        if (tempPassword) {
          fallbackCredentials = {
            email,
            username,
            temporaryPassword: tempPassword,
          };
        }
      }
    }

    return NextResponse.json({
      success: true,
      application: finalApplication,
      emailSent,
      ...(emailError ? { emailError } : {}),
      ...(fallbackCredentials ? { fallbackCredentials } : {}),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Status update error:", error);
    return NextResponse.json(
      {
        error: "Failed to update status",
        details: message,
      },
      { status: 500 }
    );
  }
}

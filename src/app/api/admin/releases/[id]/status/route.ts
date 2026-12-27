import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
  buildReleaseStatusNotification,
  ReleaseStatusValue,
  VALID_RELEASE_STATUSES,
} from "@/lib/release-status";

function isValidStatus(status: string | null | undefined): status is ReleaseStatusValue {
  return Boolean(status && (VALID_RELEASE_STATUSES as readonly string[]).includes(status));
}

async function parseStatusPayload(
  request: Request
): Promise<{ status: string; adminFeedback?: string; returnTo?: string; isJsonRequest: boolean }> {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await request.json();
    return {
      status: typeof body.status === "string" ? body.status.trim() : "",
      adminFeedback: typeof body.adminFeedback === "string" ? body.adminFeedback.trim() : undefined,
      returnTo: typeof body.returnTo === "string" ? body.returnTo.trim() : undefined,
      isJsonRequest: true,
    };
  }

  const formData = await request.formData();
  const statusField = formData.get("status");
  const feedbackField = formData.get("adminFeedback");
  const returnToField = formData.get("returnTo");
  return {
    status: typeof statusField === "string" ? statusField.trim() : "",
    adminFeedback:
      feedbackField !== null && typeof feedbackField === "string"
        ? feedbackField.trim()
        : undefined,
    returnTo:
      returnToField !== null && typeof returnToField === "string"
        ? returnToField.trim()
        : undefined,
    isJsonRequest: false,
  };
}

async function handleStatusUpdate(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (
      !session ||
      !session.user ||
      ((session.user as any).role !== "ADMIN" && (session.user as any).role !== "EMPLOYEE")
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { status, adminFeedback, returnTo, isJsonRequest } = await parseStatusPayload(request);

    if (!isValidStatus(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    if ((status === "REJECTED" || status === "CHANGES_REQUESTED") && !adminFeedback) {
      return NextResponse.json(
        { error: "Feedback instructions are required when rejecting or requesting an update." },
        { status: 400 }
      );
    }

    const existing = await prisma.release.findUnique({
      where: { id },
      select: { id: true, status: true, adminFeedback: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }

    const wasRequested = existing.status === "REJECTED" || existing.status === "CHANGES_REQUESTED";
    const isRequestStatus = status === "REJECTED" || status === "CHANGES_REQUESTED";
    const nextFeedback =
      adminFeedback !== undefined
        ? adminFeedback || null
        : wasRequested && !isRequestStatus
        ? null
        : existing.adminFeedback;

    const updatedRelease = await prisma.release.update({
      where: { id },
      data: {
        status,
        allowEdit: status === "CHANGES_REQUESTED",
        adminFeedback: nextFeedback,
      },
      include: {
        artist: {
          include: {
            user: true,
          },
        },
        label: {
          include: {
            user: true,
          },
        },
      },
    });

    // Notify Artist & Label in-app on status progression
    const recipientUserIds = Array.from(
      new Set(
        [updatedRelease.artist?.userId, updatedRelease.label?.userId].filter(
          (uid): uid is string => Boolean(uid)
        )
      )
    );

    if (recipientUserIds.length > 0) {
      const notifContent = buildReleaseStatusNotification(
        updatedRelease.title,
        status,
        nextFeedback
      );
      try {
        await prisma.notification.createMany({
          data: recipientUserIds.map((userId) => ({
            userId,
            type: "RELEASE_STATUS",
            title: notifContent.title,
            message: notifContent.message,
          })),
        });
      } catch (notifError) {
        console.warn("[ADMIN] Failed to create release status notification:", notifError);
      }
    }

    // Send email if rejected
    if (status === "REJECTED") {
      const { sendReleaseRejectionEmail } = await import("@/lib/mail");

      let recipientEmail = "";
      let recipientName = "";

      if (updatedRelease.label) {
        recipientEmail = updatedRelease.label.email || updatedRelease.label.user.email;
        recipientName = updatedRelease.label.labelName;
      } else if (updatedRelease.artist) {
        recipientEmail = updatedRelease.artist.user.email;
        recipientName = updatedRelease.artist.stageName;
      }

      if (recipientEmail) {
        await sendReleaseRejectionEmail(
          recipientEmail,
          updatedRelease.title,
          recipientName,
          nextFeedback || undefined
        );
      }
    }

    if (isJsonRequest || request.headers.get("accept")?.includes("application/json")) {
      return NextResponse.json({ success: true, release: updatedRelease });
    }

    const safeReturnPath =
      returnTo && /^\/dashboard\/(admin|employee)\/releases\/[a-zA-Z0-9_-]+$/.test(returnTo)
        ? returnTo
        : `/dashboard/admin/releases/${id}`;

    return NextResponse.redirect(
      new URL(`${safeReturnPath}?updated=true&status=${status}`, request.url),
      303
    );
  } catch (error) {
    console.error("Failed to update release status:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleStatusUpdate(request, context);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleStatusUpdate(request, context);
}

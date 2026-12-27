import crypto from "crypto";
import * as bcrypt from "bcryptjs";
import type { Application } from "@prisma/client";
import { generateUniqueUsername } from "@/lib/auth";

export interface ProvisionedUserResult {
  email: string;
  username: string;
  tempPassword: string | null;
  isNewUser: boolean;
}

/**
 * Extracts the applicant's email across Artist (`email`) and Label (`contactEmail`) submissions.
 */
export function extractApplicantEmail(applicantData: unknown): string {
  const data = (applicantData || {}) as Record<string, unknown>;
  return String(data.email || data.contactEmail || "").trim();
}

/**
 * Ensures an approved applicant has a portal User + ArtistProfile/LabelProfile.
 * When `forceNewPassword` is true (used when resending credentials), issues a fresh temporary password.
 */
export async function provisionApplicantAccountInTx(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx: any,
  application: Pick<Application, "applicationId" | "type" | "applicantData">,
  forceNewPassword = false
): Promise<ProvisionedUserResult> {
  const data = (application.applicantData || {}) as Record<string, unknown>;
  const email = extractApplicantEmail(data);

  if (!email) {
    throw new Error("Applicant email is missing on this application.");
  }

  let user = await tx.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });

  if (!user) {
    const tempPassword = crypto.randomBytes(6).toString("hex");
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    const username = await generateUniqueUsername(
      tx,
      String(data.stageName || data.labelName || email.split("@")[0])
    );

    user = await tx.user.create({
      data: {
        email,
        username,
        passwordHash,
        role: application.type === "ARTIST" ? "ARTIST" : "LABEL",
        isFirstLogin: true,
      },
    });

    if (application.type === "ARTIST") {
      await tx.artistProfile.create({
        data: {
          userId: user.id,
          fullName: String(data.fullName || "TBD"),
          stageName: String(data.stageName || data.fullName || "TBD"),
          primaryGenre: String(data.primaryGenre || "Pop"),
          primaryLanguage: String(data.primaryLanguage || "Hindi"),
          phone: String(data.phone || "TBD"),
          city: String(data.city || "TBD"),
          state: String(data.state || "TBD"),
          pincode: String(data.pincode || "TBD"),
        },
      });
    } else {
      await tx.labelProfile.create({
        data: {
          userId: user.id,
          labelName: String(data.labelName || "Unknown Label"),
          contactPersonName: String(data.contactName || data.fullName || "TBD"),
          contactPersonRole: "Owner/Manager",
          email,
          phone: String(data.contactPhone || data.phone || "TBD"),
          city: String(data.city || "TBD"),
          state: String(data.state || "TBD"),
          country: "India",
          pincode: String(data.pincode || "TBD"),
          description: String(data.description || ""),
          genreFocus: String(data.genreFocus || "All"),
        },
      });
    }

    await tx.notification.create({
      data: {
        userId: user.id,
        type: "APPROVAL",
        title: "Application Approved",
        message: `Your application ${application.applicationId} has been APPROVED. Welcome to Fastit Music!`,
      },
    });

    return {
      email: user.email,
      username: user.username || username,
      tempPassword,
      isNewUser: true,
    };
  }

  let username = user.username || "";
  if (!username) {
    username = await generateUniqueUsername(
      tx,
      String(data.stageName || data.labelName || user.email.split("@")[0])
    );
  }

  if (forceNewPassword) {
    const tempPassword = crypto.randomBytes(6).toString("hex");
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    user = await tx.user.update({
      where: { id: user.id },
      data: {
        username,
        passwordHash,
        isFirstLogin: true,
      },
    });

    return {
      email: user.email,
      username,
      tempPassword,
      isNewUser: false,
    };
  }

  return {
    email: user.email,
    username,
    tempPassword: null,
    isNewUser: false,
  };
}

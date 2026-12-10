import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions, generateUniqueUsername } from "@/lib/auth";
import * as bcrypt from "bcryptjs";
import { sendApprovalEmail } from "@/lib/mail";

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

    // Start a transaction for the entire approval process
    const result = await prisma.$transaction(async (tx: any) => {
      // 1. Update Application Status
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

      let credentials = null;

      // 2. If APPROVED, check/create User and Profile
      if (status === "APPROVED") {
        const data = application.applicantData as any;
        const email = String(data.email || data.contactEmail || "").trim();

        if (!email) {
          throw new Error("Applicant email is missing on this application.");
        }
        
        let user = await tx.user.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
        });
        let isNewUser = false;
        let tempPassword = "";
        let username = "";

        if (!user) {
          isNewUser = true;
          // Generate temporary password
          tempPassword = crypto.randomBytes(6).toString("hex");
          const hashedPassword = await bcrypt.hash(tempPassword, 10);
          username = await generateUniqueUsername(
            tx,
            data.stageName || data.labelName || email.split("@")[0]
          );

          user = await tx.user.create({
            data: {
              email,
              username,
              passwordHash: hashedPassword,
              role: application.type === "ARTIST" ? "ARTIST" : "LABEL",
              isFirstLogin: true,
            },
          });

          // Create Profile based on type
          if (application.type === "ARTIST") {
            await tx.artistProfile.create({
              data: {
                userId: user.id,
                fullName: data.fullName || "TBD",
                stageName: data.stageName || data.fullName || "TBD",
                primaryGenre: data.primaryGenre || "Pop",
                primaryLanguage: data.primaryLanguage || "Hindi",
                phone: data.phone || "TBD",
                city: data.city || "TBD",
                state: data.state || "TBD",
                pincode: data.pincode || "TBD",
              },
            });
          } else {
            await tx.labelProfile.create({
              data: {
                userId: user.id,
                labelName: data.labelName || "Unknown Label",
                contactPersonName: data.contactName || data.fullName || "TBD",
                contactPersonRole: "Owner/Manager",
                email: email,
                phone: data.contactPhone || data.phone || "TBD",
                city: data.city || "TBD",
                state: data.state || "TBD",
                country: "India",
                pincode: data.pincode || "TBD",
                description: data.description || "",
                genreFocus: data.genreFocus || "All",
              },
            });
          }

          // Create Notification
          await tx.notification.create({
            data: {
              userId: user.id,
              type: "APPROVAL",
              title: "Application Approved",
              message: `Your application ${application.applicationId} has been APPROVED. Welcome to Fastit Music!`
            }
          });
        } else {
          username = user.username || "";
        }

        // Store credentials to send email AFTER transaction
        if (isNewUser) {
          credentials = { email: user.email, tempPassword, username };
        }
      }

      return { application: updatedApp, credentials };
    });

    // 4. Send Email AFTER Transaction is committed successfully
    let finalApplication = result.application;
    if (result.credentials) {
      const { email, tempPassword, username } = result.credentials;
      console.log(`[AUTH] User created: ${email} | Username: ${username}`);
      
      const mailResult = await sendApprovalEmail(email, tempPassword, username);
      if (mailResult.success) {
        finalApplication = await prisma.application.update({
          where: { id },
          data: { credentialsSent: true },
        });
      } else {
        console.error("[AUTH] Failed to send approval email for:", email, mailResult.error);
      }
    }

    return NextResponse.json({ success: true, application: finalApplication });
  } catch (error: any) {
    console.error("Status update error:", error);
    return NextResponse.json({ 
      error: "Failed to update status", 
      details: error.message,
      stack: error.stack 
    }, { status: 500 });
  }
}

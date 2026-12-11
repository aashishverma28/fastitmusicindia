import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
  maskIdentifier,
  normalizeOptionalString,
  normalizeOptionalYear,
  normalizeRequiredString,
} from "@/lib/profile-utils";

export const dynamic = "force-dynamic";

function buildLabelMaskedFinancials(profile: any) {
  return {
    registrationNumber: maskIdentifier(profile.registrationNumber),
    gstNumber: maskIdentifier(profile.gstNumber),
    panNumber: maskIdentifier(profile.panNumber),
    bankName: profile.bankName || null,
    accountHolder: profile.accountHolder || null,
    accountNumber: maskIdentifier(profile.accountNumber),
    ifscCode: profile.ifscCode || null,
    upiId: profile.upiId || null,
  };
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "LABEL") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const profile = await prisma.labelProfile.findUnique({
      where: { userId: session.user.id },
      include: {
        user: {
          select: {
            email: true,
            username: true,
            role: true,
          },
        },
        _count: {
          select: {
            rosterArtists: true,
            releases: true,
          },
        },
      },
    });

    if (!profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const { user, _count, ...labelFields } = profile;

    return NextResponse.json({
      profile: {
        ...labelFields,
        rosterCount: _count.rosterArtists,
        totalReleases: _count.releases,
      },
      user,
      maskedFinancials: buildLabelMaskedFinancials(profile),
    });
  } catch (error) {
    console.error("Label profile fetch error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "LABEL") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const existing = await prisma.labelProfile.findUnique({
      where: { userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const labelName =
      body.labelName !== undefined ? normalizeRequiredString(body.labelName) : existing.labelName;
    const contactPersonName =
      body.contactPersonName !== undefined
        ? normalizeRequiredString(body.contactPersonName)
        : existing.contactPersonName;
    const contactPersonRole =
      body.contactPersonRole !== undefined
        ? normalizeRequiredString(body.contactPersonRole)
        : existing.contactPersonRole;
    const email = body.email !== undefined ? normalizeRequiredString(body.email) : existing.email;
    const phone = body.phone !== undefined ? normalizeRequiredString(body.phone) : existing.phone;
    const city = body.city !== undefined ? normalizeRequiredString(body.city) : existing.city;
    const state = body.state !== undefined ? normalizeRequiredString(body.state) : existing.state;
    const pincode = body.pincode !== undefined ? normalizeRequiredString(body.pincode) : existing.pincode;

    if (!labelName || !contactPersonName || !contactPersonRole || !email || !phone || !city || !state || !pincode) {
      return NextResponse.json(
        { error: "Label name, contact person, role, email, phone, city, state, and pincode are required." },
        { status: 400 }
      );
    }

    if (
      body.yearEstablished !== undefined &&
      body.yearEstablished !== null &&
      body.yearEstablished !== "" &&
      normalizeOptionalYear(body.yearEstablished) === null
    ) {
      return NextResponse.json({ error: "Please enter a valid establishment year." }, { status: 400 });
    }

    const updatedProfile = await prisma.labelProfile.update({
      where: { userId: session.user.id },
      data: {
        labelName,
        logo: body.logo !== undefined ? normalizeOptionalString(body.logo) : existing.logo,
        website: body.website !== undefined ? normalizeOptionalString(body.website) : existing.website,
        yearEstablished:
          body.yearEstablished !== undefined
            ? normalizeOptionalYear(body.yearEstablished)
            : existing.yearEstablished,
        genreFocus:
          body.genreFocus !== undefined ? normalizeOptionalString(body.genreFocus) : existing.genreFocus,
        description:
          body.description !== undefined ? normalizeOptionalString(body.description) : existing.description,
        contactPersonName,
        contactPersonRole,
        email,
        phone,
        whatsapp: body.whatsapp !== undefined ? normalizeOptionalString(body.whatsapp) : existing.whatsapp,
        city,
        state,
        country: body.country !== undefined ? normalizeRequiredString(body.country) || existing.country : existing.country,
        pincode,
        instagramUrl:
          body.instagramUrl !== undefined ? normalizeOptionalString(body.instagramUrl) : existing.instagramUrl,
        youtubeUrl:
          body.youtubeUrl !== undefined ? normalizeOptionalString(body.youtubeUrl) : existing.youtubeUrl,
        twitterUrl:
          body.twitterUrl !== undefined ? normalizeOptionalString(body.twitterUrl) : existing.twitterUrl,
        facebookUrl:
          body.facebookUrl !== undefined ? normalizeOptionalString(body.facebookUrl) : existing.facebookUrl,
        spotifyUrl:
          body.spotifyUrl !== undefined ? normalizeOptionalString(body.spotifyUrl) : existing.spotifyUrl,
        appleMusicUrl:
          body.appleMusicUrl !== undefined ? normalizeOptionalString(body.appleMusicUrl) : existing.appleMusicUrl,
        // Preserve existing settings route updates when financial fields are explicitly supplied
        bankName: body.bankName !== undefined ? normalizeOptionalString(body.bankName) : existing.bankName,
        accountHolder:
          body.accountHolder !== undefined ? normalizeOptionalString(body.accountHolder) : existing.accountHolder,
        accountNumber:
          body.accountNumber !== undefined ? normalizeOptionalString(body.accountNumber) : existing.accountNumber,
        ifscCode: body.ifscCode !== undefined ? normalizeOptionalString(body.ifscCode) : existing.ifscCode,
        upiId: body.upiId !== undefined ? normalizeOptionalString(body.upiId) : existing.upiId,
        panNumber: body.panNumber !== undefined ? normalizeOptionalString(body.panNumber) : existing.panNumber,
        gstNumber: body.gstNumber !== undefined ? normalizeOptionalString(body.gstNumber) : existing.gstNumber,
      },
      include: {
        user: {
          select: {
            email: true,
            username: true,
            role: true,
          },
        },
        _count: {
          select: {
            rosterArtists: true,
            releases: true,
          },
        },
      },
    });

    const { user, _count, ...labelFields } = updatedProfile;

    return NextResponse.json({
      success: true,
      profile: {
        ...labelFields,
        rosterCount: _count.rosterArtists,
        totalReleases: _count.releases,
      },
      user,
      maskedFinancials: buildLabelMaskedFinancials(updatedProfile),
    });
  } catch (error: unknown) {
    console.error("Profile update error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: "Failed to update profile: " + message }, { status: 500 });
  }
}

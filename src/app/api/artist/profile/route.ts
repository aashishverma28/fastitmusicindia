import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
  maskIdentifier,
  normalizeOptionalString,
  normalizeRequiredString,
} from "@/lib/profile-utils";

export const dynamic = "force-dynamic";

function sanitizeArtistProfile(profile: any) {
  return {
    id: profile.id,
    userId: profile.userId,
    fullName: profile.fullName,
    stageName: profile.stageName,
    dob: profile.dob,
    gender: profile.gender,
    bio: profile.bio,
    profilePhoto: profile.profilePhoto,
    primaryGenre: profile.primaryGenre,
    secondaryGenre: profile.secondaryGenre,
    primaryLanguage: profile.primaryLanguage,
    city: profile.city,
    state: profile.state,
    country: profile.country,
    pincode: profile.pincode,
    phone: profile.phone,
    whatsapp: profile.whatsapp,
    instagramUrl: profile.instagramUrl,
    youtubeUrl: profile.youtubeUrl,
    spotifyUrl: profile.spotifyUrl,
    appleMusicUrl: profile.appleMusicUrl,
    twitterUrl: profile.twitterUrl,
    facebookUrl: profile.facebookUrl,
    isVerified: profile.isVerified,
    verificationBadge: profile.verificationBadge,
    labelName: profile.label?.labelName || null,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

function buildArtistMaskedFinancials(profile: any) {
  return {
    govIdType: profile.govIdType || null,
    govIdNumber: maskIdentifier(profile.govIdNumber),
    bankName: profile.bankName || null,
    accountNumber: maskIdentifier(profile.accountNumber),
    ifscCode: profile.ifscCode || null,
    upiId: profile.upiId || null,
    panNumber: maskIdentifier(profile.panNumber),
  };
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "ARTIST") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const profile = await prisma.artistProfile.findUnique({
      where: { userId: session.user.id },
      include: {
        user: {
          select: {
            email: true,
            username: true,
            role: true,
          },
        },
        label: {
          select: {
            labelName: true,
          },
        },
      },
    });

    if (!profile) {
      return NextResponse.json({ error: "Artist profile not found" }, { status: 404 });
    }

    return NextResponse.json({
      profile: sanitizeArtistProfile(profile),
      user: profile.user,
      maskedFinancials: buildArtistMaskedFinancials(profile),
    });
  } catch (error) {
    console.error("Artist profile fetch error:", error);
    return NextResponse.json({ error: "Failed to load artist profile" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "ARTIST") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();

    const fullName = normalizeRequiredString(body.fullName);
    const stageName = normalizeRequiredString(body.stageName);
    const primaryGenre = normalizeRequiredString(body.primaryGenre);
    const primaryLanguage = normalizeRequiredString(body.primaryLanguage);
    const city = normalizeRequiredString(body.city);
    const state = normalizeRequiredString(body.state);
    const pincode = normalizeRequiredString(body.pincode);
    const phone = normalizeRequiredString(body.phone);

    if (!fullName || !stageName || !primaryGenre || !primaryLanguage || !city || !state || !pincode || !phone) {
      return NextResponse.json(
        { error: "Full name, stage name, primary genre, language, phone, city, state, and pincode are required." },
        { status: 400 }
      );
    }

    let parsedDob: Date | null = null;
    if (body.dob) {
      const candidate = new Date(body.dob);
      if (Number.isNaN(candidate.getTime())) {
        return NextResponse.json({ error: "Invalid date of birth provided." }, { status: 400 });
      }
      parsedDob = candidate;
    }

    const updatedProfile = await prisma.artistProfile.update({
      where: { userId: session.user.id },
      data: {
        fullName,
        stageName,
        dob: body.dob !== undefined ? parsedDob : undefined,
        gender: normalizeOptionalString(body.gender),
        bio: normalizeOptionalString(body.bio),
        profilePhoto: normalizeOptionalString(body.profilePhoto),
        primaryGenre,
        secondaryGenre: normalizeOptionalString(body.secondaryGenre),
        primaryLanguage,
        city,
        state,
        country: normalizeRequiredString(body.country) || "India",
        pincode,
        phone,
        whatsapp: normalizeOptionalString(body.whatsapp),
        instagramUrl: normalizeOptionalString(body.instagramUrl),
        youtubeUrl: normalizeOptionalString(body.youtubeUrl),
        spotifyUrl: normalizeOptionalString(body.spotifyUrl),
        appleMusicUrl: normalizeOptionalString(body.appleMusicUrl),
        twitterUrl: normalizeOptionalString(body.twitterUrl),
        facebookUrl: normalizeOptionalString(body.facebookUrl),
      },
      include: {
        user: {
          select: {
            email: true,
            username: true,
            role: true,
          },
        },
        label: {
          select: {
            labelName: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      profile: sanitizeArtistProfile(updatedProfile),
      user: updatedProfile.user,
      maskedFinancials: buildArtistMaskedFinancials(updatedProfile),
    });
  } catch (error: unknown) {
    console.error("Artist profile update error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: "Failed to update artist profile: " + message }, { status: 500 });
  }
}

"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Instagram,
  Loader2,
  MapPin,
  Music,
  Phone,
  Save,
  ShieldCheck,
  User,
  Youtube,
} from "lucide-react";
import { uploadFile } from "@/lib/supabase";
import {
  MAX_PROFILE_IMAGE_SIZE_BYTES,
  notifyProfileUpdated,
} from "@/lib/profile-utils";
import ChangePasswordCard from "@/components/settings/ChangePasswordCard";
import {
  MaskedKycNotice,
  ProfileHeaderCard,
  ReadonlyInfoItem,
} from "@/components/profile/ProfileShared";

interface ArtistProfileFormState {
  fullName: string;
  stageName: string;
  dob: string;
  gender: string;
  bio: string;
  profilePhoto: string;
  primaryGenre: string;
  secondaryGenre: string;
  primaryLanguage: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  phone: string;
  whatsapp: string;
  instagramUrl: string;
  youtubeUrl: string;
  spotifyUrl: string;
  appleMusicUrl: string;
  twitterUrl: string;
  facebookUrl: string;
}

interface ArtistMaskedFinancials {
  govIdType: string | null;
  govIdNumber: string | null;
  bankName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  upiId: string | null;
  panNumber: string | null;
}

export default function ArtistProfilePage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [userMeta, setUserMeta] = useState<{ email: string; username: string | null }>({
    email: "",
    username: null,
  });
  const [profileStatus, setProfileStatus] = useState<{
    isVerified: boolean;
    verificationBadge: boolean;
    labelName: string | null;
  }>({
    isVerified: false,
    verificationBadge: false,
    labelName: null,
  });
  const [maskedFinancials, setMaskedFinancials] = useState<ArtistMaskedFinancials | null>(null);

  const [formData, setFormData] = useState<ArtistProfileFormState>({
    fullName: "",
    stageName: "",
    dob: "",
    gender: "",
    bio: "",
    profilePhoto: "",
    primaryGenre: "",
    secondaryGenre: "",
    primaryLanguage: "",
    city: "",
    state: "",
    country: "India",
    pincode: "",
    phone: "",
    whatsapp: "",
    instagramUrl: "",
    youtubeUrl: "",
    spotifyUrl: "",
    appleMusicUrl: "",
    twitterUrl: "",
    facebookUrl: "",
  });

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await fetch("/api/artist/profile", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setFeedback({ type: "error", text: data.error || "Failed to load profile." });
          return;
        }

        const p = data.profile;
        setUserMeta({
          email: data.user?.email || "",
          username: data.user?.username || null,
        });
        setProfileStatus({
          isVerified: Boolean(p.isVerified),
          verificationBadge: Boolean(p.verificationBadge),
          labelName: p.labelName || null,
        });
        setMaskedFinancials(data.maskedFinancials || null);

        setFormData({
          fullName: p.fullName || "",
          stageName: p.stageName || "",
          dob: p.dob ? new Date(p.dob).toISOString().split("T")[0] : "",
          gender: p.gender || "",
          bio: p.bio || "",
          profilePhoto: p.profilePhoto || "",
          primaryGenre: p.primaryGenre || "",
          secondaryGenre: p.secondaryGenre || "",
          primaryLanguage: p.primaryLanguage || "",
          city: p.city || "",
          state: p.state || "",
          country: p.country || "India",
          pincode: p.pincode || "",
          phone: p.phone || "",
          whatsapp: p.whatsapp || "",
          instagramUrl: p.instagramUrl || "",
          youtubeUrl: p.youtubeUrl || "",
          spotifyUrl: p.spotifyUrl || "",
          appleMusicUrl: p.appleMusicUrl || "",
          twitterUrl: p.twitterUrl || "",
          facebookUrl: p.facebookUrl || "",
        });
      } catch {
        setFeedback({ type: "error", text: "Unable to connect to profile service." });
      } finally {
        setIsLoading(false);
      }
    };

    loadProfile();
  }, []);

  const updateField = (field: keyof ArtistProfileFormState, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFeedback({ type: "error", text: "Please select a valid image file (PNG, JPG, WebP)." });
      e.target.value = "";
      return;
    }

    if (file.size > MAX_PROFILE_IMAGE_SIZE_BYTES) {
      setFeedback({ type: "error", text: "Profile photo exceeds the 10MB limit." });
      e.target.value = "";
      return;
    }

    setFeedback(null);
    setIsUploadingPhoto(true);
    try {
      const url = await uploadFile(file, "releases", "artists");
      setFormData((prev) => ({ ...prev, profilePhoto: url }));
      setFeedback({
        type: "success",
        text: "Photo uploaded. Click Save Profile Changes to apply it across your portal.",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setFeedback({ type: "error", text: `Photo upload failed: ${message}` });
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIsSaving(true);

    try {
      const res = await fetch("/api/artist/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();

      if (res.ok) {
        setFeedback({ type: "success", text: "Artist profile updated successfully." });
        notifyProfileUpdated();
      } else {
        setFeedback({ type: "error", text: data.error || "Failed to update artist profile." });
      }
    } catch {
      setFeedback({ type: "error", text: "Error saving profile changes." });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-[10px] font-black uppercase tracking-widest text-white/30">
          Loading Artist Profile...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-20">
      <ProfileHeaderCard
        title={formData.stageName || formData.fullName || "Artist Profile"}
        subtitle={
          formData.fullName
            ? `Legal Name: ${formData.fullName} • ${formData.primaryGenre || "Independent Artist"}`
            : "Manage your stage identity, social links, and security."
        }
        username={userMeta.username}
        email={userMeta.email}
        imageUrl={formData.profilePhoto}
        isVerified={profileStatus.isVerified}
        verifiedLabel="Verified Artist"
        accent="primary"
        uploadInputId="artist-profile-photo-input"
        isUploading={isUploadingPhoto}
        onImageSelected={handlePhotoUpload}
        badges={
          <>
            {profileStatus.labelName && (
              <span className="px-3 py-1 rounded-full bg-secondary/10 border border-secondary/20 text-secondary text-[10px] font-black uppercase tracking-widest">
                Signed Label: {profileStatus.labelName}
              </span>
            )}
            {profileStatus.verificationBadge && (
              <span className="px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Roster Badge Active
              </span>
            )}
          </>
        }
      />

      {feedback && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-3 text-xs font-bold ${
            feedback.type === "success"
              ? "bg-green-500/10 border-green-500/20 text-green-400"
              : "bg-red-500/10 border-red-500/20 text-red-400"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="space-y-8">
        {/* Identity & Bio */}
        <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-white/5">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white italic uppercase tracking-tight">
                Artist Identity &amp; Bio
              </h2>
              <p className="text-xs text-white/40">
                Information used across your DSP distribution catalog and public artist credits.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Stage Name *
              </label>
              <input
                type="text"
                required
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.stageName}
                onChange={(e) => updateField("stageName", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Legal Full Name *
              </label>
              <input
                type="text"
                required
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Primary Genre *
              </label>
              <input
                type="text"
                required
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.primaryGenre}
                onChange={(e) => updateField("primaryGenre", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Secondary Genre
              </label>
              <input
                type="text"
                placeholder="Optional"
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.secondaryGenre}
                onChange={(e) => updateField("secondaryGenre", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Primary Language *
              </label>
              <input
                type="text"
                required
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.primaryLanguage}
                onChange={(e) => updateField("primaryLanguage", e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Date of Birth
                </label>
                <input
                  type="date"
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                  value={formData.dob}
                  onChange={(e) => updateField("dob", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Gender
                </label>
                <input
                  type="text"
                  placeholder="Optional"
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                  value={formData.gender}
                  onChange={(e) => updateField("gender", e.target.value)}
                />
              </div>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Artist Biography
              </label>
              <textarea
                rows={4}
                placeholder="Write a short bio highlighting your sound, inspirations, and achievements..."
                className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-white text-sm outline-none focus:border-primary/50 resize-none"
                value={formData.bio}
                onChange={(e) => updateField("bio", e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Contact & Location */}
        <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-white/5">
            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-primary">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white italic uppercase tracking-tight">
                Contact &amp; Location
              </h2>
              <p className="text-xs text-white/40">
                Phone and address coordinates used for rights administration.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Phone Number *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-white/25 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-primary/50"
                  value={formData.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                WhatsApp Number
              </label>
              <input
                type="text"
                placeholder="Optional"
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.whatsapp}
                onChange={(e) => updateField("whatsapp", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Country
              </label>
              <input
                type="text"
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.country}
                onChange={(e) => updateField("country", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                City *
              </label>
              <input
                type="text"
                required
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.city}
                onChange={(e) => updateField("city", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                State *
              </label>
              <input
                type="text"
                required
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.state}
                onChange={(e) => updateField("state", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Pincode *
              </label>
              <input
                type="text"
                required
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.pincode}
                onChange={(e) => updateField("pincode", e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Social & DSP Profile Links */}
        <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-white/5">
            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-primary">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white italic uppercase tracking-tight">
                Streaming &amp; Social Profiles
              </h2>
              <p className="text-xs text-white/40">
                Artist DSP pages and social handles for release mapping and verification.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Spotify Artist URL
              </label>
              <div className="relative">
                <Music className="w-4 h-4 text-green-400/60 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="https://open.spotify.com/artist/..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-primary/50"
                  value={formData.spotifyUrl}
                  onChange={(e) => updateField("spotifyUrl", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Apple Music Artist URL
              </label>
              <input
                type="text"
                placeholder="https://music.apple.com/artist/..."
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.appleMusicUrl}
                onChange={(e) => updateField("appleMusicUrl", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                YouTube Channel URL
              </label>
              <div className="relative">
                <Youtube className="w-4 h-4 text-red-400/60 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="https://youtube.com/@..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-primary/50"
                  value={formData.youtubeUrl}
                  onChange={(e) => updateField("youtubeUrl", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Instagram URL / Handle
              </label>
              <div className="relative">
                <Instagram className="w-4 h-4 text-pink-400/60 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="https://instagram.com/..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-primary/50"
                  value={formData.instagramUrl}
                  onChange={(e) => updateField("instagramUrl", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Twitter / X URL
              </label>
              <input
                type="text"
                placeholder="https://x.com/..."
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.twitterUrl}
                onChange={(e) => updateField("twitterUrl", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Facebook URL
              </label>
              <input
                type="text"
                placeholder="https://facebook.com/..."
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-primary/50"
                value={formData.facebookUrl}
                onChange={(e) => updateField("facebookUrl", e.target.value)}
              />
            </div>
          </div>

          <div className="pt-4 flex justify-end border-t border-white/5">
            <button
              type="submit"
              disabled={isSaving || isUploadingPhoto}
              className="btn-gradient px-10 py-4 rounded-xl text-black font-black text-xs uppercase tracking-widest flex items-center gap-2.5 hover:scale-[1.01] transition-all disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Profile Changes
            </button>
          </div>
        </div>
      </form>

      {/* Read-only KYC & Payout Details */}
      <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 space-y-6">
        <div className="space-y-1 pb-4 border-b border-white/5">
          <h2 className="text-xl font-black text-white italic uppercase tracking-tight">
            KYC &amp; Payout Details (Verified / Read-Only)
          </h2>
          <p className="text-xs text-white/40">
            Sensitive identity and bank payout coordinates are masked and locked against unauthorized edits.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ReadonlyInfoItem label="Government ID Type" value={maskedFinancials?.govIdType} />
          <ReadonlyInfoItem label="Government ID Number" value={maskedFinancials?.govIdNumber} />
          <ReadonlyInfoItem label="PAN Number" value={maskedFinancials?.panNumber} />
          <ReadonlyInfoItem label="Bank Name" value={maskedFinancials?.bankName} />
          <ReadonlyInfoItem label="Account Number" value={maskedFinancials?.accountNumber} />
          <ReadonlyInfoItem label="IFSC Code" value={maskedFinancials?.ifscCode} />
          <ReadonlyInfoItem label="UPI ID" value={maskedFinancials?.upiId} />
        </div>

        <MaskedKycNotice
          description="To update your KYC documents or bank payout account, open a support ticket with the Fastit verification team."
          actionHref="/dashboard/artist/support"
          actionLabel="Contact Support"
        />
      </div>

      {/* Password & Security */}
      <ChangePasswordCard accent="primary" />
    </div>
  );
}

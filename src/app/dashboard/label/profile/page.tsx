"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Globe,
  Instagram,
  Loader2,
  Mail,
  MapPin,
  Music,
  Phone,
  Save,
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

interface LabelProfileFormState {
  labelName: string;
  logo: string;
  website: string;
  yearEstablished: string;
  genreFocus: string;
  description: string;
  contactPersonName: string;
  contactPersonRole: string;
  email: string;
  phone: string;
  whatsapp: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  instagramUrl: string;
  youtubeUrl: string;
  spotifyUrl: string;
  appleMusicUrl: string;
  twitterUrl: string;
  facebookUrl: string;
}

interface LabelMaskedFinancials {
  registrationNumber: string | null;
  gstNumber: string | null;
  panNumber: string | null;
  bankName: string | null;
  accountHolder: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  upiId: string | null;
}

export default function LabelProfilePage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [userMeta, setUserMeta] = useState<{ email: string; username: string | null }>({
    email: "",
    username: null,
  });
  const [labelStats, setLabelStats] = useState<{
    isVerified: boolean;
    businessType: string | null;
    rosterCount: number;
    totalReleases: number;
  }>({
    isVerified: false,
    businessType: null,
    rosterCount: 0,
    totalReleases: 0,
  });
  const [maskedFinancials, setMaskedFinancials] = useState<LabelMaskedFinancials | null>(null);

  const [formData, setFormData] = useState<LabelProfileFormState>({
    labelName: "",
    logo: "",
    website: "",
    yearEstablished: "",
    genreFocus: "",
    description: "",
    contactPersonName: "",
    contactPersonRole: "",
    email: "",
    phone: "",
    whatsapp: "",
    city: "",
    state: "",
    country: "India",
    pincode: "",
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
        const res = await fetch("/api/label/profile", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setFeedback({ type: "error", text: data.error || "Failed to load label profile." });
          return;
        }

        const p = data.profile;
        setUserMeta({
          email: data.user?.email || p.email || "",
          username: data.user?.username || null,
        });
        setLabelStats({
          isVerified: Boolean(p.isVerified),
          businessType: p.businessType || null,
          rosterCount: typeof p.rosterCount === "number" ? p.rosterCount : p.artistCount || 0,
          totalReleases: typeof p.totalReleases === "number" ? p.totalReleases : p.releaseCount || 0,
        });
        setMaskedFinancials(data.maskedFinancials || null);

        setFormData({
          labelName: p.labelName || "",
          logo: p.logo || "",
          website: p.website || "",
          yearEstablished: p.yearEstablished ? String(p.yearEstablished) : "",
          genreFocus: p.genreFocus || "",
          description: p.description || "",
          contactPersonName: p.contactPersonName || "",
          contactPersonRole: p.contactPersonRole || "",
          email: p.email || "",
          phone: p.phone || "",
          whatsapp: p.whatsapp || "",
          city: p.city || "",
          state: p.state || "",
          country: p.country || "India",
          pincode: p.pincode || "",
          instagramUrl: p.instagramUrl || "",
          youtubeUrl: p.youtubeUrl || "",
          spotifyUrl: p.spotifyUrl || "",
          appleMusicUrl: p.appleMusicUrl || "",
          twitterUrl: p.twitterUrl || "",
          facebookUrl: p.facebookUrl || "",
        });
      } catch {
        setFeedback({ type: "error", text: "Unable to connect to label profile service." });
      } finally {
        setIsLoading(false);
      }
    };

    loadProfile();
  }, []);

  const updateField = (field: keyof LabelProfileFormState, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFeedback({ type: "error", text: "Please select a valid image file (PNG, JPG, WebP)." });
      e.target.value = "";
      return;
    }

    if (file.size > MAX_PROFILE_IMAGE_SIZE_BYTES) {
      setFeedback({ type: "error", text: "Label logo exceeds the 10MB limit." });
      e.target.value = "";
      return;
    }

    setFeedback(null);
    setIsUploadingLogo(true);
    try {
      const url = await uploadFile(file, "releases", "labels");
      setFormData((prev) => ({ ...prev, logo: url }));
      setFeedback({
        type: "success",
        text: "Logo uploaded. Click Save Profile Changes to publish it across your portal.",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setFeedback({ type: "error", text: `Logo upload failed: ${message}` });
    } finally {
      setIsUploadingLogo(false);
      e.target.value = "";
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIsSaving(true);

    try {
      const res = await fetch("/api/label/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();

      if (res.ok) {
        setFeedback({ type: "success", text: "Label profile updated successfully." });
        notifyProfileUpdated();
      } else {
        setFeedback({ type: "error", text: data.error || "Failed to update label profile." });
      }
    } catch {
      setFeedback({ type: "error", text: "Error saving label profile." });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-8 h-8 text-secondary animate-spin" />
        <p className="text-[10px] font-black uppercase tracking-widest text-white/30">
          Loading Label Profile...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-20">
      <ProfileHeaderCard
        title={formData.labelName || "Label Profile"}
        subtitle={`${labelStats.businessType || "Music Distribution Label"} • ${
          formData.genreFocus || "Multi-Genre Catalog"
        }`}
        username={userMeta.username}
        email={userMeta.email}
        imageUrl={formData.logo}
        isVerified={labelStats.isVerified}
        verifiedLabel="Verified Label"
        accent="secondary"
        uploadInputId="label-profile-logo-input"
        isUploading={isUploadingLogo}
        onImageSelected={handleLogoUpload}
        badges={
          <>
            <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/70 text-[10px] font-black uppercase tracking-widest">
              {labelStats.rosterCount} Roster {labelStats.rosterCount === 1 ? "Artist" : "Artists"}
            </span>
            <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/70 text-[10px] font-black uppercase tracking-widest">
              {labelStats.totalReleases} Catalog {labelStats.totalReleases === 1 ? "Release" : "Releases"}
            </span>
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
        {/* Label Identity */}
        <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-white/5">
            <div className="w-10 h-10 rounded-xl bg-secondary/10 border border-secondary/20 flex items-center justify-center text-secondary">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white italic uppercase tracking-tight">
                Label Brand &amp; Identity
              </h2>
              <p className="text-xs text-white/40">
                Institutional label metadata shown across distribution rights and statements.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Label Name *
              </label>
              <input
                type="text"
                required
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                value={formData.labelName}
                onChange={(e) => updateField("labelName", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Official Website
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-white/25 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="https://yourlabel.com"
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-secondary/50"
                  value={formData.website}
                  onChange={(e) => updateField("website", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Primary Genre Focus
              </label>
              <input
                type="text"
                placeholder="e.g. Pop, Hip Hop, Indie"
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                value={formData.genreFocus}
                onChange={(e) => updateField("genreFocus", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Year Established
              </label>
              <input
                type="number"
                min={1900}
                max={new Date().getFullYear() + 1}
                placeholder="e.g. 2022"
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                value={formData.yearEstablished}
                onChange={(e) => updateField("yearEstablished", e.target.value)}
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                About The Label
              </label>
              <textarea
                rows={4}
                placeholder="Describe your label's roster focus, catalog mission, and territories..."
                className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-white text-sm outline-none focus:border-secondary/50 resize-none"
                value={formData.description}
                onChange={(e) => updateField("description", e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Contact Person & Headquarters */}
        <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-white/5">
            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-secondary">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white italic uppercase tracking-tight">
                Primary Contact &amp; Office Address
              </h2>
              <p className="text-xs text-white/40">
                Authorized representative and official communication details.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Contact Person Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-white/25 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-secondary/50"
                  value={formData.contactPersonName}
                  onChange={(e) => updateField("contactPersonName", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Role / Designation *
              </label>
              <input
                type="text"
                required
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                value={formData.contactPersonRole}
                onChange={(e) => updateField("contactPersonRole", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Label Contact Email *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-white/25 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-secondary/50"
                  value={formData.email}
                  onChange={(e) => updateField("email", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Phone *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-white/25 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-secondary/50"
                    value={formData.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  WhatsApp
                </label>
                <input
                  type="text"
                  placeholder="Optional"
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                  value={formData.whatsapp}
                  onChange={(e) => updateField("whatsapp", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 md:col-span-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  City *
                </label>
                <input
                  type="text"
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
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
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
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
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                  value={formData.pincode}
                  onChange={(e) => updateField("pincode", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Country
                </label>
                <input
                  type="text"
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                  value={formData.country}
                  onChange={(e) => updateField("country", e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Social & DSP Profiles */}
        <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-white/5">
            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-secondary">
              <Music className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white italic uppercase tracking-tight">
                Label Channels &amp; Social Links
              </h2>
              <p className="text-xs text-white/40">
                Public label channels across streaming and social networks.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Instagram URL
              </label>
              <div className="relative">
                <Instagram className="w-4 h-4 text-pink-400/60 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="https://instagram.com/..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-secondary/50"
                  value={formData.instagramUrl}
                  onChange={(e) => updateField("instagramUrl", e.target.value)}
                />
              </div>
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
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm outline-none focus:border-secondary/50"
                  value={formData.youtubeUrl}
                  onChange={(e) => updateField("youtubeUrl", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Spotify Label / Playlist URL
              </label>
              <input
                type="text"
                placeholder="https://open.spotify.com/..."
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                value={formData.spotifyUrl}
                onChange={(e) => updateField("spotifyUrl", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Apple Music URL
              </label>
              <input
                type="text"
                placeholder="https://music.apple.com/..."
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                value={formData.appleMusicUrl}
                onChange={(e) => updateField("appleMusicUrl", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Twitter / X URL
              </label>
              <input
                type="text"
                placeholder="https://x.com/..."
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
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
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm outline-none focus:border-secondary/50"
                value={formData.facebookUrl}
                onChange={(e) => updateField("facebookUrl", e.target.value)}
              />
            </div>
          </div>

          <div className="pt-4 flex justify-end border-t border-white/5">
            <button
              type="submit"
              disabled={isSaving || isUploadingLogo}
              className="btn-gradient px-10 py-4 rounded-xl text-black font-black text-xs uppercase tracking-widest flex items-center gap-2.5 hover:scale-[1.01] transition-all disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Profile Changes
            </button>
          </div>
        </div>
      </form>

      {/* Read-only Business & Payout Overview */}
      <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 space-y-6">
        <div className="space-y-1 pb-4 border-b border-white/5">
          <h2 className="text-xl font-black text-white italic uppercase tracking-tight">
            Business &amp; Payout Details (Masked / Read-Only)
          </h2>
          <p className="text-xs text-white/40">
            Tax registration and payout bank coordinates are masked here for security.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ReadonlyInfoItem label="Registration Number" value={maskedFinancials?.registrationNumber} />
          <ReadonlyInfoItem label="GST Number" value={maskedFinancials?.gstNumber} />
          <ReadonlyInfoItem label="PAN Number" value={maskedFinancials?.panNumber} />
          <ReadonlyInfoItem label="Bank Name" value={maskedFinancials?.bankName} />
          <ReadonlyInfoItem label="Account Holder" value={maskedFinancials?.accountHolder} />
          <ReadonlyInfoItem label="Account Number" value={maskedFinancials?.accountNumber} />
          <ReadonlyInfoItem label="IFSC Code" value={maskedFinancials?.ifscCode} />
          <ReadonlyInfoItem label="UPI ID" value={maskedFinancials?.upiId} />
        </div>

        <MaskedKycNotice
          description="Need to update banking or tax registration records? Manage them in Label Financial Settings."
          actionHref="/dashboard/label/settings"
          actionLabel="Open Label Settings"
        />
      </div>

      {/* Password & Security */}
      <ChangePasswordCard accent="secondary" />
    </div>
  );
}

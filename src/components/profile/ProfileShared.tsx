"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Camera, Loader2 } from "lucide-react";
import { RealIcon } from "@/components/shared/RealIcon";

interface ProfileHeaderCardProps {
  title: string;
  subtitle: string;
  username?: string | null;
  email?: string | null;
  imageUrl?: string | null;
  isVerified: boolean;
  verifiedLabel: string;
  pendingLabel?: string;
  accent?: "primary" | "secondary";
  uploadInputId: string;
  isUploading: boolean;
  onImageSelected: (e: React.ChangeEvent<HTMLInputElement>) => void;
  badges?: ReactNode;
}

/**
 * Shared profile identity banner featuring round avatar/logo upload and verification badges.
 */
export function ProfileHeaderCard({
  title,
  subtitle,
  username,
  email,
  imageUrl,
  isVerified,
  verifiedLabel,
  pendingLabel = "Verification Pending",
  accent = "primary",
  uploadInputId,
  isUploading,
  onImageSelected,
  badges,
}: ProfileHeaderCardProps) {
  const initials =
    title
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "F";

  const accentTextClass = accent === "primary" ? "text-primary" : "text-secondary";

  return (
    <div className="glass p-8 md:p-10 rounded-[2.5rem] border border-white/10 flex flex-col md:flex-row items-center md:items-start gap-8">
      <div className="relative group shrink-0">
        <input
          type="file"
          id={uploadInputId}
          className="hidden"
          accept="image/*"
          onChange={onImageSelected}
          disabled={isUploading}
        />
        <label
          htmlFor={uploadInputId}
          title="Upload profile photo"
          className="w-28 h-28 md:w-32 md:h-32 rounded-full bg-black/50 border-2 border-white/15 overflow-hidden flex items-center justify-center relative cursor-pointer group-hover:border-primary/60 transition-all"
        >
          {imageUrl ? (
            <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
          ) : (
            <span className={`text-3xl font-black ${accentTextClass}`}>{initials}</span>
          )}
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
            {isUploading ? (
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            ) : (
              <>
                <Camera className="w-5 h-5 text-white" />
                <span className="text-[9px] font-black uppercase tracking-widest text-white">
                  Change
                </span>
              </>
            )}
          </div>
        </label>
      </div>

      <div className="flex-1 text-center md:text-left space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
          <h1 className="text-3xl md:text-4xl font-black font-display text-white tracking-tight italic truncate">
            {title}
          </h1>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${
              isVerified
                ? "bg-green-500/10 text-green-400 border-green-500/20"
                : "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"
            }`}
          >
            <RealIcon name="shield" size={14} />
            {isVerified ? verifiedLabel : pendingLabel}
          </span>
        </div>

        <p className="text-sm text-white/60 font-medium">{subtitle}</p>

        <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 text-xs text-white/40 font-mono">
          {username && <span>@{username.replace(/^@/, "")}</span>}
          {username && email && <span>•</span>}
          {email && <span>{email}</span>}
        </div>

        {badges && <div className="flex flex-wrap justify-center md:justify-start gap-2 pt-1">{badges}</div>}
      </div>
    </div>
  );
}

interface ReadonlyInfoItemProps {
  label: string;
  value: string | null | undefined;
}

export function ReadonlyInfoItem({ label, value }: ReadonlyInfoItemProps) {
  return (
    <div className="p-4 rounded-2xl bg-black/30 border border-white/5 space-y-1">
      <p className="text-[10px] font-black uppercase tracking-widest text-white/30">{label}</p>
      <p className="text-sm font-bold text-white/80 font-mono truncate">
        {value || "Not provided"}
      </p>
    </div>
  );
}

interface MaskedKycNoticeProps {
  description: string;
  actionHref: string;
  actionLabel: string;
}

export function MaskedKycNotice({ description, actionHref, actionLabel }: MaskedKycNoticeProps) {
  return (
    <div className="p-5 rounded-2xl bg-primary/5 border border-primary/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <RealIcon name="shield" size={20} className="shrink-0 mt-0.5" />
        <p className="text-xs text-white/60 leading-relaxed">{description}</p>
      </div>
      <Link
        href={actionHref}
        className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[10px] font-black uppercase tracking-widest shrink-0 text-center transition-all inline-flex items-center justify-center gap-1.5"
      >
        <RealIcon name="check" size={14} />
        {actionLabel}
      </Link>
    </div>
  );
}

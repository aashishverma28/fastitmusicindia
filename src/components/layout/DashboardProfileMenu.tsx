"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  CheckCircle2,
  ChevronRight,
  LifeBuoy,
  LogOut,
  Settings,
  User,
} from "lucide-react";
import { PROFILE_UPDATED_EVENT } from "@/lib/profile-utils";

interface ProfileSummary {
  displayName: string;
  handle: string;
  email: string;
  avatarUrl: string | null;
  isVerified: boolean;
}

interface DashboardProfileMenuProps {
  role: "ARTIST" | "LABEL";
  fallbackName: string;
  fallbackSubtitle: string;
  accent: "primary" | "secondary";
  profileHref: string;
  settingsHref: string;
  supportHref?: string;
}

/**
 * Interactive top-right profile avatar button and menu shared by Artist and Label headers.
 */
export default function DashboardProfileMenu({
  role,
  fallbackName,
  fallbackSubtitle,
  accent,
  profileHref,
  settingsHref,
  supportHref,
}: DashboardProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [summary, setSummary] = useState<ProfileSummary | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchSummary = useCallback(async () => {
    const endpoint = role === "ARTIST" ? "/api/artist/profile" : "/api/label/profile";
    try {
      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const profile = data.profile;
      const user = data.user;
      if (!profile) return;

      setSummary({
        displayName:
          role === "ARTIST"
            ? profile.stageName || profile.fullName || fallbackName
            : profile.labelName || fallbackName,
        handle: user?.username || user?.email || "",
        email: user?.email || profile.email || "",
        avatarUrl: role === "ARTIST" ? profile.profilePhoto || null : profile.logo || null,
        isVerified: Boolean(profile.isVerified),
      });
    } catch {
      // Fall back gracefully to session defaults
    }
  }, [role, fallbackName]);

  useEffect(() => {
    fetchSummary();
    const handleProfileUpdated = () => {
      fetchSummary();
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    return () => {
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    };
  }, [fetchSummary]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const displayName = summary?.displayName || fallbackName;
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || (role === "ARTIST" ? "A" : "L");

  const statusLabel = summary?.isVerified
    ? role === "ARTIST"
      ? "Verified Artist"
      : "Verified Label"
    : fallbackSubtitle;

  const isPrimary = accent === "primary";
  const accentTextClass = isPrimary ? "text-primary" : "text-secondary";
  const hoverAccentClass = isPrimary
    ? "group-hover:text-primary"
    : "group-hover:text-secondary";
  const ringHoverClass = isPrimary
    ? "group-hover:border-primary/60"
    : "group-hover:border-secondary/60";
  const badgeColorClass = isPrimary
    ? "bg-primary/10 text-primary border-primary/20"
    : "bg-secondary/10 text-secondary border-secondary/20";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Open profile menu"
        className="flex items-center gap-3 cursor-pointer group focus:outline-none"
      >
        <div className="text-right hidden sm:block">
          <p className={`text-xs font-bold text-foreground transition-colors ${hoverAccentClass} max-w-[160px] truncate`}>
            {displayName}
          </p>
          <p className="text-[10px] text-foreground/40 font-black uppercase tracking-widest">
            {statusLabel}
          </p>
        </div>

        <div
          className={`w-10 h-10 rounded-full bg-background border border-foreground/15 overflow-hidden flex items-center justify-center font-black text-xs ${accentTextClass} ${ringHoverClass} transition-all shadow-sm`}
        >
          {summary?.avatarUrl ? (
            <img
              src={summary.avatarUrl}
              alt={displayName}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            role="menu"
            className="absolute right-0 mt-3 w-72 bg-[#0c0c10]/95 backdrop-blur-xl border border-white/10 rounded-[1.75rem] shadow-[0_30px_60px_rgba(0,0,0,0.65)] z-50 overflow-hidden"
          >
            {/* Header Summary */}
            <div className="p-5 bg-white/[0.03] border-b border-white/10 flex items-center gap-3.5">
              <div
                className={`w-12 h-12 rounded-full bg-black/50 border border-white/15 overflow-hidden flex items-center justify-center font-black text-sm shrink-0 ${accentTextClass}`}
              >
                {summary?.avatarUrl ? (
                  <img
                    src={summary.avatarUrl}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-white truncate">{displayName}</p>
                {summary?.handle && (
                  <p className="text-[11px] text-white/45 truncate font-mono">{summary.handle}</p>
                )}
                <div className={`mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-widest ${badgeColorClass}`}>
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{statusLabel}</span>
                </div>
              </div>
            </div>

            {/* Navigation Items */}
            <div className="p-2.5 space-y-1">
              <Link
                href={profileHref}
                onClick={() => setIsOpen(false)}
                role="menuitem"
                className="flex items-center justify-between px-3.5 py-3 rounded-xl hover:bg-white/5 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg border flex items-center justify-center ${badgeColorClass}`}>
                    {role === "ARTIST" ? <User className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">My Profile</p>
                    <p className="text-[10px] text-white/40">View &amp; edit profile details</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-white/25 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
              </Link>

              <Link
                href={settingsHref}
                onClick={() => setIsOpen(false)}
                role="menuitem"
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-white/5 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/60 group-hover:text-white">
                    <Settings className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-bold text-white/80 group-hover:text-white">Account Settings</p>
                </div>
                <ChevronRight className="w-4 h-4 text-white/25 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
              </Link>

              {supportHref && (
                <Link
                  href={supportHref}
                  onClick={() => setIsOpen(false)}
                  role="menuitem"
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-white/5 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/60 group-hover:text-white">
                      <LifeBuoy className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-bold text-white/80 group-hover:text-white">Help &amp; Support</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/25 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                </Link>
              )}
            </div>

            <div className="p-2.5 pt-1 border-t border-white/10">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsOpen(false);
                  signOut({ callbackUrl: "/login" });
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

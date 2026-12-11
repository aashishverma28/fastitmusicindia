"use client";

import { useState } from "react";
import {
  X,
  Link2,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  AlertCircle,
  Sparkles,
} from "lucide-react";

export interface SmartlinkReleaseTarget {
  id: string;
  title: string;
  albumTitle?: string | null;
  spotifyUrl?: string | null;
  smartlinkSlug?: string | null;
}

function suggestSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export default function CreateSmartlinkModal({
  release,
  onClose,
  onCreated,
}: {
  release: SmartlinkReleaseTarget;
  onClose: () => void;
  onCreated: (releaseId: string, smartlinkSlug: string) => void;
}) {
  const [customSlug, setCustomSlug] = useState(
    release.smartlinkSlug || suggestSlug(release.title)
  );
  const [savedSlug, setSavedSlug] = useState(release.smartlinkSlug || "");
  const [isSaving, setIsSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const shareUrl =
    savedSlug && typeof window !== "undefined"
      ? `${window.location.origin}/smartlink/${savedSlug}`
      : savedSlug
      ? `/smartlink/${savedSlug}`
      : "";

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/releases/${release.id}/smartlink`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customSlug }),
      });
      const data = await res.json();
      if (res.ok && data.smartlinkSlug) {
        setSavedSlug(data.smartlinkSlug);
        setCustomSlug(data.smartlinkSlug);
        onCreated(release.id, data.smartlinkSlug);
      } else {
        setError(data.error || "Failed to generate Smartlink.");
      }
    } catch {
      setError("Network error while creating Smartlink.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="bg-[var(--card-bg)] border-2 border-[var(--glass-border)] rounded-[2rem] p-8 max-w-lg w-full space-y-6 relative shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl bg-[var(--background)] text-[var(--foreground)]/40 hover:text-[var(--foreground)] border border-[var(--glass-border)] transition-all"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-green-400">
            <Sparkles className="w-3.5 h-3.5" /> Live on Spotify
          </div>
          <h2 className="text-2xl font-black text-[var(--foreground)] italic">
            Create <span className="gradient-text">Smartlink</span>
          </h2>
          <p className="text-xs text-[var(--foreground)]/50">
            Generate a single shareable fan page for <strong>{release.title}</strong> with your live Spotify track link.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
              Smartlink Custom Path
            </label>
            <div className="flex items-center bg-[var(--background)] border border-[var(--glass-border)] rounded-xl overflow-hidden focus-within:border-primary/50">
              <span className="px-3 text-xs font-mono text-[var(--foreground)]/40 border-r border-[var(--glass-border)]">
                /smartlink/
              </span>
              <input
                type="text"
                required
                value={customSlug}
                onChange={(e) => setCustomSlug(e.target.value)}
                placeholder="song-title"
                className="w-full bg-transparent py-3 px-3 text-xs text-[var(--foreground)] outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full btn-gradient py-3.5 rounded-xl text-black font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Link2 className="w-4 h-4" />
                {savedSlug ? "Update Smartlink Slug" : "Generate Smartlink"}
              </>
            )}
          </button>
        </form>

        {savedSlug && (
          <div className="p-4 rounded-2xl bg-green-500/10 border border-green-500/20 space-y-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-green-400">
              Your Smartlink is Ready
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1 flex-shrink-0 transition-all"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <a
              href={`/smartlink/${savedSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-black text-green-300 hover:underline"
            >
              Open Public Smartlink Page <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

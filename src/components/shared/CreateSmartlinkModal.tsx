"use client";

import { useState } from "react";
import {
  X,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  AlertCircle,
  Save,
} from "lucide-react";
import { RealIcon } from "@/components/shared/RealIcon";
import {
  EXTERNAL_SMARTLINK_CREATE_URL,
  isValidExternalSmartlinkUrl,
} from "@/lib/release-form";

export interface SmartlinkReleaseTarget {
  id: string;
  title: string;
  albumTitle?: string | null;
  spotifyUrl?: string | null;
  appleMusicUrl?: string | null;
  ytMusicUrl?: string | null;
  jioSaavnUrl?: string | null;
  smartlinkUrl?: string | null;
}

export default function CreateSmartlinkModal({
  release,
  onClose,
  onSaved,
}: {
  release: SmartlinkReleaseTarget;
  onClose: () => void;
  onSaved: (releaseId: string, smartlinkUrl: string) => void;
}) {
  const [smartlinkInput, setSmartlinkInput] = useState(release.smartlinkUrl || "");
  const [savedUrl, setSavedUrl] = useState(release.smartlinkUrl || "");
  const [isSaving, setIsSaving] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [error, setError] = useState("");

  const copyValue = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSaveExternalUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const trimmed = smartlinkInput.trim();
    if (!isValidExternalSmartlinkUrl(trimmed)) {
      setError("Please enter a valid https:// URL from smartlink.fastitmusic.in or fastit.link.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(`/api/releases/${release.id}/smartlink`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ smartlinkUrl: trimmed }),
      });
      const data = await res.json();
      if (res.ok && data.smartlinkUrl) {
        setSavedUrl(data.smartlinkUrl);
        setSmartlinkInput(data.smartlinkUrl);
        onSaved(release.id, data.smartlinkUrl);
      } else {
        setError(data.error || "Failed to save Smartlink URL.");
      }
    } catch {
      setError("Network error while saving Smartlink URL.");
    } finally {
      setIsSaving(false);
    }
  };

  const copyableLinks = [
    { key: "spotify", label: "Spotify Song URL", url: release.spotifyUrl },
    { key: "apple", label: "Apple Music URL", url: release.appleMusicUrl },
    { key: "ytmusic", label: "YouTube Music URL", url: release.ytMusicUrl },
    { key: "jiosaavn", label: "JioSaavn URL", url: release.jioSaavnUrl },
  ].filter((item): item is { key: string; label: string; url: string } => Boolean(item.url));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="bg-[var(--card-bg)] border-2 border-[var(--glass-border)] rounded-[2rem] p-8 max-w-lg w-full my-8 space-y-6 relative shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl bg-[var(--background)] text-[var(--foreground)]/40 hover:text-[var(--foreground)] border border-[var(--glass-border)] transition-all"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-green-400">
            <RealIcon name="sparkles" size={14} /> Live Spotify Link Available
          </div>
          <h2 className="text-2xl font-black text-[var(--foreground)] italic">
            Create <span className="gradient-text">Smartlink</span>
          </h2>
          <p className="text-xs text-[var(--foreground)]/50">
            Launch Fastit Smartlink for <strong>{release.title}</strong> using your live Spotify &amp; store URLs.
          </p>
        </div>

        {/* Step 1: Copy Spotify / DSP Links */}
        <div className="space-y-2.5 p-4 rounded-2xl bg-[var(--background)] border border-[var(--glass-border)]">
          <p className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
            1. Copy Live Platform Link(s)
          </p>
          <div className="space-y-2">
            {copyableLinks.map((item) => (
              <div key={item.key} className="space-y-1">
                <p className="text-[10px] font-bold text-green-400">{item.label}</p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={item.url}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-[11px] text-white font-mono outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => copyValue(item.key, item.url)}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1 flex-shrink-0 transition-all"
                  >
                    {copiedField === item.key ? (
                      <Check className="w-3.5 h-3.5 text-green-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedField === item.key ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Step 2: Launch smartlink.fastitmusic.in */}
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
            2. Create on Fastit Smartlink Service
          </p>
          <a
            href={EXTERNAL_SMARTLINK_CREATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              if (release.spotifyUrl) {
                navigator.clipboard?.writeText(release.spotifyUrl).catch(() => {});
              }
            }}
            className="w-full btn-gradient py-4 px-5 rounded-xl text-black font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:scale-[1.01] transition-all"
          >
            <RealIcon name="link" size={16} />
            Continue on smartlink.fastitmusic.in
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>

        {/* Step 3: Save created Smartlink URL back to catalog (optional) */}
        <form onSubmit={handleSaveExternalUrl} className="space-y-3 pt-4 border-t border-[var(--glass-border)]">
          <p className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
            3. Save Smartlink URL to Catalog (Optional)
          </p>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="url"
              required
              placeholder="https://smartlink.fastitmusic.in/..."
              value={smartlinkInput}
              onChange={(e) => setSmartlinkInput(e.target.value)}
              className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-2.5 px-3 text-xs text-[var(--foreground)] outline-none focus:border-primary/50"
            />
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-primary hover:text-black text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 flex-shrink-0 transition-all disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save
            </button>
          </div>

          {savedUrl && (
            <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-between gap-2 text-xs">
              <a
                href={savedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-green-300 font-bold truncate hover:underline flex items-center gap-1.5"
              >
                {savedUrl} <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
              </a>
              <button
                type="button"
                onClick={() => copyValue("saved", savedUrl)}
                className="px-2.5 py-1 rounded-lg bg-white/10 text-white text-[10px] font-black uppercase flex-shrink-0"
              >
                {copiedField === "saved" ? "Copied" : "Copy"}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EXTERNAL_SMARTLINK_CREATE_URL } from "@/lib/release-form";
import {
  DollarSign,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Globe,
  ExternalLink,
  TrendingUp,
} from "lucide-react";

interface TrackOption {
  id: string;
  trackNumber: number;
  title: string;
}

interface RevenueRecordItem {
  id: string;
  platform: string;
  period: string;
  streams: number;
  revenueAmount: number;
  currency: string;
  track: {
    id: string;
    trackNumber: number;
    title: string;
  } | null;
}

interface AdminLiveReleaseToolsProps {
  releaseId: string;
  releaseStatus: string;
  spotifyUrl: string | null;
  appleMusicUrl: string | null;
  ytMusicUrl: string | null;
  jioSaavnUrl: string | null;
  isrc: string | null;
  upc: string | null;
  smartlinkUrl: string | null;
  tracks: TrackOption[];
  initialRevenues: RevenueRecordItem[];
}

export default function AdminLiveReleaseTools({
  releaseId,
  releaseStatus,
  spotifyUrl: initialSpotify,
  appleMusicUrl: initialApple,
  ytMusicUrl: initialYtMusic,
  jioSaavnUrl: initialJioSaavn,
  isrc: initialIsrc,
  upc: initialUpc,
  smartlinkUrl: initialSmartlinkUrl,
  tracks,
  initialRevenues,
}: AdminLiveReleaseToolsProps) {
  const router = useRouter();
  const isLive = releaseStatus === "LIVE";

  // Live Links state
  const [spotifyUrl, setSpotifyUrl] = useState(initialSpotify || "");
  const [appleMusicUrl, setAppleMusicUrl] = useState(initialApple || "");
  const [ytMusicUrl, setYtMusicUrl] = useState(initialYtMusic || "");
  const [jioSaavnUrl, setJioSaavnUrl] = useState(initialJioSaavn || "");
  const [smartlinkUrl, setSmartlinkUrl] = useState(initialSmartlinkUrl || "");
  const [isrc, setIsrc] = useState(initialIsrc || "");
  const [upc, setUpc] = useState(initialUpc || "");
  const [savingLinks, setSavingLinks] = useState(false);
  const [linksFeedback, setLinksFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Earnings state
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [revenues, setRevenues] = useState<RevenueRecordItem[]>(initialRevenues);
  const [trackId, setTrackId] = useState(tracks[0]?.id || "");
  const [platform, setPlatform] = useState("Spotify");
  const [period, setPeriod] = useState(currentMonth);
  const [streams, setStreams] = useState("");
  const [revenueAmount, setRevenueAmount] = useState("");
  const [savingRevenue, setSavingRevenue] = useState(false);
  const [deletingRevenueId, setDeletingRevenueId] = useState<string | null>(null);
  const [revenueFeedback, setRevenueFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const totalStreams = revenues.reduce((sum, r) => sum + r.streams, 0);
  const totalEarnings = revenues.reduce((sum, r) => sum + r.revenueAmount, 0);

  if (!isLive) {
    return (
      <div className="glass p-8 rounded-[2.5rem] border border-white/5 space-y-2">
        <h3 className="text-lg font-bold text-white italic flex items-center gap-2">
          <Globe className="w-5 h-5 text-white/30" /> Live Store Links &amp; Song Earnings
        </h3>
        <p className="text-sm text-white/40 font-sans">
          Mark this release as <span className="text-green-400 font-bold">Live</span> to unlock Spotify song link setup (which enables Create Smartlink for the Artist/Label) and song earnings entry.
        </p>
      </div>
    );
  }

  const handleSaveLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLinks(true);
    setLinksFeedback(null);
    try {
      const res = await fetch(`/api/admin/releases/${releaseId}/live-links`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spotifyUrl,
          appleMusicUrl,
          ytMusicUrl,
          jioSaavnUrl,
          smartlinkUrl,
          isrc,
          upc,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setLinksFeedback({
          type: "ok",
          text: spotifyUrl.trim()
            ? "Spotify & DSP links saved. Create Smartlink is now unlocked for the Artist/Label."
            : "Store links saved.",
        });
        router.refresh();
      } else {
        setLinksFeedback({ type: "err", text: data.error || "Failed to save links." });
      }
    } catch {
      setLinksFeedback({ type: "err", text: "Error saving links." });
    } finally {
      setSavingLinks(false);
    }
  };

  const handleAddRevenue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRevenue(true);
    setRevenueFeedback(null);
    try {
      const res = await fetch(`/api/admin/releases/${releaseId}/revenue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackId: trackId || null,
          platform,
          period,
          streams: parseInt(streams || "0", 10),
          revenueAmount: parseFloat(revenueAmount || "0"),
          currency: "INR",
        }),
      });
      const data = await res.json();
      if (res.ok && data.revenue) {
        setRevenues((prev) => [data.revenue, ...prev]);
        setStreams("");
        setRevenueAmount("");
        setRevenueFeedback({ type: "ok", text: "Song earning recorded successfully." });
        router.refresh();
      } else {
        setRevenueFeedback({ type: "err", text: data.error || "Failed to add earning." });
      }
    } catch {
      setRevenueFeedback({ type: "err", text: "Error adding earning." });
    } finally {
      setSavingRevenue(false);
    }
  };

  const handleDeleteRevenue = async (revId: string) => {
    setDeletingRevenueId(revId);
    try {
      const res = await fetch(`/api/admin/releases/${releaseId}/revenue?revenueId=${encodeURIComponent(revId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setRevenues((prev) => prev.filter((r) => r.id !== revId));
        router.refresh();
      }
    } finally {
      setDeletingRevenueId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Spotify & Store Links */}
      <div className="glass rounded-[2.5rem] border border-white/5 overflow-hidden">
        <div className="p-6 border-b border-white/5 bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-white italic flex items-center gap-2">
              <Globe className="w-5 h-5 text-green-400" /> Live Spotify &amp; Store Links
            </h3>
            <p className="text-xs text-white/40 mt-1">
              Adding the Spotify Song URL unlocks Create Smartlink (via smartlink.fastitmusic.in) in the Artist &amp; Label portals.
            </p>
          </div>
          {smartlinkUrl ? (
            <a
              href={smartlinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-green-500/15 border border-green-500/30 text-green-400 text-xs font-black flex items-center gap-1.5 hover:bg-green-500 hover:text-black transition-all"
            >
              Open External Smartlink <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <a
              href={EXTERNAL_SMARTLINK_CREATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-white/60 text-xs font-bold flex items-center gap-1.5 hover:border-green-400/40 hover:text-white transition-all"
            >
              smartlink.fastitmusic.in <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <form onSubmit={handleSaveLinks} className="p-6 space-y-5">
          {linksFeedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                linksFeedback.type === "ok"
                  ? "bg-green-500/10 border-green-500/20 text-green-400"
                  : "bg-red-500/10 border-red-500/20 text-red-400"
              }`}
            >
              {linksFeedback.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              {linksFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-green-400">
                Spotify Song URL (Unlocks Smartlink)
              </label>
              <input
                type="url"
                placeholder="https://open.spotify.com/track/..."
                value={spotifyUrl}
                onChange={(e) => setSpotifyUrl(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-sm text-white placeholder:text-white/20 focus:border-green-400/50 outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Apple Music URL (Optional)
              </label>
              <input
                type="url"
                placeholder="https://music.apple.com/..."
                value={appleMusicUrl}
                onChange={(e) => setAppleMusicUrl(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-4 text-xs text-white placeholder:text-white/20 focus:border-secondary/50 outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                YouTube Music URL (Optional)
              </label>
              <input
                type="url"
                placeholder="https://music.youtube.com/..."
                value={ytMusicUrl}
                onChange={(e) => setYtMusicUrl(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-4 text-xs text-white placeholder:text-white/20 focus:border-secondary/50 outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                JioSaavn URL (Optional)
              </label>
              <input
                type="url"
                placeholder="https://www.jiosaavn.com/..."
                value={jioSaavnUrl}
                onChange={(e) => setJioSaavnUrl(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-4 text-xs text-white placeholder:text-white/20 focus:border-secondary/50 outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                External Smartlink URL (Optional)
              </label>
              <input
                type="url"
                placeholder="https://smartlink.fastitmusic.in/..."
                value={smartlinkUrl}
                onChange={(e) => setSmartlinkUrl(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-4 text-xs text-white placeholder:text-white/20 focus:border-green-400/50 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  ISRC (Optional)
                </label>
                <input
                  type="text"
                  placeholder="IN..."
                  value={isrc}
                  onChange={(e) => setIsrc(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white placeholder:text-white/20 outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  UPC (Optional)
                </label>
                <input
                  type="text"
                  placeholder="UPC"
                  value={upc}
                  onChange={(e) => setUpc(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white placeholder:text-white/20 outline-none"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingLinks}
            className="btn-gradient px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest flex items-center gap-2 disabled:opacity-50"
          >
            {savingLinks ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Live Store Links"}
          </button>
        </form>
      </div>

      {/* Song Earnings & Revenue Management */}
      <div className="glass rounded-[2.5rem] border border-white/5 overflow-hidden">
        <div className="p-6 border-b border-white/5 bg-white/[0.02] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-white italic flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-primary" /> Song Earnings &amp; Streams
            </h3>
            <p className="text-xs text-white/40 mt-1">
              Record platform earnings directly to update Artist &amp; Label royalty balances.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="px-4 py-2 rounded-xl bg-black/40 border border-white/10 text-right">
              <p className="text-[9px] font-black uppercase text-white/30">Total Streams</p>
              <p className="text-sm font-black text-white">{totalStreams.toLocaleString()}</p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-primary/10 border border-primary/20 text-right">
              <p className="text-[9px] font-black uppercase text-primary">Total Earnings</p>
              <p className="text-sm font-black text-white">₹{totalEarnings.toLocaleString()}</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {revenueFeedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                revenueFeedback.type === "ok"
                  ? "bg-green-500/10 border-green-500/20 text-green-400"
                  : "bg-red-500/10 border-red-500/20 text-red-400"
              }`}
            >
              {revenueFeedback.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              {revenueFeedback.text}
            </div>
          )}

          <form onSubmit={handleAddRevenue} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            {tracks.length > 0 && (
              <div className="space-y-1 sm:col-span-2 lg:col-span-1">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Track
                </label>
                <select
                  value={trackId}
                  onChange={(e) => setTrackId(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white outline-none"
                >
                  <option value="">Release Total</option>
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.trackNumber}. {t.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Platform
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white outline-none"
              >
                <option value="Spotify">Spotify</option>
                <option value="Apple Music">Apple Music</option>
                <option value="YouTube Music">YouTube Music</option>
                <option value="JioSaavn">JioSaavn</option>
                <option value="Amazon Music">Amazon Music</option>
                <option value="Gaana">Gaana</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Month (YYYY-MM)
              </label>
              <input
                type="month"
                required
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Streams
              </label>
              <input
                type="number"
                min={0}
                required
                placeholder="e.g. 5000"
                value={streams}
                onChange={(e) => setStreams(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Earning (₹ INR)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  placeholder="e.g. 450.50"
                  value={revenueAmount}
                  onChange={(e) => setRevenueAmount(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={savingRevenue}
                  className="px-4 py-2.5 rounded-xl bg-primary text-black font-black text-xs uppercase flex items-center gap-1 hover:opacity-90 transition-all disabled:opacity-50 flex-shrink-0"
                  title="Add Song Earning"
                >
                  {savingRevenue ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Add
                </button>
              </div>
            </div>
          </form>

          {revenues.length > 0 ? (
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 text-[10px] uppercase tracking-widest text-white/40">
                  <tr>
                    <th className="px-4 py-3">Period</th>
                    <th className="px-4 py-3">Platform</th>
                    <th className="px-4 py-3">Track</th>
                    <th className="px-4 py-3">Streams</th>
                    <th className="px-4 py-3">Earning</th>
                    <th className="px-4 py-3 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {revenues.map((rev) => (
                    <tr key={rev.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-white/70">{rev.period}</td>
                      <td className="px-4 py-3 font-bold text-white">{rev.platform}</td>
                      <td className="px-4 py-3 text-white/60">
                        {rev.track ? `${rev.track.trackNumber}. ${rev.track.title}` : "Release"}
                      </td>
                      <td className="px-4 py-3 font-mono text-white/80">
                        {rev.streams.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-bold text-green-400">
                        {rev.currency} {rev.revenueAmount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRevenue(rev.id)}
                          disabled={deletingRevenueId === rev.id}
                          className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all disabled:opacity-40"
                          title="Delete earning entry"
                        >
                          {deletingRevenueId === rev.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-black/20 border border-white/5 text-center text-xs text-white/40 flex flex-col items-center gap-2">
              <TrendingUp className="w-5 h-5 text-white/20" />
              No earnings logged yet for this live song.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

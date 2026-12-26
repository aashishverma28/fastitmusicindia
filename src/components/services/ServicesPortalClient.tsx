"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Send,
} from "lucide-react";
import { RealIcon } from "@/components/shared/RealIcon";
import {
  SERVICE_STATUS_META,
  SERVICE_TYPE_META,
  ServiceRequestStatusValue,
  ServiceRequestTypeValue,
} from "@/lib/service-requests";

interface ServiceArtist {
  id: string;
  stageName: string;
  fullName: string;
  instagramUrl?: string | null;
  spotifyUrl?: string | null;
  appleMusicUrl?: string | null;
}

interface ServiceRelease {
  id: string;
  title: string;
  albumTitle?: string | null;
  type: string;
  status: string;
  isrc?: string | null;
  artistId: string;
}

interface ServiceRequestItem {
  id: string;
  serviceType: ServiceRequestTypeValue;
  platforms: string;
  instagramHandle?: string | null;
  instagramUrl?: string | null;
  spotifyArtistUrl?: string | null;
  appleMusicArtistUrl?: string | null;
  createNewProfile: boolean;
  trackOrIsrc?: string | null;
  notes?: string | null;
  status: ServiceRequestStatusValue;
  adminNotes?: string | null;
  createdAt: string;
  artist: { id: string; stageName: string };
  label?: { id: string; labelName: string } | null;
  release?: { id: string; title: string; albumTitle?: string | null; type: string; isrc?: string | null } | null;
}

interface ServicesPortalClientProps {
  mode: "ARTIST" | "LABEL";
}

/**
 * Shared Services workspace for Artist and Label portals to link Artist profiles
 * to Instagram Reel Audio, Spotify, and Apple Music.
 */
export default function ServicesPortalClient({ mode }: ServicesPortalClientProps) {
  const isLabel = mode === "LABEL";
  const accentText = isLabel ? "text-secondary" : "text-primary";
  const accentFocus = isLabel ? "focus:border-secondary/50" : "focus:border-primary/50";
  const accentCheckbox = isLabel ? "accent-secondary" : "accent-primary";

  const [isLoading, setIsLoading] = useState(true);
  const [artists, setArtists] = useState<ServiceArtist[]>([]);
  const [releases, setReleases] = useState<ServiceRelease[]>([]);
  const [requests, setRequests] = useState<ServiceRequestItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Instagram Reel Audio form state
  const [igArtistId, setIgArtistId] = useState("");
  const [igHandle, setIgHandle] = useState("");
  const [igUrl, setIgUrl] = useState("");
  const [igReleaseId, setIgReleaseId] = useState("");
  const [igTrackOrIsrc, setIgTrackOrIsrc] = useState("");
  const [igNotes, setIgNotes] = useState("");
  const [isSubmittingIg, setIsSubmittingIg] = useState(false);
  const [igFeedback, setIgFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Spotify & Apple Music linking form state
  const [dspArtistId, setDspArtistId] = useState("");
  const [dspPlatforms, setDspPlatforms] = useState<Array<"Spotify" | "Apple Music">>([
    "Spotify",
    "Apple Music",
  ]);
  const [spotifyUrl, setSpotifyUrl] = useState("");
  const [appleMusicUrl, setAppleMusicUrl] = useState("");
  const [createNewDspProfile, setCreateNewDspProfile] = useState(false);
  const [dspReleaseId, setDspReleaseId] = useState("");
  const [dspNotes, setDspNotes] = useState("");
  const [isSubmittingDsp, setIsSubmittingDsp] = useState(false);
  const [dspFeedback, setDspFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const prefillArtistDefaults = useCallback(
    (artist: ServiceArtist | undefined, target: "ig" | "dsp" | "both") => {
      if (!artist) return;
      if (target === "ig" || target === "both") {
        setIgUrl(artist.instagramUrl || "");
      }
      if (target === "dsp" || target === "both") {
        setSpotifyUrl(artist.spotifyUrl || "");
        setAppleMusicUrl(artist.appleMusicUrl || "");
      }
    },
    []
  );

  const fetchServicesData = useCallback(async () => {
    try {
      const res = await fetch("/api/services", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) return;

      const fetchedArtists: ServiceArtist[] = Array.isArray(data.artists) ? data.artists : [];
      setArtists(fetchedArtists);
      setReleases(Array.isArray(data.releases) ? data.releases : []);
      setRequests(Array.isArray(data.requests) ? data.requests : []);

      if (fetchedArtists.length > 0) {
        setIgArtistId((prev) => {
          const chosenId = prev && fetchedArtists.some((a) => a.id === prev) ? prev : fetchedArtists[0].id;
          const artistObj = fetchedArtists.find((a) => a.id === chosenId);
          if (!prev && artistObj) setIgUrl(artistObj.instagramUrl || "");
          return chosenId;
        });
        setDspArtistId((prev) => {
          const chosenId = prev && fetchedArtists.some((a) => a.id === prev) ? prev : fetchedArtists[0].id;
          const artistObj = fetchedArtists.find((a) => a.id === chosenId);
          if (!prev && artistObj) {
            setSpotifyUrl(artistObj.spotifyUrl || "");
            setAppleMusicUrl(artistObj.appleMusicUrl || "");
          }
          return chosenId;
        });
      }
    } catch {
      console.error("Failed to fetch services data");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServicesData();
  }, [fetchServicesData]);

  const selectedIgArtist = useMemo(
    () => artists.find((a) => a.id === igArtistId) || artists[0],
    [artists, igArtistId]
  );

  const selectedDspArtist = useMemo(
    () => artists.find((a) => a.id === dspArtistId) || artists[0],
    [artists, dspArtistId]
  );

  const igArtistReleases = useMemo(
    () => releases.filter((r) => !igArtistId || r.artistId === igArtistId),
    [releases, igArtistId]
  );

  const dspArtistReleases = useMemo(
    () => releases.filter((r) => !dspArtistId || r.artistId === dspArtistId),
    [releases, dspArtistId]
  );

  const handleIgArtistChange = (nextId: string) => {
    setIgArtistId(nextId);
    setIgReleaseId("");
    const chosen = artists.find((a) => a.id === nextId);
    prefillArtistDefaults(chosen, "ig");
  };

  const handleDspArtistChange = (nextId: string) => {
    setDspArtistId(nextId);
    setDspReleaseId("");
    const chosen = artists.find((a) => a.id === nextId);
    prefillArtistDefaults(chosen, "dsp");
  };

  const toggleDspPlatform = (platform: "Spotify" | "Apple Music") => {
    setDspPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const handleInstagramSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIgFeedback(null);

    if (isLabel && !igArtistId) {
      setIgFeedback({ type: "error", text: "Please select a roster artist first." });
      return;
    }

    setIsSubmittingIg(true);
    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "INSTAGRAM_REEL_LINK",
          artistId: igArtistId,
          releaseId: igReleaseId || null,
          instagramHandle: igHandle,
          instagramUrl: igUrl,
          trackOrIsrc: igTrackOrIsrc,
          notes: igNotes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setIgFeedback({
          type: "success",
          text: "Instagram Reel Audio linking request submitted for distribution processing.",
        });
        setIgReleaseId("");
        setIgTrackOrIsrc("");
        setIgNotes("");
        fetchServicesData();
      } else {
        setIgFeedback({ type: "error", text: data.error || "Failed to submit Instagram request." });
      }
    } catch {
      setIgFeedback({ type: "error", text: "Unable to connect to server." });
    } finally {
      setIsSubmittingIg(false);
    }
  };

  const handleDspSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDspFeedback(null);

    if (isLabel && !dspArtistId) {
      setDspFeedback({ type: "error", text: "Please select a roster artist first." });
      return;
    }
    if (dspPlatforms.length === 0) {
      setDspFeedback({
        type: "error",
        text: "Select Spotify, Apple Music, or both platforms to link.",
      });
      return;
    }

    setIsSubmittingDsp(true);
    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "DSP_ARTIST_LINK",
          artistId: dspArtistId,
          releaseId: dspReleaseId || null,
          platforms: dspPlatforms,
          spotifyArtistUrl: spotifyUrl,
          appleMusicArtistUrl: appleMusicUrl,
          createNewProfile: createNewDspProfile,
          notes: dspNotes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setDspFeedback({
          type: "success",
          text: "Spotify / Apple Music profile linking request submitted successfully.",
        });
        setDspReleaseId("");
        setDspNotes("");
        fetchServicesData();
      } else {
        setDspFeedback({ type: "error", text: data.error || "Failed to submit DSP request." });
      }
    } catch {
      setDspFeedback({ type: "error", text: "Unable to connect to server." });
    } finally {
      setIsSubmittingDsp(false);
    }
  };

  const filteredRequests = useMemo(() => {
    if (statusFilter === "ALL") return requests;
    return requests.filter((req) => req.status === statusFilter);
  }, [requests, statusFilter]);

  if (isLoading) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center gap-4">
        <Loader2 className={`w-8 h-8 animate-spin ${accentText}`} />
        <p className="text-[10px] font-black uppercase tracking-widest text-white/30">
          Loading Artist Linking Services...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/60 mb-3">
            <RealIcon name="sparkles" size={14} />
            {isLabel ? "Label Distribution Services" : "Artist Distribution Services"}
          </div>
          <h1 className="text-4xl font-black font-display text-white tracking-tighter italic">
            Profile <span className="gradient-text">Services</span>
          </h1>
          <p className="text-white/40 text-sm font-sans mt-1">
            {isLabel
              ? "Link your roster artists cleanly to Instagram Reel audio, Spotify, and Apple Music artist profiles."
              : "Link your artist profile and releases to Instagram Reel audio, Spotify, and Apple Music."}
          </p>
        </div>

        <Link
          href={isLabel ? "/dashboard/label/profile" : "/dashboard/artist/profile"}
          className="px-5 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-bold text-white/80 hover:text-white transition-all inline-flex items-center gap-2 self-start"
        >
          <RealIcon name="link" size={16} />
          View Saved Profile Links
        </Link>
      </div>

      {/* No Roster Warning for Labels */}
      {isLabel && artists.length === 0 && (
        <div className="glass p-8 rounded-[2rem] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-secondary/10 border border-secondary/20 flex items-center justify-center text-secondary shrink-0">
              <RealIcon name="users" size={24} />
            </div>
            <div>
              <h2 className="text-base font-black text-white">No Roster Artists Yet</h2>
              <p className="text-xs text-white/50">
                Sign or add an artist to your label roster before submitting profile linking requests.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/label/roster"
            className="btn-gradient px-6 py-3 rounded-xl text-black text-xs font-black uppercase tracking-widest shrink-0"
          >
            Manage Roster
          </Link>
        </div>
      )}

      {/* Two Main Service Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Service 1: Instagram Reel Audio */}
        <div className="glass p-8 rounded-[2.5rem] border border-white/10 space-y-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400 shrink-0">
                <RealIcon name="instagram" size={24} />
              </div>
              <div>
                <h2 className="text-xl font-black text-white italic">
                  Link to Instagram Reel Audio
                </h2>
                <p className="text-xs text-white/45 mt-0.5">
                  Connect audio tracks on Instagram Reels directly to the artist&apos;s Instagram handle.
                </p>
              </div>
            </div>
          </div>

          {selectedIgArtist?.instagramUrl && (
            <div className="p-3.5 rounded-2xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-between gap-3 text-xs">
              <span className="text-pink-200 font-semibold truncate">
                Current linked IG: {selectedIgArtist.instagramUrl}
              </span>
              <a
                href={selectedIgArtist.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-pink-300 hover:text-white shrink-0 inline-flex items-center gap-1 font-bold"
              >
                Open <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {igFeedback && (
            <div
              className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-bold ${
                igFeedback.type === "success"
                  ? "bg-green-500/10 border-green-500/20 text-green-400"
                  : "bg-red-500/10 border-red-500/20 text-red-400"
              }`}
            >
              {igFeedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{igFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleInstagramSubmit} className="space-y-4 flex-1 flex flex-col">
            {isLabel && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Select Roster Artist *
                </label>
                <select
                  required
                  className={`w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-sm outline-none ${accentFocus}`}
                  value={igArtistId}
                  onChange={(e) => handleIgArtistChange(e.target.value)}
                >
                  {artists.map((artist) => (
                    <option key={artist.id} value={artist.id} className="bg-[#111] text-white">
                      {artist.stageName} ({artist.fullName})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Instagram Handle *
                </label>
                <input
                  type="text"
                  placeholder="@artist_official"
                  className={`w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-sm outline-none ${accentFocus}`}
                  value={igHandle}
                  onChange={(e) => setIgHandle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Instagram Profile URL
                </label>
                <input
                  type="url"
                  placeholder="https://instagram.com/..."
                  className={`w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-sm outline-none ${accentFocus}`}
                  value={igUrl}
                  onChange={(e) => setIgUrl(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Target Release (Optional)
                </label>
                <select
                  className={`w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-sm outline-none ${accentFocus}`}
                  value={igReleaseId}
                  onChange={(e) => setIgReleaseId(e.target.value)}
                >
                  <option value="" className="bg-[#111] text-white">
                    Entire Artist Catalog
                  </option>
                  {igArtistReleases.map((rel) => (
                    <option key={rel.id} value={rel.id} className="bg-[#111] text-white">
                      {rel.title} ({rel.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Reel Track Title or ISRC
                </label>
                <input
                  type="text"
                  placeholder="Optional ISRC or song name"
                  className={`w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-sm outline-none ${accentFocus}`}
                  value={igTrackOrIsrc}
                  onChange={(e) => setIgTrackOrIsrc(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Additional Notes (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Share timestamps or specific Instagram Reel audio details if needed..."
                className={`w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white text-sm outline-none resize-none ${accentFocus}`}
                value={igNotes}
                onChange={(e) => setIgNotes(e.target.value)}
              />
            </div>

            <div className="pt-2 mt-auto">
              <button
                type="submit"
                disabled={isSubmittingIg || (isLabel && artists.length === 0)}
                className="w-full btn-gradient py-3.5 rounded-xl text-black font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:scale-[1.01] transition-all disabled:opacity-50"
              >
                {isSubmittingIg ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Submit Instagram Reel Link Request
              </button>
            </div>
          </form>
        </div>

        {/* Service 2: Spotify & Apple Music */}
        <div className="glass p-8 rounded-[2.5rem] border border-white/10 space-y-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <RealIcon name="music" size={24} />
              </div>
              <div>
                <h2 className="text-xl font-black text-white italic">
                  Link to Spotify &amp; Apple Music
                </h2>
                <p className="text-xs text-white/45 mt-0.5">
                  Map releases to the right Spotify &amp; Apple Music artist pages or request a new page.
                </p>
              </div>
            </div>
          </div>

          {(selectedDspArtist?.spotifyUrl || selectedDspArtist?.appleMusicUrl) && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex flex-wrap items-center gap-3 text-xs">
              {selectedDspArtist.spotifyUrl && (
                <a
                  href={selectedDspArtist.spotifyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-300 hover:text-white inline-flex items-center gap-1 font-bold"
                >
                  Spotify Profile <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {selectedDspArtist.appleMusicUrl && (
                <a
                  href={selectedDspArtist.appleMusicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-rose-300 hover:text-white inline-flex items-center gap-1 font-bold"
                >
                  Apple Music Profile <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {dspFeedback && (
            <div
              className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-bold ${
                dspFeedback.type === "success"
                  ? "bg-green-500/10 border-green-500/20 text-green-400"
                  : "bg-red-500/10 border-red-500/20 text-red-400"
              }`}
            >
              {dspFeedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{dspFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleDspSubmit} className="space-y-4 flex-1 flex flex-col">
            {isLabel && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Select Roster Artist *
                </label>
                <select
                  required
                  className={`w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-sm outline-none ${accentFocus}`}
                  value={dspArtistId}
                  onChange={(e) => handleDspArtistChange(e.target.value)}
                >
                  {artists.map((artist) => (
                    <option key={artist.id} value={artist.id} className="bg-[#111] text-white">
                      {artist.stageName} ({artist.fullName})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Select Target DSP Platforms *
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(["Spotify", "Apple Music"] as const).map((platform) => {
                  const selected = dspPlatforms.includes(platform);
                  return (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => toggleDspPlatform(platform)}
                      className={`py-3 px-4 rounded-xl border text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                        selected
                          ? isLabel
                            ? "bg-secondary/15 border-secondary text-secondary"
                            : "bg-primary/15 border-primary text-primary"
                          : "bg-black/30 border-white/10 text-white/45 hover:border-white/25"
                      }`}
                    >
                      <RealIcon name={platform === "Spotify" ? "spotify" : "apple-music"} size={16} />
                      {platform}
                    </button>
                  );
                })}
              </div>
            </div>

            {dspPlatforms.includes("Spotify") && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Spotify Artist URL or URI {createNewDspProfile ? "(Optional)" : "*"}
                </label>
                <input
                  type="text"
                  placeholder="https://open.spotify.com/artist/... or spotify:artist:..."
                  className={`w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-sm outline-none ${accentFocus}`}
                  value={spotifyUrl}
                  onChange={(e) => setSpotifyUrl(e.target.value)}
                />
              </div>
            )}

            {dspPlatforms.includes("Apple Music") && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                  Apple Music Artist URL {createNewDspProfile ? "(Optional)" : "*"}
                </label>
                <input
                  type="url"
                  placeholder="https://music.apple.com/in/artist/..."
                  className={`w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-sm outline-none ${accentFocus}`}
                  value={appleMusicUrl}
                  onChange={(e) => setAppleMusicUrl(e.target.value)}
                />
              </div>
            )}

            <label className="flex items-center gap-2.5 text-xs text-white/70 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={createNewDspProfile}
                onChange={(e) => setCreateNewDspProfile(e.target.checked)}
                className={`w-4 h-4 rounded ${accentCheckbox}`}
              />
              <span>Create / map a brand-new artist profile if none exists yet</span>
            </label>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Target Release (Optional)
              </label>
              <select
                className={`w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-sm outline-none ${accentFocus}`}
                value={dspReleaseId}
                onChange={(e) => setDspReleaseId(e.target.value)}
              >
                <option value="" className="bg-[#111] text-white">
                  All Artist Releases
                </option>
                {dspArtistReleases.map((rel) => (
                  <option key={rel.id} value={rel.id} className="bg-[#111] text-white">
                    {rel.title} ({rel.type})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Mapping Notes (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Mention wrong-artist mixups or specific tracks needing profile separation..."
                className={`w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white text-sm outline-none resize-none ${accentFocus}`}
                value={dspNotes}
                onChange={(e) => setDspNotes(e.target.value)}
              />
            </div>

            <div className="pt-2 mt-auto">
              <button
                type="submit"
                disabled={isSubmittingDsp || (isLabel && artists.length === 0)}
                className="w-full btn-gradient py-3.5 rounded-xl text-black font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:scale-[1.01] transition-all disabled:opacity-50"
              >
                {isSubmittingDsp ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Submit Spotify / Apple Music Request
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Request History */}
      <div className="glass rounded-[2.5rem] border border-white/10 overflow-hidden">
        <div className="p-6 md:p-8 border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-white italic">Linking Request History</h2>
            <p className="text-xs text-white/40 mt-0.5">
              Track Instagram Reel Audio and Spotify / Apple Music artist mapping progress.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {["ALL", "PENDING", "IN_PROGRESS", "COMPLETED", "REJECTED"].map((statusKey) => (
              <button
                key={statusKey}
                type="button"
                onClick={() => setStatusFilter(statusKey)}
                className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${
                  statusFilter === statusKey
                    ? "bg-white text-black border-white"
                    : "bg-white/5 text-white/45 border-white/10 hover:text-white"
                }`}
              >
                {statusKey === "ALL"
                  ? `All (${requests.length})`
                  : SERVICE_STATUS_META[statusKey as ServiceRequestStatusValue].label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 md:p-8 space-y-4">
          {filteredRequests.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="mx-auto flex justify-center">
                <RealIcon name="link" size={40} className="opacity-65" />
              </div>
              <p className="text-sm font-bold text-white/50">No service linking requests found.</p>
              <p className="text-xs text-white/30">
                Submit an Instagram Reel Audio or Spotify / Apple Music linking request above.
              </p>
            </div>
          ) : (
            filteredRequests.map((item) => {
              const typeMeta = SERVICE_TYPE_META[item.serviceType];
              const statusMeta = SERVICE_STATUS_META[item.status];
              return (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl bg-black/30 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${typeMeta.badgeClass}`}
                      >
                        {typeMeta.shortLabel}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-xs font-bold text-white">{item.artist.stageName}</span>
                      <span className="text-[11px] text-white/40 font-mono">
                        • {item.platforms}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-white/65">
                      {item.instagramHandle && <span>Handle: {item.instagramHandle}</span>}
                      {item.instagramUrl && (
                        <a
                          href={item.instagramUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-pink-300 hover:underline inline-flex items-center gap-1"
                        >
                          Instagram Profile <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {item.spotifyArtistUrl && (
                        <a
                          href={item.spotifyArtistUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-300 hover:underline inline-flex items-center gap-1"
                        >
                          Spotify <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {item.appleMusicArtistUrl && (
                        <a
                          href={item.appleMusicArtistUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-rose-300 hover:underline inline-flex items-center gap-1"
                        >
                          Apple Music <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {item.createNewProfile && (
                        <span className="text-amber-300 font-semibold">New DSP Profile Requested</span>
                      )}
                    </div>

                    {(item.release || item.trackOrIsrc) && (
                      <p className="text-[11px] text-white/40">
                        Target:{" "}
                        {item.release
                          ? `${item.release.title} (${item.release.type})`
                          : "Artist Catalog"}
                        {item.trackOrIsrc ? ` • Ref: ${item.trackOrIsrc}` : ""}
                      </p>
                    )}

                    {item.adminNotes && (
                      <p className="text-xs text-blue-300 font-medium">
                        Distribution Team Note: {item.adminNotes}
                      </p>
                    )}
                  </div>

                  <div className="text-left md:text-right shrink-0">
                    <p className="text-[11px] font-mono text-white/35">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

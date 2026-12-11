"use client";

import { useState, useEffect } from "react";
import {
  Music,
  Search,
  Filter,
  Plus,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Play,
  Upload,
  X,
  Loader2,
  Check,
  Trash2,
  FileAudio,
  Lock,
  Link2,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import EmptyState from "@/components/shared/EmptyState";
import CreateSmartlinkModal, {
  SmartlinkReleaseTarget,
} from "@/components/shared/CreateSmartlinkModal";
import { uploadFile } from "@/lib/supabase";
import { getReleaseStatusMeta } from "@/lib/release-status";
import {
  createEmptyTrack,
  extractAudioDuration,
  formatDuration,
  formatFileSizeMb,
  MAX_ARTWORK_FILE_SIZE_BYTES,
  ReleaseTrackForm,
  validateWavFile,
} from "@/lib/release-form";

interface EditableReleaseState {
  id: string;
  title: string;
  type: string;
  albumTitle: string;
  genre: string;
  subGenre: string;
  language: string;
  releaseDate: string;
  copyrightHolder: string;
  copyrightYear: number;
  isExplicit: boolean;
  artworkUrl: string;
  tracks: ReleaseTrackForm[];
}

export default function ArtistReleasesPage() {
  const [releases, setReleases] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const searchParams = useSearchParams();
  const showSuccess = searchParams.get("success");

  // Edit release state
  const [editingRelease, setEditingRelease] = useState<EditableReleaseState | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [editError, setEditError] = useState("");
  const [smartlinkTarget, setSmartlinkTarget] = useState<SmartlinkReleaseTarget | null>(null);

  const handleEditClick = (rel: any) => {
    if (!rel.allowEdit) return;
    const initialTracks: ReleaseTrackForm[] =
      Array.isArray(rel.tracks) && rel.tracks.length > 0
        ? rel.tracks.map((t: any, idx: number) => ({
            id: t.id,
            trackNumber: t.trackNumber || idx + 1,
            title: t.title || rel.title || "",
            featuredArtists: t.featuredArtists || "",
            lyricist: t.lyricist || "",
            composer: t.composer || "",
            producer: t.producer || "",
            mixer: t.mixer || "",
            master: t.master || "",
            audioFileUrl: t.audioFileUrl || "",
            duration: typeof t.duration === "number" ? t.duration : 0,
            fileName: "",
          }))
        : [createEmptyTrack(1, rel.title || "")];

    setEditError("");
    setEditingRelease({
      id: rel.id,
      title: rel.title || "",
      type: rel.type || "Single",
      albumTitle: rel.albumTitle || "",
      genre: rel.genre || "",
      subGenre: rel.subGenre || "",
      language: rel.language || "",
      releaseDate: rel.releaseDate ? new Date(rel.releaseDate).toISOString().split("T")[0] : "",
      copyrightHolder: rel.copyrightHolder || "",
      copyrightYear: rel.copyrightYear || new Date().getFullYear(),
      isExplicit: rel.isExplicit || false,
      artworkUrl: rel.coverArtUrl || "",
      tracks: initialTracks,
    });
  };

  const handleArtworkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_ARTWORK_FILE_SIZE_BYTES) {
      setEditError("Cover art exceeds the 50MB maximum limit.");
      return;
    }
    setEditError("");
    setUploadingTarget("artwork");
    try {
      const url = await uploadFile(file, "releases", "artwork");
      setEditingRelease((prev) => (prev ? { ...prev, artworkUrl: url } : null));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload error";
      setEditError(`Artwork upload failed: ${message}`);
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleTrackWavUpload = async (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateWavFile(file);
    if (validationError) {
      setEditError(validationError);
      e.target.value = "";
      return;
    }

    setEditError("");
    setUploadingTarget(`track-${index}`);
    try {
      const [duration, url] = await Promise.all([
        extractAudioDuration(file),
        uploadFile(file, "releases", "audio"),
      ]);
      setEditingRelease((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          tracks: prev.tracks.map((track, i) =>
            i === index
              ? {
                  ...track,
                  audioFileUrl: url,
                  duration,
                  fileName: `${file.name} (${formatFileSizeMb(file.size)})`,
                }
              : track
          ),
        };
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload error";
      setEditError(`Audio upload failed: ${message}`);
    } finally {
      setUploadingTarget(null);
      e.target.value = "";
    }
  };

  const updateEditTrack = (index: number, field: keyof ReleaseTrackForm, value: string | number) => {
    setEditingRelease((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        tracks: prev.tracks.map((t, i) => (i === index ? { ...t, [field]: value } : t)),
      };
    });
  };

  const addEditTrack = () => {
    setEditingRelease((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        tracks: [...prev.tracks, createEmptyTrack(prev.tracks.length + 1)],
      };
    });
  };

  const removeEditTrack = (index: number) => {
    setEditingRelease((prev) => {
      if (!prev || prev.tracks.length <= 1) return prev;
      return {
        ...prev,
        tracks: prev.tracks
          .filter((_, i) => i !== index)
          .map((t, idx) => ({ ...t, trackNumber: idx + 1 })),
      };
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRelease) return;

    setEditError("");

    if (editingRelease.type === "Album" && !editingRelease.albumTitle.trim()) {
      setEditError("Album Title is required when release type is Album.");
      return;
    }

    const isMultiTrack = editingRelease.type === "Album" || editingRelease.type === "EP";
    for (let i = 0; i < editingRelease.tracks.length; i++) {
      const track = editingRelease.tracks[i];
      const prefix = isMultiTrack ? `Track ${i + 1}: ` : "";
      if (!track.featuredArtists.trim()) {
        setEditError(`${prefix}Artist Name(s) are required.`);
        return;
      }
      if (!track.lyricist.trim()) {
        setEditError(`${prefix}Writer / Lyricist credit is required.`);
        return;
      }
      if (!track.producer.trim()) {
        setEditError(`${prefix}Music Producer credit is required.`);
        return;
      }
      if (!track.audioFileUrl || !track.audioFileUrl.split("?")[0].toLowerCase().endsWith(".wav")) {
        setEditError(`${prefix}Please upload a valid .wav audio file (max 50MB).`);
        return;
      }
    }

    setIsUpdating(true);
    try {
      const payload = {
        ...editingRelease,
        albumTitle: editingRelease.type === "Album" ? editingRelease.albumTitle.trim() : null,
        tracks: editingRelease.tracks.map((track, idx) => ({
          id: track.id,
          trackNumber: idx + 1,
          title: isMultiTrack ? track.title.trim() || editingRelease.title.trim() : editingRelease.title.trim(),
          featuredArtists: track.featuredArtists.trim(),
          lyricist: track.lyricist.trim(),
          composer: track.composer.trim(),
          producer: track.producer.trim(),
          mixer: track.mixer.trim(),
          master: track.master.trim(),
          audioFileUrl: track.audioFileUrl,
          duration: track.duration,
        })),
      };

      const res = await fetch("/api/releases", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setEditingRelease(null);
        fetchReleases();
      } else {
        const errorData = await res.json();
        setEditError(errorData.error || "Failed to update release.");
      }
    } catch {
      setEditError("Error updating release. Please try again.");
    } finally {
      setIsUpdating(false);
    }
  };

  useEffect(() => {
    fetchReleases();
  }, []);

  const fetchReleases = async () => {
    try {
      const response = await fetch("/api/releases");
      const data = await response.json();
      if (response.ok) {
        setReleases(data.releases);
      }
    } catch {
      console.error("Failed to fetch releases");
    } finally {
      setIsLoading(false);
    }
  };

  const isMultiTrackEdit = editingRelease?.type === "Album" || editingRelease?.type === "EP";

  const ARTIST_FILTERS = [
    { key: "ALL", label: "All" },
    { key: "SUBMITTED", label: "Submitted" },
    { key: "UNDER_PROCESS", label: "Under Process" },
    { key: "VERIFIED", label: "Verified" },
    { key: "APPROVED", label: "Approved" },
    { key: "LIVE", label: "Live" },
    { key: "CHANGES_REQUESTED", label: "Update Requested" },
    { key: "REJECTED", label: "Rejected" },
  ];

  const filteredReleases = releases.filter((rel) => {
    if (statusFilter !== "ALL") {
      if (statusFilter === "UNDER_PROCESS") {
        if (rel.status !== "UNDER_PROCESS" && rel.status !== "UNDER_REVIEW") return false;
      } else if (rel.status !== statusFilter) {
        return false;
      }
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (rel.title || "").toLowerCase().includes(q) ||
      (rel.albumTitle || "").toLowerCase().includes(q) ||
      (rel.isrc || "").toLowerCase().includes(q) ||
      (rel.upc || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-10">
      {showSuccess && (
        <div className="bg-primary/10 border border-primary/20 p-4 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary" />
            <p className="text-sm font-bold text-white">
              Release submitted successfully! It is now under review.
            </p>
          </div>
          <button
            onClick={() => window.history.replaceState({}, "", window.location.pathname)}
            className="text-white/40 hover:text-white text-xs font-black uppercase tracking-widest"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black font-display text-white tracking-tighter italic">
            Music <span className="gradient-text">Catalog</span>
          </h1>
          <p className="text-white/40 text-sm font-sans tracking-tight">
            Manage your distributed discography and track live status across stores.
          </p>
        </div>
        <Link
          href="/dashboard/artist/releases/new"
          className="btn-gradient px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-3 shadow-xl shadow-primary/20 hover:scale-105 transition-all"
        >
          <Plus className="w-5 h-5" /> Create New Release
        </Link>
      </div>

      {!isLoading && releases.length === 0 ? (
        <EmptyState
          icon={Music}
          title="Silence in the Studio"
          description="Your catalog is currently silent. Start your distribution journey by submitting your first masterpiece."
          action={{ label: "Distribute your first track", href: "/dashboard/artist/releases/new" }}
        />
      ) : (
        <>
          {/* Filters & Search */}
          <div className="flex flex-col lg:flex-row gap-4 items-center justify-between glass p-2 rounded-[2rem] border border-white/5">
            <div className="flex items-center gap-2 px-6 py-2 w-full lg:w-auto lg:flex-grow">
              <Search className="w-4 h-4 text-white/20" />
              <input
                type="text"
                placeholder="Search by title, album, ISRC or UPC..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent border-none outline-none text-sm text-white w-full placeholder:text-white/10 font-sans"
              />
            </div>
            <div className="h-4 w-px bg-white/5 hidden lg:block"></div>
            <div className="flex items-center gap-1.5 p-2 flex-wrap">
              {ARTIST_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                    statusFilter === f.key
                      ? "bg-white/10 text-white"
                      : "text-white/40 hover:text-white hover:bg-white/5"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="glass rounded-[2.5rem] border border-white/5 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-white/5">
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20">
                      Release info
                    </th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20">
                      Status
                    </th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20">
                      Tracks
                    </th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20">
                      Release date
                    </th>
                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {isLoading
                    ? [...Array(3)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td colSpan={5} className="px-8 py-8 h-20 bg-white/[0.02]"></td>
                        </tr>
                      ))
                    : filteredReleases.map((rel) => {
                        const statusMeta = getReleaseStatusMeta(rel.status);
                        return (
                          <tr key={rel.id} className="group hover:bg-white/[0.02] transition-colors">
                            <td className="px-8 py-6">
                              <div className="flex items-center gap-4">
                                <div className="w-14 h-14 rounded-xl bg-white/5 overflow-hidden border border-white/5 relative flex-shrink-0">
                                  {rel.coverArtUrl ? (
                                    <img
                                      src={rel.coverArtUrl}
                                      alt={rel.title}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <Music className="w-6 h-6 text-white/10 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                                  )}
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Play className="w-5 h-5 text-white fill-white" />
                                  </div>
                                </div>
                                <div>
                                  <h4 className="font-bold text-white group-hover:text-primary transition-colors">
                                    {rel.title}
                                  </h4>
                                  <p className="text-[10px] font-black uppercase tracking-widest text-white/30">
                                    {rel.type}
                                    {rel.type === "Album" && rel.albumTitle ? ` • ${rel.albumTitle}` : ""} •{" "}
                                    {rel.genre}
                                    {rel.totalEarnings > 0 ? ` • ₹${rel.totalEarnings.toLocaleString()} Earned` : ""}
                                  </p>
                                  {rel.adminFeedback && (
                                    <p
                                      className={`text-[11px] mt-1 max-w-md truncate ${
                                        rel.allowEdit ? "text-orange-300 font-semibold" : "text-white/50"
                                      }`}
                                    >
                                      Admin note: {rel.adminFeedback}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-8 py-6">
                              <span
                                className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tighter border whitespace-nowrap ${statusMeta.badgeClass}`}
                              >
                                {statusMeta.label}
                              </span>
                            </td>
                          <td className="px-8 py-6">
                            <div className="flex items-center gap-2 text-white/60">
                              <span className="font-mono font-bold">
                                {Array.isArray(rel.tracks) ? rel.tracks.length : 1}
                              </span>
                              <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                                {Array.isArray(rel.tracks) && rel.tracks.length === 1 ? "Track" : "Tracks"}
                              </p>
                            </div>
                          </td>
                          <td className="px-8 py-6 text-sm font-bold text-white/40 font-mono">
                            {new Date(rel.releaseDate).toLocaleDateString()}
                          </td>
                          <td className="px-8 py-6">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              {rel.allowEdit ? (
                                <button
                                  type="button"
                                  onClick={() => handleEditClick(rel)}
                                  className="px-4 py-2 rounded-xl bg-orange-500/15 text-xs font-bold text-orange-300 border border-orange-500/30 hover:bg-orange-500 hover:text-black transition-all"
                                >
                                  Update Details
                                </button>
                              ) : (
                                <span
                                  title="Editing locked until Admin requests an update"
                                  className="px-3 py-2 rounded-xl bg-white/5 text-[11px] font-bold text-white/35 border border-white/5 inline-flex items-center gap-1.5"
                                >
                                  <Lock className="w-3.5 h-3.5" /> Locked
                                </span>
                              )}

                              {rel.status === "LIVE" && rel.spotifyUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSmartlinkTarget({
                                      id: rel.id,
                                      title: rel.title,
                                      albumTitle: rel.albumTitle,
                                      spotifyUrl: rel.spotifyUrl,
                                      smartlinkSlug: rel.smartlinkSlug,
                                    })
                                  }
                                  className="px-3.5 py-2 rounded-xl bg-green-500/15 text-green-300 border border-green-500/30 text-xs font-bold hover:bg-green-500 hover:text-black transition-all inline-flex items-center gap-1.5"
                                >
                                  <Link2 className="w-3.5 h-3.5" />
                                  {rel.smartlinkSlug ? "View Smartlink" : "Create Smartlink"}
                                </button>
                              )}

                              <Link
                                href={rel.smartlinkSlug ? `/smartlink/${rel.smartlinkSlug}` : `/releases/${rel.slug || rel.id}`}
                                target="_blank"
                                className="p-2.5 rounded-xl bg-white/5 text-white/40 border border-white/5 hover:text-white hover:bg-white/10 transition-all"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between px-8 py-4 glass rounded-3xl border border-white/5">
            <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
              Showing {releases.length} recordings
            </p>
            <div className="flex gap-2">
              {[1].map((p) => (
                <button key={p} className="w-8 h-8 rounded-lg bg-primary text-black font-black text-xs">
                  {p}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Edit Release Modal */}
      {editingRelease && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-[var(--card-bg)] border-2 border-[var(--glass-border)] rounded-[2.5rem] p-8 max-w-3xl w-full my-8 space-y-6 relative max-h-[90vh] overflow-y-auto shadow-2xl">
            <button
              type="button"
              onClick={() => setEditingRelease(null)}
              className="absolute top-6 right-6 p-2 rounded-xl bg-[var(--background)] text-[var(--foreground)]/40 hover:text-[var(--foreground)] transition-all border border-[var(--glass-border)]"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h2 className="text-2xl font-black text-[var(--foreground)] italic">Edit Release</h2>
              <p className="text-[var(--foreground)]/40 text-xs font-sans">
                Modify release metadata, artist credits, cover art, and .wav audio masters.
              </p>
            </div>

            {editError && (
              <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center gap-3 text-red-400 text-xs font-bold">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {editError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
                    Release Title
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.title}
                    onChange={(e) => setEditingRelease({ ...editingRelease, title: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
                    Type
                  </label>
                  <select
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 appearance-none"
                    value={editingRelease.type}
                    onChange={(e) =>
                      setEditingRelease({
                        ...editingRelease,
                        type: e.target.value,
                        albumTitle: e.target.value === "Album" ? editingRelease.albumTitle : "",
                      })
                    }
                  >
                    <option value="Single" style={{ background: "var(--card-bg)", color: "var(--foreground)" }}>
                      Single
                    </option>
                    <option value="EP" style={{ background: "var(--card-bg)", color: "var(--foreground)" }}>
                      EP
                    </option>
                    <option value="Album" style={{ background: "var(--card-bg)", color: "var(--foreground)" }}>
                      Album
                    </option>
                  </select>
                </div>
              </div>

              {editingRelease.type === "Album" && (
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-primary">
                    Album Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter Album Title"
                    className="w-full bg-[var(--background)] border border-primary/40 rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary focus:ring-0"
                    value={editingRelease.albumTitle}
                    onChange={(e) => setEditingRelease({ ...editingRelease, albumTitle: e.target.value })}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
                    Genre
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.genre}
                    onChange={(e) => setEditingRelease({ ...editingRelease, genre: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
                    Sub-Genre
                  </label>
                  <input
                    type="text"
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.subGenre}
                    onChange={(e) => setEditingRelease({ ...editingRelease, subGenre: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
                    Language
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.language}
                    onChange={(e) => setEditingRelease({ ...editingRelease, language: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
                    Release Date
                  </label>
                  <input
                    type="date"
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.releaseDate}
                    onChange={(e) => setEditingRelease({ ...editingRelease, releaseDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
                    Copyright Holder
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.copyrightHolder}
                    onChange={(e) =>
                      setEditingRelease({ ...editingRelease, copyrightHolder: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
                    Copyright Year
                  </label>
                  <input
                    type="number"
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.copyrightYear}
                    onChange={(e) =>
                      setEditingRelease({
                        ...editingRelease,
                        copyrightYear: parseInt(e.target.value, 10) || new Date().getFullYear(),
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="edit-explicit"
                  className="rounded bg-[var(--background)] border-[var(--glass-border)] text-primary focus:ring-0 w-4 h-4 cursor-pointer"
                  checked={editingRelease.isExplicit}
                  onChange={(e) =>
                    setEditingRelease({ ...editingRelease, isExplicit: e.target.checked })
                  }
                />
                <label
                  htmlFor="edit-explicit"
                  className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 cursor-pointer"
                >
                  Explicit Content
                </label>
              </div>

              {/* Cover Art */}
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">
                  Cover Art Artwork (Optional)
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="relative group aspect-square bg-[var(--background)] border border-[var(--glass-border)] rounded-2xl overflow-hidden flex flex-col items-center justify-center p-4">
                    {editingRelease.artworkUrl ? (
                      <>
                        <img
                          src={editingRelease.artworkUrl}
                          className="absolute inset-0 w-full h-full object-cover opacity-50"
                          alt="Preview"
                        />
                        <div className="relative z-10 text-center">
                          <Check className="w-6 h-6 text-green-500 mx-auto mb-1" />
                          <p className="text-[9px] font-bold text-[var(--foreground)] uppercase tracking-widest">
                            Uploaded
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-[var(--foreground)]/20 mb-1" />
                        <p className="text-[9px] font-bold text-[var(--foreground)]/40 uppercase tracking-widest">
                          Upload Image
                        </p>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="absolute inset-0 opacity-0 cursor-pointer z-20"
                      onChange={handleArtworkUpload}
                      disabled={!!uploadingTarget}
                    />
                    {uploadingTarget === "artwork" && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-30">
                        <Loader2 className="w-5 h-5 text-primary animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col justify-center space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/40">
                      Or Image Link
                    </label>
                    <input
                      type="url"
                      placeholder="https://..."
                      className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                      value={editingRelease.artworkUrl}
                      onChange={(e) =>
                        setEditingRelease({ ...editingRelease, artworkUrl: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Tracks, Credits & .wav Upload */}
              <div className="space-y-4 pt-2 border-t border-[var(--glass-border)]">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black uppercase tracking-widest text-primary">
                    Tracks, Artist Credits & .wav Audio (Max 50MB)
                  </label>
                  {isMultiTrackEdit && (
                    <button
                      type="button"
                      onClick={addEditTrack}
                      className="px-3 py-1.5 rounded-lg bg-primary/15 text-primary text-[10px] font-black uppercase tracking-widest hover:bg-primary hover:text-black transition-all flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Track
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  {editingRelease.tracks.map((track, idx) => (
                    <div
                      key={`edit-track-${track.id || idx}`}
                      className="p-4 rounded-2xl bg-[var(--background)] border border-[var(--glass-border)] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-[var(--foreground)]">
                          {isMultiTrackEdit ? `Track ${idx + 1}` : editingRelease.title || "Main Track"}
                        </span>
                        {isMultiTrackEdit && editingRelease.tracks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeEditTrack(idx)}
                            className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {isMultiTrackEdit && (
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/50">
                            Track Title *
                          </label>
                          <input
                            type="text"
                            required
                            className="w-full bg-[var(--card-bg)] border border-[var(--glass-border)] rounded-xl py-2 px-3 text-[var(--foreground)] text-xs outline-none focus:border-primary/40"
                            value={track.title}
                            onChange={(e) => updateEditTrack(idx, "title", e.target.value)}
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-[var(--foreground)]/50">
                          Artist Name(s) *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Primary / Featured Artists"
                          className="w-full bg-[var(--card-bg)] border border-[var(--glass-border)] rounded-xl py-2 px-3 text-[var(--foreground)] text-xs outline-none focus:border-primary/40"
                          value={track.featuredArtists}
                          onChange={(e) => updateEditTrack(idx, "featuredArtists", e.target.value)}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/50">
                            Writer / Lyricist *
                          </label>
                          <input
                            type="text"
                            required
                            className="w-full bg-[var(--card-bg)] border border-[var(--glass-border)] rounded-xl py-2 px-3 text-[var(--foreground)] text-xs outline-none focus:border-primary/40"
                            value={track.lyricist}
                            onChange={(e) => updateEditTrack(idx, "lyricist", e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/50">
                            Music Producer *
                          </label>
                          <input
                            type="text"
                            required
                            className="w-full bg-[var(--card-bg)] border border-[var(--glass-border)] rounded-xl py-2 px-3 text-[var(--foreground)] text-xs outline-none focus:border-primary/40"
                            value={track.producer}
                            onChange={(e) => updateEditTrack(idx, "producer", e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/50">
                            Composer (Optional)
                          </label>
                          <input
                            type="text"
                            className="w-full bg-[var(--card-bg)] border border-[var(--glass-border)] rounded-xl py-2 px-3 text-[var(--foreground)] text-xs outline-none focus:border-primary/40"
                            value={track.composer}
                            onChange={(e) => updateEditTrack(idx, "composer", e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/50">
                            Mixing Engineer (Optional)
                          </label>
                          <input
                            type="text"
                            className="w-full bg-[var(--card-bg)] border border-[var(--glass-border)] rounded-xl py-2 px-3 text-[var(--foreground)] text-xs outline-none focus:border-primary/40"
                            value={track.mixer}
                            onChange={(e) => updateEditTrack(idx, "mixer", e.target.value)}
                          />
                        </div>
                        <div className="sm:col-span-2 space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/50">
                            Mastering Engineer (Optional)
                          </label>
                          <input
                            type="text"
                            className="w-full bg-[var(--card-bg)] border border-[var(--glass-border)] rounded-xl py-2 px-3 text-[var(--foreground)] text-xs outline-none focus:border-primary/40"
                            value={track.master}
                            onChange={(e) => updateEditTrack(idx, "master", e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase tracking-widest text-primary">
                            Master Audio (.wav, Max 50MB) *
                          </span>
                          {track.duration > 0 && (
                            <span className="text-[10px] font-mono text-[var(--foreground)]/50">
                              {formatDuration(track.duration)}
                            </span>
                          )}
                        </div>
                        <input
                          type="file"
                          id={`edit-wav-${idx}`}
                          className="hidden"
                          accept=".wav,audio/wav,audio/x-wav"
                          onChange={(e) => handleTrackWavUpload(e, idx)}
                          disabled={!!uploadingTarget}
                        />
                        <label
                          htmlFor={`edit-wav-${idx}`}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-dashed border-[var(--glass-border)] hover:border-primary/50 cursor-pointer transition-all"
                        >
                          <div className="flex items-center gap-2 text-xs text-[var(--foreground)]/80">
                            {uploadingTarget === `track-${idx}` ? (
                              <Loader2 className="w-4 h-4 text-primary animate-spin" />
                            ) : (
                              <FileAudio className="w-4 h-4 text-primary" />
                            )}
                            <span>
                              {uploadingTarget === `track-${idx}`
                                ? "Uploading .wav..."
                                : track.fileName ||
                                  (track.audioFileUrl ? "WAV Audio Ready (Replace)" : "Upload .wav File")}
                            </span>
                          </div>
                          <span className="text-[10px] font-black uppercase text-primary">Browse</span>
                        </label>
                        {track.audioFileUrl &&
                          track.audioFileUrl.split("?")[0].toLowerCase().endsWith(".wav") && (
                            <audio controls src={track.audioFileUrl} className="w-full h-9" />
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex gap-4">
                <button
                  type="button"
                  onClick={() => setEditingRelease(null)}
                  className="w-1/2 py-4 rounded-xl border border-[var(--glass-border)] text-[var(--foreground)] hover:bg-[var(--foreground)]/5 text-xs font-black uppercase tracking-widest transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating || !!uploadingTarget}
                  className="w-1/2 btn-gradient py-4 rounded-xl text-black text-xs font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {smartlinkTarget && (
        <CreateSmartlinkModal
          release={smartlinkTarget}
          onClose={() => setSmartlinkTarget(null)}
          onCreated={(releaseId, smartlinkSlug) => {
            setReleases((prev) =>
              prev.map((r) => (r.id === releaseId ? { ...r, smartlinkSlug } : r))
            );
            setSmartlinkTarget((prev) => (prev ? { ...prev, smartlinkSlug } : null));
          }}
        />
      )}
    </div>
  );
}

"use client";

import { useState, useEffect, SetStateAction } from "react";
import { 
  Music, 
  Search, 
  Filter, 
  Plus, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle,
  Play,
  Users,
  LayoutGrid,
  List,
  Upload,
  X,
  Loader2,
  Check,
  Edit,
  Lock,
  Link2
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import EmptyState from "@/components/shared/EmptyState";
import CreateSmartlinkModal, {
  SmartlinkReleaseTarget,
} from "@/components/shared/CreateSmartlinkModal";
import TrackCreditsAudioSection from "@/components/releases/TrackCreditsAudioSection";
import { uploadFile } from "@/lib/supabase";
import { getReleaseStatusMeta } from "@/lib/release-status";
import {
  createEditableReleaseState,
  EditableReleaseFormState,
  MAX_ARTWORK_FILE_SIZE_BYTES,
  ReleaseTrackForm,
  validateTrackFormList,
} from "@/lib/release-form";

export default function LabelCatalogPage() {
  const [releases, setReleases] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const searchParams = useSearchParams();
  const showSuccess = searchParams.get("success");

  // Edit release state
  const [editingRelease, setEditingRelease] = useState<EditableReleaseFormState | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [editError, setEditError] = useState("");
  const [smartlinkTarget, setSmartlinkTarget] = useState<SmartlinkReleaseTarget | null>(null);

  const isMultiTrackEdit = editingRelease?.type === "Album" || editingRelease?.type === "EP";

  const handleEditClick = (rel: any) => {
    if (!rel.allowEdit) return;
    setEditError("");
    setEditingRelease(createEditableReleaseState(rel));
  };

  const setEditTracks = (updater: SetStateAction<ReleaseTrackForm[]>) => {
    setEditingRelease((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        tracks: typeof updater === "function" ? updater(prev.tracks) : updater,
      };
    });
  };

  const handleEditUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRelease) return;

    setEditError("");

    if (editingRelease.type === "Album" && !editingRelease.albumTitle.trim()) {
      setEditError("Album Title is required when release type is Album.");
      return;
    }

    if (!editingRelease.copyrightHolder.trim()) {
      setEditError("© Line Name (copyright holder) is required.");
      return;
    }

    if (!editingRelease.pLine.trim()) {
      setEditError("℗ Line Name (phonographic owner) is required.");
      return;
    }

    const isMultiTrack = editingRelease.type === "Album" || editingRelease.type === "EP";
    const trackValidationError = validateTrackFormList(
      editingRelease.tracks,
      isMultiTrack,
      editingRelease.title
    );
    if (trackValidationError) {
      setEditError(trackValidationError);
      return;
    }

    setIsUpdating(true);
    try {
      const payload = {
        ...editingRelease,
        albumTitle: editingRelease.type === "Album" ? editingRelease.albumTitle.trim() : null,
        copyrightHolder: editingRelease.copyrightHolder.trim(),
        pLine: editingRelease.pLine.trim(),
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
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setEditingRelease(null);
        fetchReleases(); // refresh table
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
    } catch (err) {
      console.error("Failed to fetch releases");
    } finally {
      setIsLoading(false);
    }
  };

  const LABEL_FILTERS = [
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
      (rel.artist?.stageName || "").toLowerCase().includes(q) ||
      (rel.isrc || "").toLowerCase().includes(q) ||
      (rel.upc || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-10 pb-20">
      {showSuccess && (
        <div className="bg-primary/10 border border-primary/20 p-4 rounded-2xl flex items-center justify-between">
           <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-primary" />
              <p className="text-sm font-bold text-white">Batch distribution initiated. All tracks are now under review.</p>
           </div>
           <button onClick={() => window.history.replaceState({}, '', window.location.pathname)} className="text-white/40 hover:text-white text-xs font-black uppercase tracking-widest">Dismiss</button>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black font-display text-white tracking-tighter italic">Label <span className="gradient-text">Catalog</span></h1>
          <p className="text-white/40 text-sm font-sans tracking-tight">Managing {releases.length} records across your signed roster.</p>
        </div>
        <div className="flex items-center gap-4">
           <div className="hidden lg:flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
              <button 
                onClick={() => setViewMode("table")}
                className={`p-2 rounded-lg transition-all ${viewMode === "table" ? "bg-white/10 text-white" : "text-white/20 hover:text-white"}`}
              >
                 <List className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg transition-all ${viewMode === "grid" ? "bg-white/10 text-white" : "text-white/20 hover:text-white"}`}
              >
                 <LayoutGrid className="w-4 h-4" />
              </button>
           </div>
           <Link href="/dashboard/label/catalog/new" className="btn-gradient px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-3 shadow-xl shadow-primary/20 hover:scale-105 transition-all">
             <Plus className="w-5 h-5" /> Submit New Music
           </Link>
        </div>
      </div>

      {!isLoading && releases.length === 0 ? (
        <EmptyState 
           iconName="music"
           title="Empty Catalog"
           description="Your label's discography is currently empty. Start distributing music for your artists."
           action={{ label: "Start your first batch", href: "/dashboard/label/catalog/new" }}
        />
      ) : (
        <>
          {/* Filters & Search */}
          <div className="flex flex-col lg:flex-row gap-4 items-center justify-between glass p-2 rounded-[2rem] border border-white/5">
             <div className="flex items-center gap-2 px-6 py-2 w-full lg:w-auto lg:flex-grow">
                <Search className="w-4 h-4 text-white/20" />
                <input
                  type="text"
                  placeholder="Search by release, artist, or ISRC..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-transparent border-none outline-none text-sm text-white w-full placeholder:text-white/10 font-sans"
                />
             </div>
             <div className="h-4 w-px bg-white/5 hidden lg:block"></div>
             <div className="flex items-center gap-1.5 p-2 flex-wrap">
                {LABEL_FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${statusFilter === f.key ? "bg-white/10 text-white" : "text-white/40 hover:text-white hover:bg-white/5"}`}
                  >
                    {f.label}
                  </button>
                ))}
             </div>
          </div>

          {viewMode === "table" ? (
            <div className="glass rounded-[2.5rem] border border-white/5 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[650px]">
                  <thead>
                    <tr className="bg-white/5">
                      <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20">Recording</th>
                      <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20">Artist</th>
                      <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20">Status</th>
                      <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20">Release date</th>
                      <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-white/20 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {isLoading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                           <td colSpan={5} className="px-8 py-8 h-20 bg-white/[0.02]"></td>
                        </tr>
                      ))
                    ) : filteredReleases.map((rel) => {
                      const statusMeta = getReleaseStatusMeta(rel.status);
                      return (
                      <tr key={rel.id} className="group hover:bg-white/[0.02] transition-colors">
                        <td className="px-8 py-6">
                          <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-xl bg-white/5 overflow-hidden border border-white/5 relative flex-shrink-0">
                               {rel.coverArtUrl ? (
                                 <img src={rel.coverArtUrl} alt={rel.title} className="w-full h-full object-cover" />
                               ) : (
                                 <Music className="w-6 h-6 text-white/10 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                               )}
                               <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <Play className="w-5 h-5 text-white fill-white" />
                               </div>
                            </div>
                            <div>
                              <h4 className="font-bold text-white group-hover:text-primary transition-colors">{rel.title}</h4>
                              <p className="text-[10px] font-black uppercase tracking-widest text-white/30">
                                {rel.type}{rel.type === "Album" && rel.albumTitle ? ` • ${rel.albumTitle}` : ""} • {rel.genre}
                                {rel.totalEarnings > 0 ? ` • ₹${rel.totalEarnings.toLocaleString()} Earned` : ""}
                              </p>
                              {rel.adminFeedback && (
                                <p className={`text-[11px] mt-1 max-w-md truncate ${rel.allowEdit ? "text-orange-300 font-semibold" : "text-white/50"}`}>
                                  Admin note: {rel.adminFeedback}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-8 py-6">
                           <div className="flex items-center gap-2">
                              <Users className="w-3 h-3 text-secondary" />
                              <span className="font-bold text-white/80">{rel.artist?.stageName || "N/A"}</span>
                           </div>
                        </td>
                        <td className="px-8 py-6">
                           <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tighter border whitespace-nowrap ${statusMeta.badgeClass}`}>
                              {statusMeta.label}
                           </span>
                        </td>
                        <td className="px-8 py-6 text-sm font-bold text-white/40 font-mono">
                          {new Date(rel.releaseDate).toLocaleDateString()}
                        </td>
                        <td className="px-8 py-6 text-right">
                           <div className="flex items-center justify-end gap-2.5 flex-wrap">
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
                                      appleMusicUrl: rel.appleMusicUrl,
                                      ytMusicUrl: rel.ytMusicUrl,
                                      jioSaavnUrl: rel.jioSaavnUrl,
                                      smartlinkUrl: rel.smartlinkUrl,
                                    })
                                  }
                                  className="px-3.5 py-2 rounded-xl bg-green-500/15 text-green-300 border border-green-500/30 text-xs font-bold hover:bg-green-500 hover:text-black transition-all inline-flex items-center gap-1.5"
                                >
                                  <Link2 className="w-3.5 h-3.5" />
                                  {rel.smartlinkUrl ? "Smartlink Ready" : "Create Smartlink"}
                                </button>
                              )}
                              <Link 
                                href={rel.smartlinkUrl || rel.spotifyUrl || `/releases/${rel.slug || rel.id}`}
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
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
               {filteredReleases.map((rel) => {
                 const statusMeta = getReleaseStatusMeta(rel.status);
                 return (
                 <div key={rel.id} className="glass rounded-3xl border border-white/5 overflow-hidden group hover:border-primary/20 transition-all">
                    <div className="aspect-square relative overflow-hidden">
                       {rel.coverArtUrl ? (
                         <img src={rel.coverArtUrl} alt={rel.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                       ) : (
                         <div className="w-full h-full bg-white/5 flex items-center justify-center">
                            <Music className="w-12 h-12 text-white/10" />
                         </div>
                       )}
                       <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-3">
                          {rel.allowEdit && (
                            <button
                              type="button"
                              onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleEditClick(rel); }}
                              className="w-10 h-10 rounded-full bg-orange-400 flex items-center justify-center text-black hover:scale-110 transition-transform"
                              title="Update Details"
                            >
                               <Edit className="w-4 h-4 text-black" />
                            </button>
                          )}
                          {rel.status === "LIVE" && rel.spotifyUrl && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSmartlinkTarget({
                                  id: rel.id,
                                  title: rel.title,
                                  albumTitle: rel.albumTitle,
                                  spotifyUrl: rel.spotifyUrl,
                                  appleMusicUrl: rel.appleMusicUrl,
                                  ytMusicUrl: rel.ytMusicUrl,
                                  jioSaavnUrl: rel.jioSaavnUrl,
                                  smartlinkUrl: rel.smartlinkUrl,
                                });
                              }}
                              className="w-10 h-10 rounded-full bg-green-400 flex items-center justify-center text-black hover:scale-110 transition-transform"
                              title={rel.smartlinkUrl ? "Smartlink Ready" : "Create Smartlink"}
                            >
                               <Link2 className="w-4 h-4 text-black" />
                            </button>
                          )}
                          <Link 
                            href={rel.smartlinkUrl || rel.spotifyUrl || `/releases/${rel.slug || rel.id}`}
                            target="_blank"
                            className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-black hover:scale-110 transition-transform"
                          >
                             <Play className="w-4 h-4 fill-black ml-0.5" />
                          </Link>
                       </div>
                       <div className="absolute top-4 right-4">
                          <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest border backdrop-blur-md ${statusMeta.badgeClass}`}>
                            {statusMeta.label}
                          </span>
                       </div>
                    </div>
                    <div className="p-5 space-y-2">
                       <h4 className="font-bold text-white truncate">{rel.title}</h4>
                       <div className="flex items-center justify-between">
                          <p className="text-[10px] font-bold text-white/40 truncate">{rel.artist?.stageName}</p>
                          <p className="text-[9px] font-black text-secondary uppercase">{rel.type}</p>
                       </div>
                    </div>
                 </div>
                 );
               })}
            </div>
          )}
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
              <p className="text-[var(--foreground)]/40 text-xs font-sans">Modify release metadata, artist credits, © / ℗ rights lines, cover art, and .wav audio masters.</p>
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
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">Release Title</label>
                  <input 
                    type="text" 
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.title}
                    onChange={(e) => setEditingRelease({...editingRelease, title: e.target.value})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">Type</label>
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
                    <option value="Single" style={{ background: "var(--card-bg)", color: "var(--foreground)" }}>Single</option>
                    <option value="EP" style={{ background: "var(--card-bg)", color: "var(--foreground)" }}>EP</option>
                    <option value="Album" style={{ background: "var(--card-bg)", color: "var(--foreground)" }}>Album</option>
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
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">Genre</label>
                  <input 
                    type="text" 
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.genre}
                    onChange={(e) => setEditingRelease({...editingRelease, genre: e.target.value})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">Sub-Genre</label>
                  <input 
                    type="text" 
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.subGenre}
                    onChange={(e) => setEditingRelease({...editingRelease, subGenre: e.target.value})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">Language</label>
                  <input 
                    type="text" 
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.language}
                    onChange={(e) => setEditingRelease({...editingRelease, language: e.target.value})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">Release Date</label>
                  <input 
                    type="date" 
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.releaseDate}
                    onChange={(e) => setEditingRelease({...editingRelease, releaseDate: e.target.value})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">© Line Name (Copyright Holder) *</label>
                  <input 
                    type="text" 
                    required
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.copyrightHolder}
                    onChange={(e) => setEditingRelease({...editingRelease, copyrightHolder: e.target.value})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">℗ Line Name (Phonographic Owner) *</label>
                  <input 
                    type="text" 
                    required
                    placeholder="Sound recording owner"
                    className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                    value={editingRelease.pLine}
                    onChange={(e) => setEditingRelease({...editingRelease, pLine: e.target.value})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">Copyright Year</label>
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

                <div className="flex items-center gap-2 pt-4">
                  <input 
                    type="checkbox" 
                    id="edit-explicit"
                    className="rounded bg-[var(--background)] border-[var(--glass-border)] text-primary focus:ring-0 w-4 h-4 cursor-pointer"
                    checked={editingRelease.isExplicit}
                    onChange={(e) => setEditingRelease({...editingRelease, isExplicit: e.target.checked})}
                  />
                  <label htmlFor="edit-explicit" className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 cursor-pointer">Explicit Content</label>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50">Cover Image Artwork (Optional — Max 50MB)</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="relative group aspect-square bg-[var(--background)] border border-[var(--glass-border)] rounded-2xl overflow-hidden flex flex-col items-center justify-center p-4">
                    {editingRelease.artworkUrl ? (
                      <>
                        <img src={editingRelease.artworkUrl} className="absolute inset-0 w-full h-full object-cover opacity-50" alt="Preview" />
                        <div className="relative z-10 text-center">
                          <Check className="w-6 h-6 text-green-500 mx-auto mb-1" />
                          <p className="text-[9px] font-bold text-[var(--foreground)] uppercase tracking-widest">Uploaded</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-[var(--foreground)]/20 mb-1" />
                        <p className="text-[9px] font-bold text-[var(--foreground)]/40 uppercase tracking-widest">Upload Image</p>
                      </>
                    )}
                    <input 
                      type="file" 
                      accept="image/*"
                      className="absolute inset-0 opacity-0 cursor-pointer z-20"
                      onChange={handleEditUpload}
                      disabled={!!uploadingTarget}
                    />
                    {uploadingTarget === "artwork" && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-30">
                        <Loader2 className="w-5 h-5 text-primary animate-spin" />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex flex-col justify-center space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/40">Or Image Link</label>
                    <input 
                      type="url" 
                      placeholder="https://..."
                      className="w-full bg-[var(--background)] border border-[var(--glass-border)] rounded-xl py-3 px-4 text-[var(--foreground)] text-xs outline-none focus:border-primary/40 focus:ring-0"
                      value={editingRelease.artworkUrl}
                      onChange={(e) => setEditingRelease({...editingRelease, artworkUrl: e.target.value})}
                    />
                  </div>
                </div>
              </div>

              <TrackCreditsAudioSection
                tracks={editingRelease.tracks}
                releaseTitle={editingRelease.title}
                isMultiTrack={Boolean(isMultiTrackEdit)}
                uploadingField={uploadingTarget}
                onTracksChange={setEditTracks}
                onUploadingChange={setUploadingTarget}
                onError={setEditError}
                variant="modal"
                idPrefix="label-edit"
              />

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
          onSaved={(releaseId, smartlinkUrl) => {
            setReleases((prev) =>
              prev.map((r) => (r.id === releaseId ? { ...r, smartlinkUrl } : r))
            );
            setSmartlinkTarget((prev) => (prev ? { ...prev, smartlinkUrl } : null));
          }}
        />
      )}
    </div>
  );
}

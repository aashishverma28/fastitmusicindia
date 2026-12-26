"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { RealIcon } from "@/components/shared/RealIcon";
import {
  SERVICE_STATUS_META,
  SERVICE_TYPE_META,
  ServiceRequestStatusValue,
  ServiceRequestTypeValue,
} from "@/lib/service-requests";

interface AdminServiceRequest {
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
  artist: {
    id: string;
    stageName: string;
    fullName: string;
    instagramUrl?: string | null;
    spotifyUrl?: string | null;
    appleMusicUrl?: string | null;
  };
  label?: { id: string; labelName: string } | null;
  release?: { id: string; title: string; type: string; isrc?: string | null } | null;
  requester: { email: string; username?: string | null; role: string };
}

export default function AdminServicesPage() {
  const [requests, setRequests] = useState<AdminServiceRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modal review state
  const [activeRequest, setActiveRequest] = useState<AdminServiceRequest | null>(null);
  const [editStatus, setEditStatus] = useState<ServiceRequestStatusValue>("PENDING");
  const [editInstagramUrl, setEditInstagramUrl] = useState("");
  const [editSpotifyUrl, setEditSpotifyUrl] = useState("");
  const [editAppleMusicUrl, setEditAppleMusicUrl] = useState("");
  const [editAdminNotes, setEditAdminNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const fetchRequests = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/services", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.requests)) {
        setRequests(data.requests);
      }
    } catch {
      console.error("Failed to fetch admin service requests");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const openReviewModal = (item: AdminServiceRequest) => {
    setActiveRequest(item);
    setEditStatus(item.status);
    setEditInstagramUrl(item.instagramUrl || item.artist.instagramUrl || "");
    setEditSpotifyUrl(item.spotifyArtistUrl || item.artist.spotifyUrl || "");
    setEditAppleMusicUrl(item.appleMusicArtistUrl || item.artist.appleMusicUrl || "");
    setEditAdminNotes(item.adminNotes || "");
    setBanner(null);
  };

  const handleReviewSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest) return;

    setIsSaving(true);
    setBanner(null);

    try {
      const res = await fetch("/api/admin/services", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeRequest.id,
          status: editStatus,
          adminNotes: editAdminNotes,
          instagramUrl: editInstagramUrl,
          spotifyArtistUrl: editSpotifyUrl,
          appleMusicArtistUrl: editAppleMusicUrl,
        }),
      });
      const data = await res.json();

      if (res.ok) {
        setActiveRequest(null);
        setBanner({
          type: "success",
          text: `Updated service request for ${activeRequest.artist.stageName} to ${
            SERVICE_STATUS_META[editStatus].label
          }.`,
        });
        fetchRequests();
      } else {
        setBanner({ type: "error", text: data.error || "Failed to update request." });
      }
    } catch {
      setBanner({ type: "error", text: "Error communicating with server." });
    } finally {
      setIsSaving(false);
    }
  };

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (statusFilter !== "ALL" && req.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && req.serviceType !== typeFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        req.artist.stageName.toLowerCase().includes(q) ||
        (req.label?.labelName || "").toLowerCase().includes(q) ||
        (req.instagramHandle || "").toLowerCase().includes(q) ||
        (req.release?.title || "").toLowerCase().includes(q) ||
        req.requester.email.toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, typeFilter, searchQuery]);

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase tracking-widest mb-3">
            <RealIcon name="sparkles" size={14} /> Distribution Operations
          </div>
          <h1 className="text-4xl font-black font-display text-white tracking-tighter italic">
            Profile Linking <span className="gradient-text">Services</span>
          </h1>
          <p className="text-white/40 text-sm font-sans mt-1">
            Review Instagram Reel Audio, Spotify, and Apple Music artist profile linking requests.
          </p>
        </div>
      </div>

      {banner && !activeRequest && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-3 text-xs font-bold ${
            banner.type === "success"
              ? "bg-green-500/10 border-green-500/20 text-green-400"
              : "bg-red-500/10 border-red-500/20 text-red-400"
          }`}
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {["ALL", "PENDING", "IN_PROGRESS", "COMPLETED", "REJECTED"].map((statusKey) => (
            <button
              key={statusKey}
              type="button"
              onClick={() => setStatusFilter(statusKey)}
              className={`px-3.5 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${
                statusFilter === statusKey
                  ? "bg-primary text-black border-primary"
                  : "bg-white/5 text-white/50 border-white/10 hover:text-white"
              }`}
            >
              {statusKey === "ALL"
                ? `All (${requests.length})`
                : SERVICE_STATUS_META[statusKey as ServiceRequestStatusValue].label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <select
            className="bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white outline-none focus:border-primary/50"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="ALL" className="bg-[#111]">All Service Types</option>
            <option value="INSTAGRAM_REEL_LINK" className="bg-[#111]">Instagram Reel Audio</option>
            <option value="DSP_ARTIST_LINK" className="bg-[#111]">Spotify / Apple Music</option>
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-white/30 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search artist, label, handle..."
              className="bg-black/40 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-xs text-white outline-none focus:border-primary/50 w-full sm:w-64"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="glass rounded-[2.5rem] border border-white/10 overflow-hidden">
        {isLoading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <p className="text-xs font-black uppercase tracking-widest text-white/30">
              Loading Service Queue...
            </p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-16 text-center space-y-2">
            <div className="mx-auto flex justify-center">
              <RealIcon name="link" size={40} className="opacity-65" />
            </div>
            <p className="text-sm font-bold text-white/60">No matching linking requests.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/5 bg-white/[0.02]">
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-white/35">
                    Artist / Requester
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-white/35">
                    Service &amp; Platforms
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-white/35">
                    Submitted Targets
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-white/35">
                    Status
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-white/35 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredRequests.map((item) => {
                  const typeMeta = SERVICE_TYPE_META[item.serviceType];
                  const statusMeta = SERVICE_STATUS_META[item.status];
                  return (
                    <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-5">
                        <p className="text-sm font-bold text-white">{item.artist.stageName}</p>
                        <p className="text-[11px] text-white/45">
                          {item.label ? `Label: ${item.label.labelName}` : "Direct Artist"} •{" "}
                          {item.requester.email}
                        </p>
                      </td>
                      <td className="px-6 py-5 space-y-1">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${typeMeta.badgeClass}`}
                        >
                          {typeMeta.shortLabel}
                        </span>
                        <p className="text-xs text-white/65 font-mono">{item.platforms}</p>
                      </td>
                      <td className="px-6 py-5 text-xs text-white/70 space-y-1 max-w-xs">
                        {item.instagramHandle && (
                          <p className="truncate">IG Handle: {item.instagramHandle}</p>
                        )}
                        {item.spotifyArtistUrl && (
                          <p className="truncate text-emerald-300">Spotify: {item.spotifyArtistUrl}</p>
                        )}
                        {item.appleMusicArtistUrl && (
                          <p className="truncate text-rose-300">Apple: {item.appleMusicArtistUrl}</p>
                        )}
                        {item.createNewProfile && (
                          <p className="text-amber-300 font-semibold">Create new DSP profile</p>
                        )}
                        {item.release && (
                          <p className="text-[11px] text-white/40 truncate">
                            Release: {item.release.title}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-5">
                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border whitespace-nowrap ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-right">
                        <button
                          type="button"
                          onClick={() => openReviewModal(item)}
                          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-primary hover:text-black text-white text-xs font-bold transition-all"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Modal */}
      {activeRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-[var(--card-bg)] border-2 border-[var(--glass-border)] rounded-[2rem] p-8 max-w-2xl w-full my-8 space-y-6 relative max-h-[90vh] overflow-y-auto shadow-2xl">
            <button
              type="button"
              onClick={() => setActiveRequest(null)}
              className="absolute top-6 right-6 p-2 rounded-xl bg-white/5 text-white/40 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h2 className="text-2xl font-black text-white italic">
                Review Linking Request
              </h2>
              <p className="text-xs text-white/50 mt-1">
                {activeRequest.artist.stageName} •{" "}
                {SERVICE_TYPE_META[activeRequest.serviceType].label}
              </p>
            </div>

            {banner && (
              <div
                className={`p-3.5 rounded-xl border flex items-center gap-2 text-xs font-bold ${
                  banner.type === "error"
                    ? "bg-red-500/10 border-red-500/20 text-red-400"
                    : "bg-green-500/10 border-green-500/20 text-green-400"
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{banner.text}</span>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2 text-xs text-white/75">
              <p>
                <span className="text-white/40 font-bold">Platforms:</span> {activeRequest.platforms}
              </p>
              {activeRequest.instagramHandle && (
                <p>
                  <span className="text-white/40 font-bold">IG Handle:</span>{" "}
                  {activeRequest.instagramHandle}
                </p>
              )}
              {activeRequest.release && (
                <p>
                  <span className="text-white/40 font-bold">Target Release:</span>{" "}
                  {activeRequest.release.title} ({activeRequest.release.type})
                </p>
              )}
              {activeRequest.trackOrIsrc && (
                <p>
                  <span className="text-white/40 font-bold">Track / ISRC:</span>{" "}
                  {activeRequest.trackOrIsrc}
                </p>
              )}
              {activeRequest.notes && (
                <p>
                  <span className="text-white/40 font-bold">Requester Notes:</span>{" "}
                  {activeRequest.notes}
                </p>
              )}
            </div>

            <form onSubmit={handleReviewSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/45">
                  Request Status *
                </label>
                <select
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-xs outline-none focus:border-primary/50"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ServiceRequestStatusValue)}
                >
                  <option value="PENDING" className="bg-[#111]">Pending Review</option>
                  <option value="IN_PROGRESS" className="bg-[#111]">In Progress</option>
                  <option value="COMPLETED" className="bg-[#111]">Completed (Sync Confirmed Links)</option>
                  <option value="REJECTED" className="bg-[#111]">Rejected / Needs Info</option>
                </select>
              </div>

              {activeRequest.serviceType === "INSTAGRAM_REEL_LINK" ? (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/45">
                    Confirmed Instagram Profile URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      placeholder="https://instagram.com/..."
                      className="flex-1 bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-xs outline-none focus:border-primary/50"
                      value={editInstagramUrl}
                      onChange={(e) => setEditInstagramUrl(e.target.value)}
                    />
                    {editInstagramUrl && (
                      <a
                        href={editInstagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 rounded-xl bg-white/5 border border-white/10 flex items-center text-white/60 hover:text-white"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/45">
                      Confirmed Spotify Artist URL / URI
                    </label>
                    <input
                      type="text"
                      placeholder="https://open.spotify.com/artist/..."
                      className="w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-xs outline-none focus:border-primary/50"
                      value={editSpotifyUrl}
                      onChange={(e) => setEditSpotifyUrl(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/45">
                      Confirmed Apple Music Artist URL
                    </label>
                    <input
                      type="url"
                      placeholder="https://music.apple.com/..."
                      className="w-full bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-white text-xs outline-none focus:border-primary/50"
                      value={editAppleMusicUrl}
                      onChange={(e) => setEditAppleMusicUrl(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/45">
                  Admin Resolution Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Share confirmation details or next steps for the artist/label..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white text-xs outline-none focus:border-primary/50 resize-none"
                  value={editAdminNotes}
                  onChange={(e) => setEditAdminNotes(e.target.value)}
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setActiveRequest(null)}
                  className="w-1/2 py-3.5 rounded-xl border border-white/10 text-white/70 hover:bg-white/5 text-xs font-black uppercase tracking-widest"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="w-1/2 btn-gradient py-3.5 rounded-xl text-black text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save & Notify"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

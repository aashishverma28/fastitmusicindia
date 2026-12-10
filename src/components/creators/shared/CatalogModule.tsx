"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Disc3,
  ExternalLink,
  Flag,
  Loader2,
  X,
} from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import { formatShortDate } from "@/data/creators/formatters";
import type {
  CatalogTrackDTO,
  CreatorAccountDTO,
  CreditDiscrepancyDTO,
  TrackStatus,
} from "@/data/creators/types";
import { ROLE_META } from "../shell/roleStyles";

const STATUS_FILTERS: ("All" | TrackStatus)[] = [
  "All",
  "In Production",
  "Mastering",
  "Scheduled",
  "Live",
];

interface CatalogModuleProps {
  account: CreatorAccountDTO;
  onActivity: () => void;
}

export function CatalogModule({ account, onActivity }: CatalogModuleProps) {
  const [tracks, setTracks] = useState<CatalogTrackDTO[]>([]);
  const [discrepancies, setDiscrepancies] = useState<CreditDiscrepancyDTO[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | TrackStatus>("All");

  // Discrepancy modal
  const [modalTrack, setModalTrack] = useState<CatalogTrackDTO | null>(null);
  const [claimedRole, setClaimedRole] = useState<string>(
    account.roles[0] || "producer"
  );
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState("");

  useEffect(() => {
    creatorClient
      .getCatalog()
      .then((res) => {
        setTracks(res.tracks);
        setDiscrepancies(res.discrepancies);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load catalog.")
      )
      .finally(() => setLoading(false));
  }, []);

  const filteredTracks = useMemo(() => {
    if (statusFilter === "All") return tracks;
    return tracks.filter((t) => t.status === statusFilter);
  }, [tracks, statusFilter]);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTrack || !description.trim()) return;
    setSubmitting(true);
    try {
      const res = await creatorClient.reportDiscrepancy({
        trackId: modalTrack.id,
        claimedRole,
        description: description.trim(),
      });
      setDiscrepancies((prev) => [res.discrepancy, ...prev]);
      setSubmitFeedback(
        "Credit discrepancy report logged with Fastit Music India Metadata & A&R Desk."
      );
      setDescription("");
      onActivity();
      setTimeout(() => {
        setModalTrack(null);
        setSubmitFeedback("");
      }, 1200);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to submit report."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center">
        <Loader2
          className="w-7 h-7 animate-spin"
          style={{ color: "#f00a88" }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1
            className="text-2xl md:text-3xl font-display font-black italic tracking-tight"
            style={{ color: "#ffffff" }}
          >
            My Catalog &amp; <span className="cp-gradient-text">Credits</span>
          </h1>
          <p
            className="text-sm mt-1"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            ISRC, ISWC, ©/℗ ownership, credited roles, and DSP release links.
          </p>
        </div>

        {/* Status Filter Pills */}
        <div
          className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl"
          style={{
            backgroundColor: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {STATUS_FILTERS.map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className="px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? "#f00a88" : "transparent",
                  color: active ? "#ffffff" : "rgba(255,255,255,0.55)",
                }}
              >
                {st}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          className="p-4 rounded-2xl flex items-center gap-2 text-sm"
          style={{
            backgroundColor: "rgba(239,68,68,0.12)",
            border: "1px solid rgba(239,68,68,0.35)",
            color: "#fca5a5",
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {filteredTracks.length === 0 ? (
        <div className="cp-glass rounded-3xl p-12 text-center space-y-3">
          <Disc3
            className="w-10 h-10 mx-auto"
            style={{ color: "rgba(255,255,255,0.35)" }}
          />
          <p className="text-base font-bold" style={{ color: "#ffffff" }}>
            No tracks found under &ldquo;{statusFilter}&rdquo;
          </p>
          <p
            className="text-xs max-w-md mx-auto"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            Tracks linked to your Creator ID ({account.creatorCode}) in Supabase
            will appear here with ISRC, ISWC, and DSP distribution links.
          </p>
        </div>
      ) : (
        <div className="cp-glass rounded-3xl overflow-hidden">
          <div className="overflow-x-auto cp-scrollbar">
            <table className="w-full text-left min-w-[920px]">
              <thead>
                <tr
                  style={{
                    backgroundColor: "rgba(255,255,255,0.03)",
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  {[
                    "Track & Artist",
                    "Status",
                    "ISRC / ISWC",
                    "© / ℗ Ownership",
                    "Credited Role",
                    "DSPs",
                    "Action",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-5 py-4 text-[10px] font-black uppercase tracking-widest"
                      style={{ color: "rgba(255,255,255,0.45)" }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody
                className="divide-y"
                style={{ borderColor: "rgba(255,255,255,0.06)" }}
              >
                {filteredTracks.map((track) => {
                  const dspEntries = [
                    { label: "Spotify", url: track.dspLinks.spotify },
                    { label: "Apple", url: track.dspLinks.appleMusic },
                    { label: "YT Music", url: track.dspLinks.youtubeMusic },
                    { label: "JioSaavn", url: track.dspLinks.jiosaavn },
                    { label: "Gaana", url: track.dspLinks.gaana },
                    { label: "Wynk", url: track.dspLinks.wynk },
                  ].filter((d) => Boolean(d.url));

                  return (
                    <tr key={track.id}>
                      <td className="px-5 py-4">
                        <p
                          className="text-sm font-bold"
                          style={{ color: "#ffffff" }}
                        >
                          {track.title}
                        </p>
                        <p
                          className="text-xs mt-0.5"
                          style={{ color: "rgba(255,255,255,0.55)" }}
                        >
                          {track.primaryArtist} • {track.language}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider"
                          style={{
                            backgroundColor:
                              track.status === "Live"
                                ? "rgba(16,185,129,0.14)"
                                : track.status === "Scheduled"
                                  ? "rgba(0,176,252,0.14)"
                                  : "rgba(255,195,1,0.14)",
                            color:
                              track.status === "Live"
                                ? "#34d399"
                                : track.status === "Scheduled"
                                  ? "#00b0fc"
                                  : "#ffc301",
                          }}
                        >
                          {track.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs space-y-0.5">
                        <p style={{ color: "#ffffff" }}>
                          {track.isrc || "ISRC Pending"}
                        </p>
                        <p style={{ color: "rgba(255,255,255,0.48)" }}>
                          {track.iswc || "ISWC Pending"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs space-y-0.5">
                        <p style={{ color: "rgba(255,255,255,0.85)" }}>
                          {track.cLine}
                        </p>
                        <p style={{ color: "rgba(255,255,255,0.5)" }}>
                          {track.pLine}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1">
                          {track.creditedRoles.map((r) => (
                            <span
                              key={r}
                              className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase"
                              style={{
                                color: ROLE_META[r].color,
                                backgroundColor: ROLE_META[r].bg,
                              }}
                            >
                              {ROLE_META[r].label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        {dspEntries.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {dspEntries.map((d) => (
                              <a
                                key={d.label}
                                href={d.url!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold"
                                style={{
                                  backgroundColor: "rgba(255,255,255,0.06)",
                                  color: "#00b0fc",
                                }}
                              >
                                <span>{d.label}</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            ))}
                          </div>
                        ) : (
                          <span
                            className="text-xs"
                            style={{ color: "rgba(255,255,255,0.4)" }}
                          >
                            Pre-release
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => {
                            setModalTrack(track);
                            setSubmitFeedback("");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer"
                          style={{
                            backgroundColor: "rgba(240,10,136,0.12)",
                            border: "1px solid rgba(240,10,136,0.3)",
                            color: "#f00a88",
                          }}
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>Report Credit Discrepancy</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Discrepancy Reports History */}
      {discrepancies.length > 0 && (
        <div className="cp-glass rounded-3xl p-6 space-y-3">
          <h2
            className="text-sm font-display font-black uppercase tracking-wider"
            style={{ color: "#ffffff" }}
          >
            Submitted Credit Discrepancy Reports
          </h2>
          <div className="space-y-2.5">
            {discrepancies.map((d) => (
              <div
                key={d.id}
                className="p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{ backgroundColor: "rgba(255,255,255,0.03)" }}
              >
                <div>
                  <p className="text-xs font-bold" style={{ color: "#ffffff" }}>
                    {d.trackTitle} • Claimed: {d.claimedRole}
                  </p>
                  <p
                    className="text-xs mt-0.5"
                    style={{ color: "rgba(255,255,255,0.62)" }}
                  >
                    {d.description}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className="text-[10px] font-mono"
                    style={{ color: "rgba(255,255,255,0.45)" }}
                  >
                    {formatShortDate(d.createdAt)}
                  </span>
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase"
                    style={{
                      backgroundColor: "rgba(255,195,1,0.14)",
                      color: "#ffc301",
                    }}
                  >
                    {d.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Report Credit Discrepancy Modal */}
      {modalTrack && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{
            backgroundColor: "rgba(8,8,9,0.82)",
            backdropFilter: "blur(8px)",
          }}
        >
          <div className="cp-card-neubrutalist w-full max-w-lg rounded-2xl p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 cp-pop-stripes" />
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2
                  className="text-lg font-display font-black uppercase"
                  style={{ color: "#ffffff" }}
                >
                  Report Credit Discrepancy
                </h2>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "rgba(255,255,255,0.55)" }}
                >
                  {modalTrack.title} ({modalTrack.isrc || "No ISRC yet"})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalTrack(null)}
                className="p-1.5 rounded-lg cursor-pointer"
                style={{ color: "rgba(255,255,255,0.55)" }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submitFeedback ? (
              <div
                className="p-4 rounded-xl flex items-center gap-3 text-sm"
                style={{
                  backgroundColor: "rgba(16,185,129,0.12)",
                  color: "#6ee7b7",
                }}
              >
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{submitFeedback}</span>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    className="block text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: "rgba(255,255,255,0.75)" }}
                  >
                    Affected Role / Credit Field
                  </label>
                  <select
                    value={claimedRole}
                    onChange={(e) => setClaimedRole(e.target.value)}
                    className="cp-input w-full rounded-xl py-2.5 px-3 text-sm"
                  >
                    <option value="producer">Music Producer</option>
                    <option value="composer">Composer</option>
                    <option value="lyricist">Lyricist</option>
                    <option value="isrc_iswc">ISRC / ISWC Metadata</option>
                    <option value="copyright_line">© / ℗ Label Line</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    className="block text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: "rgba(255,255,255,0.75)" }}
                  >
                    Requested Correction Details
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    placeholder="Specify exact credit name, ISRC/ISWC correction, or split reference..."
                    className="cp-input w-full rounded-xl p-3 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalTrack(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "rgba(255,255,255,0.07)",
                      color: "rgba(255,255,255,0.8)",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cp-btn-portal px-5 py-2 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
                  >
                    {submitting && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Submit Discrepancy</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

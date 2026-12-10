"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Music2,
  Send,
  Upload,
  X,
} from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import { formatINR, formatShortDate } from "@/data/creators/formatters";
import type {
  ComposerStudioPayloadDTO,
  SyncBriefDTO,
} from "@/data/creators/types";

interface ComposerVaultModuleProps {
  initialSection?: "vault" | "briefs";
  onActivity: () => void;
}

export function ComposerVaultModule({
  initialSection = "vault",
  onActivity,
}: ComposerVaultModuleProps) {
  const [section, setSection] = useState<"vault" | "briefs">(initialSection);
  const [data, setData] = useState<ComposerStudioPayloadDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Upload composition asset
  const [title, setTitle] = useState("");
  const [assetKind, setAssetKind] = useState<
    "Melody Demo" | "Vocal Guide" | "MIDI" | "Chord Sheet"
  >("Melody Demo");
  const [versionLabel, setVersionLabel] = useState("v1");
  const [bpm, setBpm] = useState("");
  const [musicalKey, setMusicalKey] = useState("");
  const [trackId, setTrackId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Sync Brief Pitch Modal
  const [pitchBrief, setPitchBrief] = useState<SyncBriefDTO | null>(null);
  const [pitchAssetId, setPitchAssetId] = useState<string>("");
  const [pitchNote, setPitchNote] = useState("");
  const [submittingPitch, setSubmittingPitch] = useState(false);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const loadComposer = useCallback(async () => {
    try {
      const res = await creatorClient.getComposerStudio();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Composer Studio."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadComposer();
  }, [loadComposer]);

  const handleUploadAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !file) {
      setError("Please provide a title and select a file.");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const uploaded = await creatorClient.uploadStudioFile(
        file,
        "compositions"
      );
      await creatorClient.createComposerAsset({
        trackId: trackId ? Number(trackId) : null,
        title: title.trim(),
        assetKind,
        versionLabel: versionLabel.trim() || "v1",
        bpm: bpm ? Number(bpm) : null,
        musicalKey: musicalKey.trim() || null,
        storagePath: uploaded.storagePath,
      });
      setTitle("");
      setBpm("");
      setMusicalKey("");
      setFile(null);
      await loadComposer();
      onActivity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload composition."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitPitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pitchBrief || !pitchNote.trim()) return;
    setSubmittingPitch(true);
    try {
      await creatorClient.submitSyncPitch({
        briefId: pitchBrief.id,
        assetId: pitchAssetId ? Number(pitchAssetId) : null,
        pitchNote: pitchNote.trim(),
      });
      setPitchBrief(null);
      setPitchNote("");
      setPitchAssetId("");
      await loadComposer();
      onActivity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit sync pitch."
      );
    } finally {
      setSubmittingPitch(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center">
        <Loader2
          className="w-7 h-7 animate-spin"
          style={{ color: "#ffc301" }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span
            className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest mb-1"
            style={{
              backgroundColor: "rgba(255,195,1,0.14)",
              color: "#ffc301",
            }}
          >
            Composer Workspace
          </span>
          <h1
            className="text-2xl md:text-3xl font-display font-black italic tracking-tight"
            style={{ color: "#ffffff" }}
          >
            Composition Vault &amp;{" "}
            <span className="cp-gradient-text">Sync Briefs</span>
          </h1>
        </div>

        <div
          className="flex gap-1.5 p-1.5 rounded-2xl"
          style={{
            backgroundColor: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <button
            type="button"
            onClick={() => setSection("vault")}
            className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: section === "vault" ? "#ffc301" : "transparent",
              color: section === "vault" ? "#080809" : "rgba(255,255,255,0.65)",
            }}
          >
            Composition Vault
          </button>
          <button
            type="button"
            onClick={() => setSection("briefs")}
            className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
            style={{
              backgroundColor: section === "briefs" ? "#ffc301" : "transparent",
              color:
                section === "briefs" ? "#080809" : "rgba(255,255,255,0.65)",
            }}
          >
            Sync Briefs Board
          </button>
        </div>
      </div>

      {error && (
        <p className="text-sm font-semibold text-red-400">{error}</p>
      )}

      {section === "vault" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleUploadAsset}
            className="lg:col-span-5 cp-glass rounded-3xl p-6 space-y-4"
          >
            <h2
              className="text-base font-display font-black italic flex items-center gap-2"
              style={{ color: "#ffffff" }}
            >
              <Upload className="w-4 h-4" style={{ color: "#ffc301" }} />
              <span>Upload Demo / MIDI / Chord Sheet</span>
            </h2>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Composition Title"
              className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={assetKind}
                onChange={(e) =>
                  setAssetKind(
                    e.target.value as
                      | "Melody Demo"
                      | "Vocal Guide"
                      | "MIDI"
                      | "Chord Sheet"
                  )
                }
                className="cp-input rounded-xl py-2.5 px-3 text-xs"
              >
                <option value="Melody Demo">Melody Demo</option>
                <option value="Vocal Guide">Vocal Guide</option>
                <option value="MIDI">MIDI File</option>
                <option value="Chord Sheet">Chord Sheet (PDF)</option>
              </select>

              <input
                type="text"
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                placeholder="v1"
                className="cp-input rounded-xl py-2.5 px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={bpm}
                onChange={(e) => setBpm(e.target.value)}
                placeholder="BPM (e.g. 96)"
                className="cp-input rounded-xl py-2.5 px-3 text-xs"
              />
              <input
                type="text"
                value={musicalKey}
                onChange={(e) => setMusicalKey(e.target.value)}
                placeholder="Key (e.g. F# Minor)"
                className="cp-input rounded-xl py-2.5 px-3 text-xs"
              />
            </div>

            {data && data.tracks.length > 0 && (
              <select
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
                className="cp-input w-full rounded-xl py-2.5 px-3 text-xs"
              >
                <option value="">Standalone Composition</option>
                {data.tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            )}

            <input
              type="file"
              accept=".mp3,.wav,.mid,.midi,.pdf,.txt,audio/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              required
              className="cp-input w-full rounded-xl p-2 text-xs"
            />

            <button
              type="submit"
              disabled={uploading}
              className="cp-btn-portal w-full py-3 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save to Composition Vault</span>
            </button>
          </form>

          <div className="lg:col-span-7 cp-glass rounded-3xl p-6 space-y-4">
            <h2
              className="text-base font-display font-black italic flex items-center gap-2"
              style={{ color: "#ffffff" }}
            >
              <Music2 className="w-5 h-5" style={{ color: "#ffc301" }} />
              <span>Composition Vault ({data?.assets.length ?? 0})</span>
            </h2>

            {data && data.assets.length > 0 ? (
              <div className="space-y-3">
                {data.assets.map((asset) => (
                  <div
                    key={asset.id}
                    className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{ backgroundColor: "rgba(255,255,255,0.03)" }}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase"
                          style={{
                            backgroundColor: "rgba(255,195,1,0.16)",
                            color: "#ffc301",
                          }}
                        >
                          {asset.assetKind}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-mono"
                          style={{
                            backgroundColor: "rgba(255,255,255,0.06)",
                            color: "#ffffff",
                          }}
                        >
                          {asset.versionLabel}
                        </span>
                        <p
                          className="text-sm font-bold"
                          style={{ color: "#ffffff" }}
                        >
                          {asset.title}
                        </p>
                      </div>
                      <p
                        className="text-[11px] font-mono mt-1"
                        style={{ color: "rgba(255,255,255,0.52)" }}
                      >
                        {asset.bpm ? `${asset.bpm} BPM • ` : ""}
                        {asset.musicalKey ? `${asset.musicalKey} • ` : ""}
                        {formatShortDate(asset.createdAt)}
                      </p>
                    </div>
                    <a
                      href={asset.storagePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                      style={{
                        backgroundColor: "rgba(0,176,252,0.14)",
                        color: "#00b0fc",
                      }}
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p
                className="py-10 text-center text-xs"
                style={{ color: "rgba(255,255,255,0.48)" }}
              >
                No melody demos, vocal guides, MIDI files, or chord sheets in
                your vault yet.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="cp-glass rounded-3xl p-6 space-y-4">
            <h2
              className="text-base font-display font-black italic flex items-center gap-2"
              style={{ color: "#ffffff" }}
            >
              <Briefcase className="w-5 h-5" style={{ color: "#ffc301" }} />
              <span>Open Film, OTT &amp; Ad Sync Briefs</span>
            </h2>

            {data && data.briefs.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.briefs.map((brief) => (
                  <div
                    key={brief.id}
                    className="p-5 rounded-2xl space-y-3"
                    style={{
                      backgroundColor: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md"
                          style={{
                            backgroundColor: "rgba(240,10,136,0.14)",
                            color: "#f00a88",
                          }}
                        >
                          {brief.briefType} • {brief.language}
                        </span>
                        <h3
                          className="text-base font-bold mt-2"
                          style={{ color: "#ffffff" }}
                        >
                          {brief.title}
                        </h3>
                        <p
                          className="text-xs"
                          style={{ color: "rgba(255,255,255,0.55)" }}
                        >
                          Project: {brief.clientProject}
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className="text-sm font-display font-black"
                          style={{ color: "#ffc301" }}
                        >
                          {formatINR(brief.budgetInr)}
                        </p>
                        <p
                          className="text-[10px] font-mono"
                          style={{ color: "rgba(255,255,255,0.45)" }}
                        >
                          Due: {formatShortDate(brief.deadline)}
                        </p>
                      </div>
                    </div>

                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: "rgba(255,255,255,0.75)" }}
                    >
                      {brief.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {brief.moodTags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold"
                          style={{
                            backgroundColor: "rgba(255,255,255,0.06)",
                            color: "rgba(255,255,255,0.72)",
                          }}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      {brief.myPitchStatus ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Pitched ({brief.myPitchStatus})</span>
                        </span>
                      ) : (
                        <span />
                      )}

                      {brief.status === "open" && (
                        <button
                          type="button"
                          onClick={() => setPitchBrief(brief)}
                          className="cp-btn-gradient px-4 py-2 rounded-xl text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Pitch Composition</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p
                className="py-10 text-center text-xs"
                style={{ color: "rgba(255,255,255,0.48)" }}
              >
                No open Film, OTT, or Ad sync briefs from Fastit Music India A&amp;R
                right now.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Pitch Modal */}
      {pitchBrief && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{
            backgroundColor: "rgba(8,8,9,0.82)",
            backdropFilter: "blur(8px)",
          }}
        >
          <div className="cp-card-neubrutalist w-full max-w-md rounded-2xl p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 cp-pop-stripes" />
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3
                  className="text-lg font-display font-black uppercase"
                  style={{ color: "#ffffff" }}
                >
                  Submit Sync Pitch
                </h3>
                <p
                  className="text-xs"
                  style={{ color: "rgba(255,255,255,0.55)" }}
                >
                  {pitchBrief.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPitchBrief(null)}
                className="p-1 cursor-pointer"
                style={{ color: "rgba(255,255,255,0.6)" }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitPitch} className="space-y-4">
              <select
                value={pitchAssetId}
                onChange={(e) => setPitchAssetId(e.target.value)}
                className="cp-input w-full rounded-xl py-2.5 px-3 text-xs"
              >
                <option value="">Attach Composition Asset (Optional)</option>
                {(data?.assets || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.assetKind} • {a.versionLabel})
                  </option>
                ))}
              </select>
              <textarea
                rows={4}
                value={pitchNote}
                onChange={(e) => setPitchNote(e.target.value)}
                required
                placeholder="Describe tempo, mood fit, stems availability, and clearance status..."
                className="cp-input w-full rounded-xl p-3 text-sm"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPitchBrief(null)}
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
                  disabled={submittingPitch}
                  className="cp-btn-portal px-5 py-2 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
                >
                  {submittingPitch && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>Submit Pitch</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

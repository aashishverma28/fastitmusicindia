"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  FileAudio,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  ShieldAlert,
  Sliders,
  Square,
  Upload,
} from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import {
  formatShortDate,
  formatTimestampMMSS,
} from "@/data/creators/formatters";
import type { ProducerStudioPayloadDTO } from "@/data/creators/types";

interface ProducerStudioModuleProps {
  onActivity: () => void;
}

export function ProducerStudioModule({
  onActivity,
}: ProducerStudioModuleProps) {
  const [data, setData] = useState<ProducerStudioPayloadDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDeliverableId, setSelectedDeliverableId] = useState<
    number | null
  >(null);

  // Deliverable Upload Form
  const [title, setTitle] = useState("");
  const [trackId, setTrackId] = useState<string>("");
  const [assetType, setAssetType] = useState<
    "WAV Master" | "Stems" | "Instrumental"
  >("WAV Master");
  const [versionLabel, setVersionLabel] = useState("v1");
  const [sampleRate, setSampleRate] = useState("48 kHz");
  const [bitDepth, setBitDepth] = useState("24-bit");
  const [lufs, setLufs] = useState("-14.0");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Scoped Audio Review Player
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(180);

  // Timestamp Note Form
  const [newNoteText, setNewNoteText] = useState("");
  const [replyTextMap, setReplyTextMap] = useState<Record<number, string>>({});
  const [sampleNotesMap, setSampleNotesMap] = useState<Record<number, string>>(
    {}
  );

  const loadStudio = useCallback(async () => {
    try {
      const res = await creatorClient.getProducerStudio();
      setData(res);
      setSelectedDeliverableId((prev) =>
        prev ?? (res.deliverables[0]?.id ?? null)
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Producer Studio."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  const activeDeliverable =
    data?.deliverables.find((d) => d.id === selectedDeliverableId) ||
    data?.deliverables[0] ||
    null;

  const activeAudioSrc =
    activeDeliverable?.storagePath ||
    data?.tracks.find((t) => t.id === activeDeliverable?.trackId)
      ?.audioPreviewUrl ||
    "";

  const handleUploadDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !file) {
      setError("Please provide a title and select an audio/archive file.");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const uploaded = await creatorClient.uploadStudioFile(
        file,
        "deliverables"
      );
      await creatorClient.createDeliverable({
        trackId: trackId ? Number(trackId) : null,
        title: title.trim(),
        assetType,
        versionLabel: versionLabel.trim() || "v1",
        sampleRate,
        bitDepth,
        lufs: Number(lufs) || -14,
        storagePath: uploaded.storagePath,
        fileSizeBytes: uploaded.fileSizeBytes,
      });
      setTitle("");
      setFile(null);
      await loadStudio();
      onActivity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload deliverable."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSeekTo = (sec: number) => {
    setCurrentTime(sec);
    if (audioRef.current) {
      audioRef.current.currentTime = sec;
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const togglePlay = () => {
    if (!audioRef.current || !activeAudioSrc) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleToggleQc = async (
    qcId: number,
    nextPassed: boolean,
    sampleReq: boolean,
    notes?: string | null
  ) => {
    try {
      await creatorClient.toggleQcItem({
        qcItemId: qcId,
        isPassed: nextPassed,
        sampleClearanceRequired: sampleReq,
        sampleClearanceNotes: notes || undefined,
      });
      await loadStudio();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update QC.");
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    try {
      await creatorClient.addTimestampNote({
        deliverableId: activeDeliverable?.id ?? null,
        trackId: activeDeliverable?.trackId ?? data?.tracks[0]?.id ?? null,
        timestampSeconds: Math.floor(currentTime),
        note: newNoteText.trim(),
      });
      setNewNoteText("");
      await loadStudio();
      onActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add note.");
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

  const visibleQc = (data?.qcItems || []).filter(
    (q) => !activeDeliverable || q.deliverableId === activeDeliverable.id
  );
  const visibleNotes = (data?.timestampNotes || []).filter(
    (n) =>
      !activeDeliverable ||
      n.deliverableId === activeDeliverable.id ||
      n.trackId === activeDeliverable.trackId
  );

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span
            className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest"
            style={{
              backgroundColor: "rgba(240,10,136,0.14)",
              color: "#f00a88",
            }}
          >
            Producer Workspace
          </span>
        </div>
        <h1
          className="text-2xl md:text-3xl font-display font-black italic tracking-tight"
          style={{ color: "#ffffff" }}
        >
          Studio <span className="cp-gradient-text">Deliverables &amp; QC</span>
        </h1>
        <p
          className="text-sm mt-1"
          style={{ color: "rgba(255,255,255,0.55)" }}
        >
          Upload 24-bit WAV Masters, Stems &amp; Instrumentals, verify Audio QC
          specs, and review timestamped A&amp;R notes.
        </p>
      </div>

      {error && (
        <p className="text-sm font-semibold text-red-400">{error}</p>
      )}

      {/* Upload Deliverable + Deliverables Version List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleUploadDeliverable}
          className="lg:col-span-5 cp-glass rounded-3xl p-6 space-y-4"
        >
          <h2
            className="text-base font-display font-black italic flex items-center gap-2"
            style={{ color: "#ffffff" }}
          >
            <Upload className="w-4 h-4" style={{ color: "#f00a88" }} />
            <span>Upload Master / Stems</span>
          </h2>

          <div className="space-y-1.5">
            <label
              className="block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "rgba(255,255,255,0.72)" }}
            >
              Deliverable Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="e.g., Xopunor Xur — Final Master"
              className="cp-input w-full rounded-xl py-2.5 px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                Asset Type
              </label>
              <select
                value={assetType}
                onChange={(e) =>
                  setAssetType(
                    e.target.value as "WAV Master" | "Stems" | "Instrumental"
                  )
                }
                className="cp-input w-full rounded-xl py-2.5 px-3 text-xs"
              >
                <option value="WAV Master">24-bit WAV Master</option>
                <option value="Stems">Stems Pack</option>
                <option value="Instrumental">Instrumental Mix</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                Version
              </label>
              <select
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                className="cp-input w-full rounded-xl py-2.5 px-3 text-xs"
              >
                <option value="v1">v1</option>
                <option value="v2">v2</option>
                <option value="v3">v3</option>
                <option value="Final">Final</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <input
              type="text"
              value={bitDepth}
              onChange={(e) => setBitDepth(e.target.value)}
              placeholder="24-bit"
              className="cp-input rounded-xl py-2 px-3 text-xs"
            />
            <input
              type="text"
              value={sampleRate}
              onChange={(e) => setSampleRate(e.target.value)}
              placeholder="48 kHz"
              className="cp-input rounded-xl py-2 px-3 text-xs"
            />
            <input
              type="number"
              step="0.1"
              value={lufs}
              onChange={(e) => setLufs(e.target.value)}
              placeholder="-14.0"
              className="cp-input rounded-xl py-2 px-3 text-xs"
            />
          </div>

          {data && data.tracks.length > 0 && (
            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "rgba(255,255,255,0.72)" }}
              >
                Linked Catalog Track (Optional)
              </label>
              <select
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
                className="cp-input w-full rounded-xl py-2.5 px-3 text-xs"
              >
                <option value="">Unlinked / New Master</option>
                {data.tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              className="block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "rgba(255,255,255,0.72)" }}
            >
              Audio / ZIP File (Supabase Storage)
            </label>
            <input
              type="file"
              accept=".wav,.flac,.mp3,.zip,audio/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              required
              className="cp-input w-full rounded-xl p-2 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={uploading}
            className="cp-btn-portal w-full py-3 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Upload Deliverable</span>
          </button>
        </form>

        {/* Version History List */}
        <div className="lg:col-span-7 cp-glass rounded-3xl p-6 space-y-4">
          <h2
            className="text-base font-display font-black italic flex items-center gap-2"
            style={{ color: "#ffffff" }}
          >
            <FileAudio className="w-5 h-5" style={{ color: "#ffc301" }} />
            <span>Studio Deliverables &amp; Version History</span>
          </h2>

          {data && data.deliverables.length > 0 ? (
            <div className="space-y-3">
              {data.deliverables.map((d) => {
                const selected = activeDeliverable?.id === d.id;
                return (
                  <div
                    key={d.id}
                    onClick={() => setSelectedDeliverableId(d.id)}
                    className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-all"
                    style={{
                      backgroundColor: selected
                        ? "rgba(240,10,136,0.1)"
                        : "rgba(255,255,255,0.03)",
                      border: selected
                        ? "1px solid rgba(240,10,136,0.45)"
                        : "1px solid rgba(255,255,255,0.07)",
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase"
                          style={{
                            backgroundColor: "rgba(255,195,1,0.16)",
                            color: "#ffc301",
                          }}
                        >
                          {d.versionLabel}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase"
                          style={{
                            backgroundColor: "rgba(0,176,252,0.14)",
                            color: "#00b0fc",
                          }}
                        >
                          {d.assetType}
                        </span>
                        <p
                          className="text-sm font-bold truncate"
                          style={{ color: "#ffffff" }}
                        >
                          {d.title}
                        </p>
                      </div>
                      <p
                        className="text-[11px] font-mono mt-1"
                        style={{ color: "rgba(255,255,255,0.52)" }}
                      >
                        {d.bitDepth} • {d.sampleRate} • {d.lufs ?? -14} LUFS •{" "}
                        {formatShortDate(d.createdAt)}
                      </p>
                    </div>

                    <a
                      href={d.storagePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0"
                      style={{
                        backgroundColor: "rgba(255,255,255,0.07)",
                        color: "#ffffff",
                      }}
                    >
                      <span>Open File</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                );
              })}
            </div>
          ) : (
            <p
              className="py-12 text-center text-xs"
              style={{ color: "rgba(255,255,255,0.48)" }}
            >
              No deliverables uploaded yet. Upload your first 24-bit WAV master
              or stems pack to initialize Audio QC &amp; review notes.
            </p>
          )}
        </div>
      </div>

      {/* Audio QC & Sample Clearance + Timestamped Feedback */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Audio QC & Sample Clearance */}
        <div className="lg:col-span-5 cp-glass rounded-3xl p-6 space-y-4">
          <h2
            className="text-base font-display font-black italic flex items-center gap-2"
            style={{ color: "#ffffff" }}
          >
            <Sliders className="w-4 h-4" style={{ color: "#00b0fc" }} />
            <span>Audio QC &amp; Sample Clearance</span>
          </h2>

          {visibleQc.length > 0 ? (
            <div className="space-y-3">
              {visibleQc.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl space-y-2"
                  style={{ backgroundColor: "rgba(255,255,255,0.03)" }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleQc(
                          item.id,
                          !item.isPassed,
                          item.sampleClearanceRequired,
                          item.sampleClearanceNotes
                        )
                      }
                      className="flex items-start gap-2.5 text-left cursor-pointer"
                    >
                      {item.isPassed ? (
                        <CheckSquare
                          className="w-4 h-4 shrink-0 mt-0.5"
                          style={{ color: "#34d399" }}
                        />
                      ) : (
                        <Square
                          className="w-4 h-4 shrink-0 mt-0.5"
                          style={{ color: "rgba(255,255,255,0.45)" }}
                        />
                      )}
                      <div>
                        <p
                          className="text-xs font-bold"
                          style={{ color: "#ffffff" }}
                        >
                          {item.label}
                        </p>
                        <p
                          className="text-[11px]"
                          style={{ color: "rgba(255,255,255,0.52)" }}
                        >
                          Target: {item.specTarget}
                        </p>
                      </div>
                    </button>
                  </div>

                  {item.checkKey === "sample_clearance" && (
                    <div
                      className="pt-2 space-y-2"
                      style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}
                    >
                      <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.sampleClearanceRequired}
                          onChange={(e) =>
                            handleToggleQc(
                              item.id,
                              item.isPassed,
                              e.target.checked,
                              sampleNotesMap[item.id] ??
                                item.sampleClearanceNotes
                            )
                          }
                          className="accent-[#f00a88]"
                        />
                        <span style={{ color: "rgba(255,255,255,0.75)" }}>
                          Contains third-party samples / licensed loops
                        </span>
                      </label>
                      {item.sampleClearanceRequired && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={
                              sampleNotesMap[item.id] ??
                              item.sampleClearanceNotes ??
                              ""
                            }
                            onChange={(e) =>
                              setSampleNotesMap((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="Sample source / license ID..."
                            className="cp-input flex-1 rounded-lg px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleQc(
                                item.id,
                                item.isPassed,
                                true,
                                sampleNotesMap[item.id] ??
                                  item.sampleClearanceNotes
                              )
                            }
                            className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer"
                            style={{
                              backgroundColor: "rgba(0,176,252,0.16)",
                              color: "#00b0fc",
                            }}
                          >
                            Save
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-2xl text-center space-y-1.5" style={{ backgroundColor: "rgba(255,255,255,0.02)" }}>
              <ShieldAlert
                className="w-6 h-6 mx-auto"
                style={{ color: "rgba(255,255,255,0.35)" }}
              />
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
                Upload a deliverable to generate its interactive Audio QC &amp;
                Sample Clearance checklist.
              </p>
            </div>
          )}
        </div>

        {/* Timestamped Audio Review Panel */}
        <div className="lg:col-span-7 cp-glass rounded-3xl p-6 space-y-5">
          <h2
            className="text-base font-display font-black italic flex items-center gap-2"
            style={{ color: "#ffffff" }}
          >
            <MessageSquare className="w-4 h-4" style={{ color: "#f00a88" }} />
            <span>Timestamped A&amp;R &amp; Mixing Notes</span>
          </h2>

          {/* Scoped Audio Scrubber */}
          <div
            className="p-4 rounded-2xl space-y-3"
            style={{
              backgroundColor: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <audio
              ref={audioRef}
              src={activeAudioSrc || undefined}
              onTimeUpdate={(e) =>
                setCurrentTime(e.currentTarget.currentTime || 0)
              }
              onLoadedMetadata={(e) =>
                setDuration(e.currentTarget.duration || 180)
              }
              onEnded={() => setIsPlaying(false)}
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlay}
                disabled={!activeAudioSrc}
                className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
                style={{
                  background: "linear-gradient(135deg, #f00a88, #ffc301)",
                  color: "#080809",
                }}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" />
                )}
              </button>
              <div className="flex-1 space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span style={{ color: "#ffffff" }}>
                    {activeDeliverable?.title || "Select a deliverable to review"}
                  </span>
                  <span style={{ color: "#ffc301" }}>
                    {formatTimestampMMSS(currentTime)} /{" "}
                    {formatTimestampMMSS(duration)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, Math.floor(duration))}
                  value={Math.floor(currentTime)}
                  onChange={(e) => handleSeekTo(Number(e.target.value))}
                  className="w-full accent-[#f00a88] cursor-pointer"
                />
              </div>
            </div>

            <form onSubmit={handleAddNote} className="flex gap-2 pt-1">
              <input
                type="text"
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder={`Add studio note at ${formatTimestampMMSS(currentTime)}...`}
                className="cp-input flex-1 rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="cp-btn-portal px-4 py-2 rounded-xl text-[10px] shrink-0 cursor-pointer"
              >
                Pin Note
              </button>
            </form>
          </div>

          {/* Notes List */}
          {visibleNotes.length > 0 ? (
            <div className="space-y-3 max-h-[340px] overflow-y-auto cp-scrollbar pr-1">
              {visibleNotes.map((n) => (
                <div
                  key={n.id}
                  className="p-3.5 rounded-2xl space-y-2"
                  style={{
                    backgroundColor: "rgba(255,255,255,0.03)",
                    border: n.isResolved
                      ? "1px solid rgba(16,185,129,0.25)"
                      : "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSeekTo(n.timestampSeconds)}
                        className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold cursor-pointer"
                        style={{
                          backgroundColor: "rgba(240,10,136,0.16)",
                          color: "#f00a88",
                        }}
                      >
                        {formatTimestampMMSS(n.timestampSeconds)}
                      </button>
                      <span
                        className="text-xs font-bold"
                        style={{ color: "#ffffff" }}
                      >
                        {n.authorName}
                      </span>
                      <span
                        className="text-[10px] uppercase"
                        style={{ color: "rgba(255,255,255,0.45)" }}
                      >
                        {n.authorRole}
                      </span>
                    </div>
                    {n.isResolved && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" /> Resolved
                      </span>
                    )}
                  </div>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: "rgba(255,255,255,0.82)" }}
                  >
                    {n.note}
                  </p>
                  {n.creatorReply && (
                    <p
                      className="text-xs pl-3 border-l-2"
                      style={{
                        borderColor: "#00b0fc",
                        color: "rgba(255,255,255,0.7)",
                      }}
                    >
                      Reply: {n.creatorReply}
                    </p>
                  )}

                  {!n.isResolved && (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={replyTextMap[n.id] ?? ""}
                        onChange={(e) =>
                          setReplyTextMap((prev) => ({
                            ...prev,
                            [n.id]: e.target.value,
                          }))
                        }
                        placeholder="Reply to A&R / Mixing Engineer..."
                        className="cp-input flex-1 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await creatorClient.replyTimestampNote({
                            noteId: n.id,
                            creatorReply: replyTextMap[n.id] || "",
                            isResolved: true,
                          });
                          await loadStudio();
                        }}
                        className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer"
                        style={{
                          backgroundColor: "rgba(16,185,129,0.16)",
                          color: "#34d399",
                        }}
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p
              className="py-6 text-center text-xs"
              style={{ color: "rgba(255,255,255,0.48)" }}
            >
              No timestamped notes pinned yet. Scrub the timeline above to pin a
              mix or master timestamp note.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

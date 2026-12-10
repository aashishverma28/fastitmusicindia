"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  History,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Save,
  Send,
  Upload,
} from "lucide-react";
import { creatorClient } from "@/data/creators/creatorClient";
import {
  downloadTextFile,
  formatShortDate,
  formatTimestampMMSS,
  parseLrcLines,
} from "@/data/creators/formatters";
import type {
  LyricistStudioPayloadDTO,
  LyricWorkDTO,
} from "@/data/creators/types";

const STRUCTURE_TAGS = [
  "[Intro]",
  "[Verse 1]",
  "[Pre-Chorus]",
  "[Chorus]",
  "[Verse 2]",
  "[Bridge]",
  "[Outro]",
];

const SCRIPT_LANGUAGES: ("Assamese" | "Bengali" | "Hindi" | "Romanised")[] = [
  "Assamese",
  "Bengali",
  "Hindi",
  "Romanised",
];

interface LyricistEditorModuleProps {
  onActivity: () => void;
}

export function LyricistEditorModule({
  onActivity,
}: LyricistEditorModuleProps) {
  const [data, setData] = useState<LyricistStudioPayloadDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Active editor fields
  const [selectedWorkId, setSelectedWorkId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [trackId, setTrackId] = useState<string>("");
  const [scriptLanguage, setScriptLanguage] = useState<
    "Assamese" | "Bengali" | "Hindi" | "Romanised"
  >("Assamese");
  const [lyricsUtf8, setLyricsUtf8] = useState("");
  const [lrcContent, setLrcContent] = useState("");
  const [changeSummary, setChangeSummary] = useState("");
  const [saving, setSaving] = useState(false);

  // Synced .LRC preview timer
  const [lrcPlaying, setLrcPlaying] = useState(false);
  const [lrcTime, setLrcTime] = useState(0);

  const applyWorkToEditor = useCallback((work: LyricWorkDTO | null) => {
    if (!work) {
      setSelectedWorkId(null);
      setTitle("");
      setTrackId("");
      setScriptLanguage("Assamese");
      setLyricsUtf8("");
      setLrcContent("");
      setChangeSummary("");
      return;
    }
    setSelectedWorkId(work.id);
    setTitle(work.title);
    setTrackId(work.trackId ? String(work.trackId) : "");
    setScriptLanguage(work.scriptLanguage);
    setLyricsUtf8(work.lyricsUtf8);
    setLrcContent(work.lrcContent);
    setChangeSummary("");
  }, []);

  const loadLyrics = useCallback(
    async (preferWorkId?: number) => {
      try {
        const res = await creatorClient.getLyricistStudio();
        setData(res);
        const target =
          res.works.find((w) => w.id === (preferWorkId ?? selectedWorkId)) ||
          res.works[0] ||
          null;
        if (target) {
          applyWorkToEditor(target);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load Lyricist Studio."
        );
      } finally {
        setLoading(false);
      }
    },
    [applyWorkToEditor, selectedWorkId]
  );

  useEffect(() => {
    loadLyrics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!lrcPlaying) return;
    const id = window.setInterval(() => {
      setLrcTime((prev) => prev + 0.5);
    }, 500);
    return () => window.clearInterval(id);
  }, [lrcPlaying]);

  const parsedLrc = useMemo(() => parseLrcLines(lrcContent), [lrcContent]);
  const maxLrcSeconds = useMemo(
    () =>
      parsedLrc.length > 0
        ? Math.max(30, Math.ceil(parsedLrc[parsedLrc.length - 1].timeSeconds) + 6)
        : 60,
    [parsedLrc]
  );

  const activeLrcIndex = useMemo(() => {
    let idx = -1;
    for (let i = 0; i < parsedLrc.length; i++) {
      if (parsedLrc[i].timeSeconds <= lrcTime) {
        idx = i;
      }
    }
    return idx;
  }, [parsedLrc, lrcTime]);

  const currentWork =
    data?.works.find((w) => w.id === selectedWorkId) || null;

  const handleSave = async (approvalStatus: "draft" | "submitted") => {
    if (!title.trim()) {
      setError("Please enter a song/lyric title before saving.");
      return;
    }
    setError("");
    setFeedback("");
    setSaving(true);
    try {
      const res = await creatorClient.saveLyricWork({
        workId: selectedWorkId ?? undefined,
        trackId: trackId ? Number(trackId) : null,
        title: title.trim(),
        scriptLanguage,
        lyricsUtf8,
        lrcContent,
        changeSummary:
          changeSummary.trim() ||
          (approvalStatus === "submitted"
            ? "Submitted for A&R review"
            : "Saved lyric revision"),
        approvalStatus,
      });
      setFeedback(
        approvalStatus === "submitted"
          ? "Lyrics & .LRC submitted to Fastit Music India A&R."
          : "UTF-8 lyric draft & version snapshot saved."
      );
      await loadLyrics(res.workId);
      onActivity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save lyric work."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLrcFileImport = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setLrcContent(text);
  };

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center">
        <Loader2
          className="w-7 h-7 animate-spin"
          style={{ color: "#00b0fc" }}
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
              backgroundColor: "rgba(0,176,252,0.14)",
              color: "#00b0fc",
            }}
          >
            Lyricist Workspace
          </span>
          <h1
            className="text-2xl md:text-3xl font-display font-black italic tracking-tight"
            style={{ color: "#ffffff" }}
          >
            Multilingual Lyric{" "}
            <span className="cp-gradient-text">Editor &amp; .LRC</span>
          </h1>
          <p
            className="text-sm mt-1"
            style={{ color: "rgba(255,255,255,0.55)" }}
          >
            UTF-8 Assamese (অসমীয়া), Bengali (বাংলা), Devanagari Hindi
            (हिन्दी), Romanised scripts &amp; synced .LRC preview.
          </p>
        </div>

        <button
          type="button"
          onClick={() => applyWorkToEditor(null)}
          className="px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 self-start cursor-pointer"
          style={{
            backgroundColor: "rgba(0,176,252,0.14)",
            border: "1px solid rgba(0,176,252,0.35)",
            color: "#00b0fc",
          }}
        >
          <Plus className="w-4 h-4" />
          <span>New Lyric Sheet</span>
        </button>
      </div>

      {error && <p className="text-sm font-semibold text-red-400">{error}</p>}
      {feedback && (
        <div
          className="p-3.5 rounded-2xl flex items-center gap-2 text-xs"
          style={{
            backgroundColor: "rgba(16,185,129,0.12)",
            color: "#6ee7b7",
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Existing Lyric Works Selector */}
      {data && data.works.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.works.map((w) => {
            const active = w.id === selectedWorkId;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => applyWorkToEditor(w)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: active
                    ? "rgba(0,176,252,0.16)"
                    : "rgba(255,255,255,0.04)",
                  border: active
                    ? "1px solid rgba(0,176,252,0.45)"
                    : "1px solid rgba(255,255,255,0.08)",
                  color: "#ffffff",
                }}
              >
                <FileText className="w-3.5 h-3.5" style={{ color: "#00b0fc" }} />
                <span>{w.title}</span>
                <span
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: "rgba(255,255,255,0.08)",
                    color: "#ffc301",
                  }}
                >
                  {w.scriptLanguage} • v{w.currentVersion}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Editor & Version / Review Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* UTF-8 Multilingual Lyric Editor */}
        <div className="lg:col-span-7 cp-glass rounded-3xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Track / Lyric Title"
              className="cp-input sm:col-span-2 rounded-xl py-2.5 px-3.5 text-sm"
            />
            <select
              value={scriptLanguage}
              onChange={(e) =>
                setScriptLanguage(
                  e.target.value as
                    | "Assamese"
                    | "Bengali"
                    | "Hindi"
                    | "Romanised"
                )
              }
              className="cp-input rounded-xl py-2.5 px-3 text-xs font-bold"
            >
              {SCRIPT_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang} (UTF-8)
                </option>
              ))}
            </select>
          </div>

          {data && data.tracks.length > 0 && (
            <select
              value={trackId}
              onChange={(e) => setTrackId(e.target.value)}
              className="cp-input w-full rounded-xl py-2 px-3 text-xs"
            >
              <option value="">Link to Catalog Track (Optional)</option>
              {data.tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          )}

          {/* Structure Tags */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="text-[10px] font-black uppercase tracking-widest mr-1"
              style={{ color: "rgba(255,255,255,0.45)" }}
            >
              Insert Tag:
            </span>
            {STRUCTURE_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setLyricsUtf8((prev) =>
                    prev ? `${prev.trimEnd()}\n\n${tag}\n` : `${tag}\n`
                  )
                }
                className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer"
                style={{
                  backgroundColor: "rgba(255,255,255,0.06)",
                  color: "#ffc301",
                }}
              >
                {tag}
              </button>
            ))}
          </div>

          <textarea
            rows={12}
            value={lyricsUtf8}
            onChange={(e) => setLyricsUtf8(e.target.value)}
            lang={
              scriptLanguage === "Assamese"
                ? "as"
                : scriptLanguage === "Bengali"
                  ? "bn"
                  : scriptLanguage === "Hindi"
                    ? "hi"
                    : "en"
            }
            placeholder="Write or paste UTF-8 lyrics here (অসমীয়া / বাংলা / हिन्दी / Romanised)..."
            className="cp-input w-full rounded-2xl p-4 text-sm leading-relaxed"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <input
              type="text"
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              placeholder="Revision note (e.g., Updated Chorus hook)"
              className="cp-input rounded-xl py-2.5 px-3 text-xs"
            />
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave("draft")}
                className="px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: "rgba(255,255,255,0.08)",
                  color: "#ffffff",
                }}
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Draft</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave("submitted")}
                className="cp-btn-portal px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit to A&amp;R</span>
              </button>
            </div>
          </div>
        </div>

        {/* Version History + Inline Line Review */}
        <div className="lg:col-span-5 space-y-6">
          {/* Line-by-Line A&R Review */}
          <div className="cp-glass rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2
                className="text-base font-display font-black italic flex items-center gap-2"
                style={{ color: "#ffffff" }}
              >
                <MessageSquare
                  className="w-4 h-4"
                  style={{ color: "#f00a88" }}
                />
                <span>Line-by-Line A&amp;R Review</span>
              </h2>
              {currentWork && (
                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase"
                  style={{
                    backgroundColor:
                      currentWork.approvalStatus === "approved"
                        ? "rgba(16,185,129,0.14)"
                        : "rgba(255,195,1,0.14)",
                    color:
                      currentWork.approvalStatus === "approved"
                        ? "#34d399"
                        : "#ffc301",
                  }}
                >
                  {currentWork.approvalStatus.replace("_", " ")}
                </span>
              )}
            </div>

            {currentWork && currentWork.comments.length > 0 ? (
              <div className="space-y-2.5 max-h-56 overflow-y-auto cp-scrollbar">
                {currentWork.comments.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-2xl space-y-1.5"
                    style={{ backgroundColor: "rgba(255,255,255,0.03)" }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-mono font-bold"
                        style={{ color: "#00b0fc" }}
                      >
                        Line {c.lineNumber} • {c.reviewerName}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await creatorClient.resolveLyricComment(
                            c.id,
                            c.status === "open" ? "resolved" : "open"
                          );
                          await loadLyrics(currentWork.id);
                        }}
                        className="text-[10px] font-black uppercase px-2 py-0.5 rounded cursor-pointer"
                        style={{
                          backgroundColor:
                            c.status === "resolved"
                              ? "rgba(16,185,129,0.14)"
                              : "rgba(240,10,136,0.14)",
                          color:
                            c.status === "resolved" ? "#34d399" : "#f00a88",
                        }}
                      >
                        {c.status}
                      </button>
                    </div>
                    {c.lineExcerpt && (
                      <p
                        className="text-[11px] italic"
                        style={{ color: "rgba(255,255,255,0.52)" }}
                      >
                        &ldquo;{c.lineExcerpt}&rdquo;
                      </p>
                    )}
                    <p className="text-xs" style={{ color: "#ffffff" }}>
                      {c.comment}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p
                className="py-4 text-center text-xs"
                style={{ color: "rgba(255,255,255,0.48)" }}
              >
                No inline A&amp;R lyric feedback comments yet.
              </p>
            )}
          </div>

          {/* Version History */}
          <div className="cp-glass rounded-3xl p-6 space-y-3">
            <h2
              className="text-base font-display font-black italic flex items-center gap-2"
              style={{ color: "#ffffff" }}
            >
              <History className="w-4 h-4" style={{ color: "#ffc301" }} />
              <span>Version History</span>
            </h2>
            {currentWork && currentWork.versions.length > 0 ? (
              <div className="space-y-2 max-h-52 overflow-y-auto cp-scrollbar">
                {currentWork.versions.map((ver) => (
                  <div
                    key={ver.id}
                    className="p-3 rounded-xl flex items-center justify-between gap-2"
                    style={{ backgroundColor: "rgba(255,255,255,0.03)" }}
                  >
                    <div className="min-w-0">
                      <p
                        className="text-xs font-bold"
                        style={{ color: "#ffffff" }}
                      >
                        v{ver.versionNumber} —{" "}
                        {ver.changeSummary || "Snapshot"}
                      </p>
                      <p
                        className="text-[10px] font-mono"
                        style={{ color: "rgba(255,255,255,0.45)" }}
                      >
                        {formatShortDate(ver.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLyricsUtf8(ver.lyricsUtf8);
                        setLrcContent(ver.lrcContent);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: "rgba(0,176,252,0.14)",
                        color: "#00b0fc",
                      }}
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p
                className="py-4 text-center text-xs"
                style={{ color: "rgba(255,255,255,0.48)" }}
              >
                Save a draft to create your first version snapshot.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Synced Lyrics (.LRC) Editor & DSP Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 cp-glass rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className="text-base font-display font-black italic"
              style={{ color: "#ffffff" }}
            >
              Synced Lyrics (.LRC) Source
            </h2>
            <div className="flex items-center gap-2">
              <label
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer"
                style={{
                  backgroundColor: "rgba(255,255,255,0.07)",
                  color: "#ffffff",
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import .LRC</span>
                <input
                  type="file"
                  accept=".lrc,.txt"
                  onChange={handleLrcFileImport}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                disabled={!lrcContent.trim()}
                onClick={() =>
                  downloadTextFile(
                    `${(title || "lyrics").replace(/\s+/g, "-")}.lrc`,
                    lrcContent
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                style={{
                  backgroundColor: "rgba(0,176,252,0.14)",
                  color: "#00b0fc",
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export .LRC</span>
              </button>
            </div>
          </div>

          <textarea
            rows={8}
            value={lrcContent}
            onChange={(e) => setLrcContent(e.target.value)}
            placeholder={`[00:12.40] লুইতৰ পাৰৰে সন্ধিয়া...\n[00:18.90] সোণালী সপোন ভাঁহে আকাশত...`}
            className="cp-input w-full rounded-2xl p-3.5 text-xs font-mono leading-relaxed"
          />
        </div>

        {/* Live Spotify / Apple Music / Reels Time-Sync Preview */}
        <div className="lg:col-span-6 cp-glass rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                className="text-base font-display font-black italic"
                style={{ color: "#ffffff" }}
              >
                DSP Sync Preview
              </h2>
              <p
                className="text-[11px]"
                style={{ color: "rgba(255,255,255,0.5)" }}
              >
                Spotify, Apple Music &amp; Instagram Reels timing simulation
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLrcPlaying((v) => !v)}
              disabled={parsedLrc.length === 0}
              className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40 cursor-pointer"
              style={{
                background: "linear-gradient(135deg, #f00a88, #ffc301)",
                color: "#080809",
              }}
            >
              {lrcPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span
              className="text-xs font-mono w-12"
              style={{ color: "#ffc301" }}
            >
              {formatTimestampMMSS(lrcTime)}
            </span>
            <input
              type="range"
              min={0}
              max={maxLrcSeconds}
              step={0.5}
              value={lrcTime}
              onChange={(e) => setLrcTime(Number(e.target.value))}
              className="flex-1 accent-[#00b0fc] cursor-pointer"
            />
          </div>

          <div
            className="p-4 rounded-2xl h-48 overflow-y-auto cp-scrollbar space-y-2"
            style={{ backgroundColor: "rgba(8,8,9,0.65)" }}
          >
            {parsedLrc.length > 0 ? (
              parsedLrc.map((line, i) => {
                const isActive = i === activeLrcIndex;
                return (
                  <button
                    key={`${line.timeTag}-${i}`}
                    type="button"
                    onClick={() => setLrcTime(line.timeSeconds)}
                    className="w-full text-left px-3 py-1.5 rounded-lg transition-all block cursor-pointer"
                    style={{
                      backgroundColor: isActive
                        ? "rgba(240,10,136,0.16)"
                        : "transparent",
                      color: isActive
                        ? "#ffffff"
                        : "rgba(255,255,255,0.42)",
                      fontWeight: isActive ? 800 : 500,
                      fontSize: isActive ? "15px" : "13px",
                    }}
                  >
                    <span
                      className="text-[10px] font-mono mr-2"
                      style={{ color: isActive ? "#ffc301" : "inherit" }}
                    >
                      {line.timeTag}
                    </span>
                    <span>{line.text}</span>
                  </button>
                );
              })
            ) : (
              <p
                className="py-12 text-center text-xs"
                style={{ color: "rgba(255,255,255,0.45)" }}
              >
                Add or import `[mm:ss.xx]` lines on the left to preview live
                karaoke lyric sync.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

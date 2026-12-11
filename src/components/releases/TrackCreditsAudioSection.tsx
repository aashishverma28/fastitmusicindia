"use client";

import type { Dispatch, SetStateAction } from "react";
import { Check, FileAudio, Loader2, Plus, Trash2 } from "lucide-react";
import { uploadFile } from "@/lib/supabase";
import {
  createEmptyTrack,
  extractAudioDuration,
  formatDuration,
  formatFileSizeMb,
  isWavAudioUrl,
  ReleaseTrackForm,
  validateWavFile,
} from "@/lib/release-form";

interface TrackCreditsAudioSectionProps {
  tracks: ReleaseTrackForm[];
  releaseTitle: string;
  isMultiTrack: boolean;
  uploadingField: string | null;
  onTracksChange: Dispatch<SetStateAction<ReleaseTrackForm[]>>;
  onUploadingChange: (field: string | null) => void;
  onError: (message: string) => void;
  variant?: "wizard" | "modal";
  idPrefix?: string;
}

/**
 * Shared track credits and .wav upload section reused across Artist and Label release forms.
 */
export default function TrackCreditsAudioSection({
  tracks,
  releaseTitle,
  isMultiTrack,
  uploadingField,
  onTracksChange,
  onUploadingChange,
  onError,
  variant = "wizard",
  idPrefix = "release",
}: TrackCreditsAudioSectionProps) {
  const isModal = variant === "modal";

  const updateTrack = (index: number, field: keyof ReleaseTrackForm, value: string | number) => {
    onTracksChange((prev) => prev.map((track, i) => (i === index ? { ...track, [field]: value } : track)));
  };

  const addTrack = () => {
    onTracksChange((prev) => [...prev, createEmptyTrack(prev.length + 1)]);
  };

  const removeTrack = (index: number) => {
    onTracksChange((prev) => {
      if (prev.length <= 1) return prev;
      return prev
        .filter((_, i) => i !== index)
        .map((track, idx) => ({ ...track, trackNumber: idx + 1 }));
    });
  };

  const handleWavUpload = async (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateWavFile(file);
    if (validationError) {
      onError(validationError);
      e.target.value = "";
      return;
    }

    const uploadKey = `track-${index}`;
    onError("");
    onUploadingChange(uploadKey);

    try {
      const [duration, url] = await Promise.all([
        extractAudioDuration(file),
        uploadFile(file, "releases", "audio"),
      ]);

      onTracksChange((prev) =>
        prev.map((track, i) =>
          i === index
            ? {
                ...track,
                audioFileUrl: url,
                duration,
                fileName: `${file.name} (${formatFileSizeMb(file.size)})`,
              }
            : track
        )
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload error";
      onError(`Audio upload failed: ${message}`);
    } finally {
      onUploadingChange(null);
      e.target.value = "";
    }
  };

  const cardClass = isModal
    ? "p-4 rounded-2xl bg-[var(--background)] border border-[var(--glass-border)] space-y-3"
    : "p-6 md:p-8 rounded-3xl bg-black/30 border border-white/10 space-y-6";

  const labelClass = isModal
    ? "text-[9px] font-bold text-[var(--foreground)]/50"
    : "text-[10px] font-black uppercase tracking-widest text-white/40";

  const inputClass = isModal
    ? "w-full bg-[var(--card-bg)] border border-[var(--glass-border)] rounded-xl py-2 px-3 text-[var(--foreground)] text-xs outline-none focus:border-primary/40"
    : "w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white text-sm focus:border-primary/50 outline-none placeholder:text-white/15";

  return (
    <div className={isModal ? "space-y-4 pt-2 border-t border-[var(--glass-border)]" : "space-y-8"}>
      {isModal ? (
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-black uppercase tracking-widest text-primary">
            Tracks, Artist Credits & .wav Audio (Max 50MB)
          </label>
          {isMultiTrack && (
            <button
              type="button"
              onClick={addTrack}
              className="px-3 py-1.5 rounded-lg bg-primary/15 text-primary text-[10px] font-black uppercase tracking-widest hover:bg-primary hover:text-black transition-all flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Track
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-white italic">Artists, Credits & Audio</h2>
            <p className="text-white/40 text-sm font-sans underline decoration-primary/30 underline-offset-4">
              Add artist names, songwriter/producer credits, and upload master audio in .wav format (max 50MB).
            </p>
          </div>

          {isMultiTrack && (
            <button
              type="button"
              onClick={addTrack}
              className="px-5 py-3 rounded-xl bg-primary/15 border border-primary/40 text-primary font-black text-xs uppercase tracking-widest hover:bg-primary hover:text-black transition-all flex items-center gap-2 self-start"
            >
              <Plus className="w-4 h-4" /> Add Track
            </button>
          )}
        </div>
      )}

      <div className={isModal ? "space-y-4" : "space-y-6"}>
        {tracks.map((track, index) => {
          const uploadInputId = `${idPrefix}-wav-${index}`;
          const isUploadingThisTrack = uploadingField === `track-${index}`;
          const hasValidWav = isWavAudioUrl(track.audioFileUrl);

          return (
            <div key={`${idPrefix}-track-${track.id || index}`} className={cardClass}>
              <div
                className={
                  isModal
                    ? "flex items-center justify-between"
                    : "flex items-center justify-between border-b border-white/5 pb-4"
                }
              >
                <div className="flex items-center gap-3">
                  {!isModal && (
                    <div className="w-8 h-8 rounded-lg bg-primary/20 text-primary flex items-center justify-center font-black text-xs">
                      {index + 1}
                    </div>
                  )}
                  <h3 className={isModal ? "text-xs font-black text-[var(--foreground)]" : "text-base font-black text-white"}>
                    {isMultiTrack ? `Track ${index + 1}` : releaseTitle || "Main Track"}
                  </h3>
                </div>

                {isMultiTrack && tracks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTrack(index)}
                    className={
                      isModal
                        ? "p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all"
                        : "p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-all"
                    }
                    title="Remove Track"
                  >
                    <Trash2 className={isModal ? "w-3.5 h-3.5" : "w-4 h-4"} />
                  </button>
                )}
              </div>

              <div className={isModal ? "space-y-3" : "grid grid-cols-1 md:grid-cols-2 gap-5"}>
                {isMultiTrack && (
                  <div className={isModal ? "space-y-1" : "md:col-span-2 space-y-2"}>
                    <label className={labelClass}>Track Title *</label>
                    <input
                      type="text"
                      placeholder={`e.g. Track ${index + 1} Title`}
                      className={inputClass}
                      value={track.title}
                      onChange={(e) => updateTrack(index, "title", e.target.value)}
                    />
                  </div>
                )}

                <div className={isModal ? "space-y-1" : "md:col-span-2 space-y-2"}>
                  <label className={labelClass}>Artist Name(s) *</label>
                  <input
                    type="text"
                    placeholder="e.g. Primary Artist, Featured Artist"
                    className={inputClass}
                    value={track.featuredArtists}
                    onChange={(e) => updateTrack(index, "featuredArtists", e.target.value)}
                  />
                </div>

                <div className={isModal ? "grid grid-cols-1 sm:grid-cols-2 gap-3" : "contents"}>
                  <div className={isModal ? "space-y-1" : "space-y-2"}>
                    <label className={labelClass}>Writer / Lyricist *</label>
                    <input
                      type="text"
                      placeholder="Songwriter / Lyricist full name"
                      className={inputClass}
                      value={track.lyricist}
                      onChange={(e) => updateTrack(index, "lyricist", e.target.value)}
                    />
                  </div>

                  <div className={isModal ? "space-y-1" : "space-y-2"}>
                    <label className={labelClass}>Music Producer *</label>
                    <input
                      type="text"
                      placeholder="Music producer full name"
                      className={inputClass}
                      value={track.producer}
                      onChange={(e) => updateTrack(index, "producer", e.target.value)}
                    />
                  </div>

                  <div className={isModal ? "space-y-1" : "space-y-2"}>
                    <label className={labelClass}>Composer (Optional)</label>
                    <input
                      type="text"
                      placeholder="Music composer name"
                      className={inputClass}
                      value={track.composer}
                      onChange={(e) => updateTrack(index, "composer", e.target.value)}
                    />
                  </div>

                  <div className={isModal ? "space-y-1" : "space-y-2"}>
                    <label className={labelClass}>Mixing Engineer (Optional)</label>
                    <input
                      type="text"
                      placeholder="Mixing engineer name"
                      className={inputClass}
                      value={track.mixer}
                      onChange={(e) => updateTrack(index, "mixer", e.target.value)}
                    />
                  </div>

                  <div className={isModal ? "sm:col-span-2 space-y-1" : "md:col-span-2 space-y-2"}>
                    <label className={labelClass}>Mastering Engineer (Optional)</label>
                    <input
                      type="text"
                      placeholder="Mastering engineer name"
                      className={inputClass}
                      value={track.master}
                      onChange={(e) => updateTrack(index, "master", e.target.value)}
                    />
                  </div>
                </div>

                {/* .wav Audio Upload */}
                <div className={isModal ? "space-y-2 pt-1" : "md:col-span-2 space-y-3 pt-2"}>
                  <div className="flex items-center justify-between">
                    <label
                      className={
                        isModal
                          ? "text-[9px] font-black uppercase tracking-widest text-primary"
                          : "text-[10px] font-black uppercase tracking-widest text-primary"
                      }
                    >
                      Master Audio (.wav only, Max 50MB) *
                    </label>
                    {track.duration > 0 && (
                      <span
                        className={
                          isModal
                            ? "text-[10px] font-mono text-[var(--foreground)]/50"
                            : "text-[10px] font-bold text-white/50"
                        }
                      >
                        Duration: {formatDuration(track.duration)}
                      </span>
                    )}
                  </div>

                  <input
                    type="file"
                    id={uploadInputId}
                    className="hidden"
                    accept=".wav,audio/wav,audio/x-wav"
                    onChange={(e) => handleWavUpload(e, index)}
                    disabled={!!uploadingField}
                  />

                  {isModal ? (
                    <label
                      htmlFor={uploadInputId}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-dashed border-[var(--glass-border)] hover:border-primary/50 cursor-pointer transition-all"
                    >
                      <div className="flex items-center gap-2 text-xs text-[var(--foreground)]/80">
                        {isUploadingThisTrack ? (
                          <Loader2 className="w-4 h-4 text-primary animate-spin" />
                        ) : (
                          <FileAudio className="w-4 h-4 text-primary" />
                        )}
                        <span>
                          {isUploadingThisTrack
                            ? "Uploading .wav..."
                            : track.fileName ||
                              (hasValidWav ? "WAV Audio Ready (Replace)" : "Upload .wav File")}
                        </span>
                      </div>
                      <span className="text-[10px] font-black uppercase text-primary">Browse</span>
                    </label>
                  ) : (
                    <label
                      htmlFor={uploadInputId}
                      className={`flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl border-2 border-dashed cursor-pointer transition-all ${
                        hasValidWav
                          ? "border-green-500/40 bg-green-500/5"
                          : "border-white/10 hover:border-primary/40 bg-black/30"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center">
                          {isUploadingThisTrack ? (
                            <Loader2 className="w-5 h-5 text-primary animate-spin" />
                          ) : hasValidWav ? (
                            <Check className="w-5 h-5 text-green-500" />
                          ) : (
                            <FileAudio className="w-5 h-5 text-primary" />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-black text-white uppercase tracking-wider">
                            {isUploadingThisTrack
                              ? "Uploading .wav Audio..."
                              : hasValidWav
                              ? track.fileName || "WAV Audio Uploaded"
                              : "Select .wav Audio File"}
                          </p>
                          <p className="text-[11px] text-white/40 mt-0.5">
                            Uncompressed WAV format only — maximum 50MB per track
                          </p>
                        </div>
                      </div>

                      <span className="px-4 py-2 rounded-xl bg-white/10 text-white text-[10px] font-black uppercase tracking-widest">
                        {hasValidWav ? "Replace WAV" : "Browse WAV"}
                      </span>
                    </label>
                  )}

                  {hasValidWav && (
                    <audio controls src={track.audioFileUrl} className="w-full h-9 mt-1 rounded-lg" />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

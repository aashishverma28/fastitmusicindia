/**
 * Shared types, limits, and audio validation utilities for Artist release forms.
 */

export const MAX_WAV_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB
export const MAX_ARTWORK_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

const ALLOWED_WAV_MIME_TYPES = new Set([
  "",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/vnd.wave",
]);

export interface ReleaseTrackForm {
  id?: string;
  trackNumber: number;
  title: string;
  featuredArtists: string;
  lyricist: string;
  composer: string;
  producer: string;
  mixer: string;
  master: string;
  audioFileUrl: string;
  duration: number;
  fileName?: string;
}

export function createEmptyTrack(trackNumber: number, defaultTitle = ""): ReleaseTrackForm {
  return {
    trackNumber,
    title: defaultTitle,
    featuredArtists: "",
    lyricist: "",
    composer: "",
    producer: "",
    mixer: "",
    master: "",
    audioFileUrl: "",
    duration: 0,
    fileName: "",
  };
}

/**
 * Validates that an uploaded audio file is a .wav file within the 50MB limit.
 */
export function validateWavFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const lowerMime = (file.type || "").toLowerCase();

  if (!lowerName.endsWith(".wav") || !ALLOWED_WAV_MIME_TYPES.has(lowerMime)) {
    return "Only .wav audio files are allowed.";
  }

  if (file.size > MAX_WAV_FILE_SIZE_BYTES) {
    return "Audio file exceeds the 50MB maximum limit.";
  }

  return null;
}

/**
 * Extracts rounded audio duration in seconds from a browser File using HTMLAudioElement.
 */
export function extractAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;

    const finish = (seconds: number) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      resolve(seconds);
    };

    const timer = setTimeout(() => finish(0), 5000);

    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      clearTimeout(timer);
      const duration = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
      finish(duration);
    };
    audio.onerror = () => {
      clearTimeout(timer);
      finish(0);
    };
    audio.src = objectUrl;
  });
}

/**
 * Formats seconds cleanly as mm:ss.
 */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Formats byte size cleanly in MB.
 */
export function formatFileSizeMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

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

export const EXTERNAL_SMARTLINK_BASE_URL = "https://smartlink.fastitmusic.in";
export const EXTERNAL_SMARTLINK_CREATE_URL = "https://smartlink.fastitmusic.in/dashboard/new";

const ALLOWED_SMARTLINK_HOSTS = new Set([
  "smartlink.fastitmusic.in",
  "fastit.link",
]);

/**
 * Validates that an external Smartlink URL uses HTTPS on Fastit's smartlink domain.
 */
export function isValidExternalSmartlinkUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "https:" && ALLOWED_SMARTLINK_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Checks whether a persisted audio URL points to a .wav master file.
 */
export function isWavAudioUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== "string") return false;
  return url.split("?")[0].split("#")[0].trim().toLowerCase().endsWith(".wav");
}

/**
 * Validates all tracks for required title (when multi-track), artist names, credits, and .wav audio.
 */
export function validateTrackFormList(
  tracks: ReleaseTrackForm[],
  isMultiTrack: boolean,
  fallbackTitle: string
): string | null {
  if (tracks.length === 0) {
    return "At least one track is required.";
  }

  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    const label = isMultiTrack ? `Track ${i + 1}` : "Track";
    const resolvedTitle = isMultiTrack ? track.title.trim() : fallbackTitle.trim();

    if (!resolvedTitle) {
      return `${label}: Track Title is required.`;
    }
    if (!track.featuredArtists.trim()) {
      return `${label}: Artist Name(s) are required.`;
    }
    if (!track.lyricist.trim()) {
      return `${label}: Writer / Lyricist credit is required.`;
    }
    if (!track.producer.trim()) {
      return `${label}: Music Producer credit is required.`;
    }
    if (!isWavAudioUrl(track.audioFileUrl)) {
      return `${label}: Please upload the master audio in .wav format (max 50MB).`;
    }
  }

  return null;
}

export interface EditableReleaseFormState {
  id: string;
  title: string;
  type: string;
  albumTitle: string;
  genre: string;
  subGenre: string;
  language: string;
  releaseDate: string;
  copyrightHolder: string;
  pLine: string;
  copyrightYear: number;
  isExplicit: boolean;
  artworkUrl: string;
  tracks: ReleaseTrackForm[];
}

export interface EditableTrackInput {
  id?: string;
  trackNumber?: number;
  title?: string;
  featuredArtists?: string | null;
  lyricist?: string | null;
  composer?: string | null;
  producer?: string | null;
  mixer?: string | null;
  master?: string | null;
  audioFileUrl?: string | null;
  duration?: number | null;
}

export interface EditableReleaseInput {
  id: string;
  title?: string;
  type?: string;
  albumTitle?: string | null;
  genre?: string;
  subGenre?: string | null;
  language?: string;
  releaseDate?: string | Date;
  copyrightHolder?: string;
  pLine?: string | null;
  copyrightYear?: number;
  isExplicit?: boolean;
  coverArtUrl?: string | null;
  tracks?: EditableTrackInput[];
}

/**
 * Maps an API release record into editable modal state with normalized track entries.
 */
export function createEditableReleaseState(rel: EditableReleaseInput): EditableReleaseFormState {
  const initialTracks: ReleaseTrackForm[] =
    Array.isArray(rel.tracks) && rel.tracks.length > 0
      ? rel.tracks.map((t, idx) => ({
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

  return {
    id: rel.id,
    title: rel.title || "",
    type: rel.type || "Single",
    albumTitle: rel.albumTitle || "",
    genre: rel.genre || "",
    subGenre: rel.subGenre || "",
    language: rel.language || "",
    releaseDate: rel.releaseDate ? new Date(rel.releaseDate).toISOString().split("T")[0] : "",
    copyrightHolder: rel.copyrightHolder || "",
    pLine: rel.pLine || "",
    copyrightYear: rel.copyrightYear || new Date().getFullYear(),
    isExplicit: Boolean(rel.isExplicit),
    artworkUrl: rel.coverArtUrl || "",
    tracks: initialTracks,
  };
}

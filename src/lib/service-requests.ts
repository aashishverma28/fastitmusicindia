/**
 * Shared types, status metadata, and URL/handle validators for Artist & Label linking services.
 */

export type ServiceRequestTypeValue = "INSTAGRAM_REEL_LINK" | "DSP_ARTIST_LINK";
export type ServiceRequestStatusValue = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "REJECTED";

export const VALID_SERVICE_TYPES: readonly ServiceRequestTypeValue[] = [
  "INSTAGRAM_REEL_LINK",
  "DSP_ARTIST_LINK",
];

export const VALID_SERVICE_STATUSES: readonly ServiceRequestStatusValue[] = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
];

export const SERVICE_TYPE_META: Record<
  ServiceRequestTypeValue,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  INSTAGRAM_REEL_LINK: {
    label: "Instagram Reel Audio Linking",
    shortLabel: "Instagram Reel Audio",
    description:
      "Link an artist's releases and Reel audio tracks directly to their official Instagram profile.",
    badgeClass: "bg-pink-500/15 text-pink-300 border-pink-500/30",
  },
  DSP_ARTIST_LINK: {
    label: "Spotify & Apple Music Artist Linking",
    shortLabel: "Spotify / Apple Music",
    description:
      "Map an artist's catalog cleanly to their official Spotify and/or Apple Music artist profiles.",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
};

export const SERVICE_STATUS_META: Record<
  ServiceRequestStatusValue,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: "Pending Review",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  IN_PROGRESS: {
    label: "In Progress",
    badgeClass: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  },
  COMPLETED: {
    label: "Completed",
    badgeClass: "bg-green-500/15 text-green-300 border-green-500/30",
  },
  REJECTED: {
    label: "Rejected",
    badgeClass: "bg-red-500/15 text-red-400 border-red-500/30",
  },
};

export function normalizeText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeInstagramHandle(value: unknown): string | null {
  const clean = normalizeText(value);
  if (!clean) return null;
  const stripped = clean.replace(/^@+/, "");
  return stripped.length > 0 ? `@${stripped}` : null;
}

export function parseHttpUrl(raw: unknown): URL | null {
  const clean = normalizeText(raw);
  if (!clean) return null;
  try {
    const url = new URL(clean);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

export function isValidInstagramProfileUrl(raw: unknown): boolean {
  const parsed = parseHttpUrl(raw);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  return host === "instagram.com" || host.endsWith(".instagram.com") || host === "instagr.am";
}

export function isValidSpotifyArtistInput(raw: unknown): boolean {
  const clean = normalizeText(raw);
  if (!clean) return false;
  if (/^spotify:artist:[A-Za-z0-9]+$/.test(clean)) return true;
  const parsed = parseHttpUrl(clean);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  return host === "open.spotify.com" || host === "spotify.com" || host.endsWith(".spotify.com");
}

export function isValidAppleMusicArtistUrl(raw: unknown): boolean {
  const parsed = parseHttpUrl(raw);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  return host === "music.apple.com" || host.endsWith(".music.apple.com");
}

export function buildServiceStatusNotification(
  status: ServiceRequestStatusValue,
  serviceType: ServiceRequestTypeValue,
  artistName: string,
  platforms: string,
  adminNotes: string | null
) {
  const serviceTitle =
    serviceType === "INSTAGRAM_REEL_LINK" ? "Instagram Reel Audio" : platforms || "DSP Artist Profile";
  const noteSuffix = adminNotes ? ` Note: ${adminNotes}` : "";

  switch (status) {
    case "IN_PROGRESS":
      return {
        type: "INFO",
        title: `${serviceTitle} Link In Progress`,
        message: `Our distribution team is currently linking ${artistName} on ${platforms}.${noteSuffix}`,
      };
    case "COMPLETED":
      return {
        type: "APPROVAL",
        title: `${serviceTitle} Profile Linked`,
        message: `${artistName} has been successfully linked on ${platforms}.${noteSuffix}`,
      };
    case "REJECTED":
      return {
        type: "REJECTION",
        title: `${serviceTitle} Link Update Needed`,
        message: `Your linking request for ${artistName} (${platforms}) could not be completed.${noteSuffix}`,
      };
    default:
      return {
        type: "INFO",
        title: `${serviceTitle} Request Updated`,
        message: `Status for ${artistName} (${platforms}) changed to Pending.${noteSuffix}`,
      };
  }
}

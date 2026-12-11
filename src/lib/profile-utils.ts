/**
 * Shared profile sanitization, masking, and event utilities for Artist & Label portals.
 */

export const PROFILE_UPDATED_EVENT = "fastit:profile-updated";
export const MAX_PROFILE_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeRequiredString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeOptionalYear(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  const currentYear = new Date().getFullYear() + 1;
  if (!Number.isInteger(parsed) || parsed < 1900 || parsed > currentYear) {
    return null;
  }
  return parsed;
}

/**
 * Masks sensitive KYC or banking identifiers while preserving the trailing 4 characters.
 */
export function maskIdentifier(value: string | null | undefined, visibleTrailing = 4): string | null {
  if (!value) return null;
  const clean = value.trim();
  if (!clean) return null;
  if (clean.length <= visibleTrailing) {
    return "*".repeat(clean.length);
  }
  return `${"*".repeat(Math.max(4, clean.length - visibleTrailing))}${clean.slice(-visibleTrailing)}`;
}

/**
 * Notifies mounted dashboard header profile menus to refresh displayed identity/avatar.
 */
export function notifyProfileUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
  }
}

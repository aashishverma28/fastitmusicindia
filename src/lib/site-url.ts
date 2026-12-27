export const CANONICAL_SITE_URL = "https://fastitmusic.in";

const PLATFORM_DEPLOY_HOST_SUFFIXES = [".onrender.com", ".vercel.app"];

function isAllowedPublicOrigin(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    if (PLATFORM_DEPLOY_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
      return null;
    }

    if (
      process.env.NODE_ENV === "production" &&
      (host === "localhost" || host === "127.0.0.1")
    ) {
      return null;
    }

    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Returns the canonical public website origin (`https://fastitmusic.in` in production),
 * rejecting hosting-platform preview/default domains such as `*.onrender.com` or `*.vercel.app`.
 */
export function getPublicSiteUrl(): string {
  const candidates = [process.env.NEXT_PUBLIC_SITE_URL, process.env.NEXTAUTH_URL];
  for (const candidate of candidates) {
    const validOrigin = isAllowedPublicOrigin(candidate);
    if (validOrigin) {
      return validOrigin;
    }
  }
  return CANONICAL_SITE_URL;
}

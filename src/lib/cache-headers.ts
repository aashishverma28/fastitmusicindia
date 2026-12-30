/**
 * Centralized Cache-Control header policies tuned to keep cumulative cached egress
 * under 5 GB while maintaining fast browser/CDN reuse for public static and dynamic assets.
 */

export const CACHE_CONTROL_POLICIES = {
  /** 30 min browser cache + 1 hour shared CDN cache for mutable raster images & portraits. */
  publicStaticImage: "public, max-age=1800, s-maxage=3600, stale-while-revalidate=1800",

  /** 1 hour browser cache + 4 hour shared CDN cache for small brand vectors & icons. */
  publicVectorIcon: "public, max-age=3600, s-maxage=14400, stale-while-revalidate=3600",

  /** 15 min browser cache + 30 min shared CDN cache for large audio/video payloads. */
  publicLargeMedia: "public, max-age=900, s-maxage=1800",

  /** 5 min browser cache + 30 min shared CDN cache for public marketing pages. */
  publicPage: "public, max-age=300, s-maxage=1800, stale-while-revalidate=3600",

  /** 1 min browser cache + 5 min shared CDN cache for public read-only API endpoints. */
  publicDynamicApi: "public, max-age=60, s-maxage=300, stale-while-revalidate=600",

  /** Strict no-store cache control for authenticated portals, admin/staff routes, and private APIs. */
  privateNoStore: "private, no-store, no-cache, must-revalidate, max-age=0",
} as const;

/** Storage object cache TTL (in seconds) passed when uploading new assets to Supabase Storage. */
export const SUPABASE_UPLOAD_CACHE_CONTROL_SECONDS = "1800";

/** Helper returning standard headers object for public dynamic NextResponse.json calls. */
export function getPublicApiHeaders(): HeadersInit {
  return {
    "Cache-Control": CACHE_CONTROL_POLICIES.publicDynamicApi,
  };
}

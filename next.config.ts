import type { NextConfig } from "next";
import { CACHE_CONTROL_POLICIES } from "./src/lib/cache-headers";

const PUBLIC_PAGE_PATHS = [
  "/",
  "/about",
  "/services",
  "/pricing",
  "/faq",
  "/contact",
  "/apply",
  "/apply/artist",
  "/apply/label",
  "/apply/status",
  "/artists",
  "/artists/:slug*",
  "/releases",
  "/releases/:slug*",
  "/blog",
  "/blog/:slug*",
  "/team/:slug*",
  "/privacy",
  "/terms",
  "/career",
];

const PUBLIC_API_PATHS = [
  "/api/artists/public",
  "/api/artists/public/:path*",
  "/api/releases/public",
  "/api/releases/public/:path*",
  "/api/stats/public",
  "/api/jobs/public",
];

const PRIVATE_NO_STORE_PATHS = [
  "/dashboard/:path*",
  "/sysadmin/:path*",
  "/staff/:path*",
  "/creators/:path*",
  "/login",
  "/forgot-password",
  "/onboarding",
  "/api/admin/:path*",
  "/api/artist/:path*",
  "/api/artists/manage/:path*",
  "/api/auth/:path*",
  "/api/applications/:path*",
  "/api/creators/:path*",
  "/api/label/:path*",
  "/api/notifications/:path*",
  "/api/payments/:path*",
  "/api/releases/manage/:path*",
  "/api/releases/:id/smartlink",
  "/api/services/:path*",
  "/api/support/:path*",
  "/api/user/:path*",
];

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 3600,
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [32, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "i.ibb.co",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.image2url.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "qlmugfahzxydnteboove.supabase.co",
        port: "",
        pathname: "/**",
      },
    ],
  },
  async headers() {
    return [
      ...PUBLIC_PAGE_PATHS.map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value: CACHE_CONTROL_POLICIES.publicPage,
          },
        ],
      })),
      {
        source: "/icons/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: CACHE_CONTROL_POLICIES.publicVectorIcon,
          },
        ],
      },
      {
        source: "/dsp/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: CACHE_CONTROL_POLICIES.publicVectorIcon,
          },
        ],
      },
      {
        source: "/social/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: CACHE_CONTROL_POLICIES.publicVectorIcon,
          },
        ],
      },
      {
        source: "/:asset(.*\\.(?:svg|ico))",
        headers: [
          {
            key: "Cache-Control",
            value: CACHE_CONTROL_POLICIES.publicVectorIcon,
          },
        ],
      },
      {
        source: "/:asset(.*\\.(?:png|jpg|jpeg|webp|avif))",
        headers: [
          {
            key: "Cache-Control",
            value: CACHE_CONTROL_POLICIES.publicStaticImage,
          },
        ],
      },
      {
        source: "/:asset(.*\\.(?:mp3|wav|mp4|webm|ogg))",
        headers: [
          {
            key: "Cache-Control",
            value: CACHE_CONTROL_POLICIES.publicLargeMedia,
          },
        ],
      },
      ...PUBLIC_API_PATHS.map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value: CACHE_CONTROL_POLICIES.publicDynamicApi,
          },
        ],
      })),
      ...PRIVATE_NO_STORE_PATHS.map((source) => ({
        source,
        headers: [
          {
            key: "Cache-Control",
            value: CACHE_CONTROL_POLICIES.privateNoStore,
          },
        ],
      })),
    ];
  },
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;

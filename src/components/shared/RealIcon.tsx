import React from "react";

export const REAL_ICON_PATHS = {
  // Music, studio & about pillars
  "talent-scouting": "/icons/about/talent-scouting.png",
  production: "/icons/about/production.png",
  distribution: "/icons/about/distribution.png",
  "digital-branding": "/icons/about/digital-branding.png",
  headphones: "/icons/headphones.png",
  disc: "/icons/disc.png",
  music: "/icons/music.png",
  mic: "/icons/mic.png",
  video: "/icons/video.png",
  sliders: "/icons/sliders.png",

  // Growth, analytics & business
  home: "/icons/home.png",
  globe: "/icons/globe.png",
  rocket: "/icons/rocket.png",
  link: "/icons/link.png",
  sparkles: "/icons/sparkles.png",
  crown: "/icons/crown.png",
  trophy: "/icons/trophy.png",
  chart: "/icons/chart.png",
  payout: "/icons/payout.png",
  label: "/icons/label.png",
  briefcase: "/icons/briefcase.png",
  shield: "/icons/shield.png",
  key: "/icons/key.png",
  zap: "/icons/zap.png",
  star: "/icons/star.png",

  // Account, support & workflow
  user: "/icons/user.png",
  users: "/icons/users.png",
  file: "/icons/file.png",
  calendar: "/icons/calendar.png",
  settings: "/icons/settings.png",
  bell: "/icons/bell.png",
  check: "/icons/check.png",
  mail: "/icons/mail.png",
  phone: "/icons/phone.png",
  pin: "/icons/pin.png",
  support: "/icons/support.png",
  clock: "/icons/clock.png",

  // Official read-only brand marks (already hosted in public/dsp and public/social)
  youtube: "/dsp/youtube.svg",
  instagram: "/dsp/instagram.svg",
  spotify: "/dsp/spotify.svg",
  "apple-music": "/dsp/apple-music.svg",
  x: "/social/x.svg",
} as const;

export type RealIconName = keyof typeof REAL_ICON_PATHS;

interface RealIconProps {
  name: RealIconName;
  size?: number;
  alt?: string;
  className?: string;
}

/**
 * Renders a downloaded transparent Fluent 3D PNG or official brand SVG icon cleanly in both light and dark modes.
 */
export function RealIcon({ name, size = 24, alt = "", className = "" }: RealIconProps) {
  const src = REAL_ICON_PATHS[name];
  const monochromeFix = name === "x" ? "dark:brightness-0 dark:invert" : "";

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      aria-hidden={alt === "" ? true : undefined}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 object-contain bg-transparent select-none ${monochromeFix} ${className}`.trim()}
    />
  );
}

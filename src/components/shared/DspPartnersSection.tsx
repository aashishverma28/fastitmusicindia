"use client";

import React from "react";
import { PhoneCall, Radio } from "lucide-react";

export interface DspLogoItem {
  src: string;
  alt: string;
  className?: string;
}

export interface DspPartner {
  name: string;
  logos: DspLogoItem[];
}

export const DSP_ROW_ONE: DspPartner[] = [
  { name: "Spotify", logos: [{ src: "/dsp/spotify.svg", alt: "Spotify logo", className: "rounded-full object-contain" }] },
  { name: "Apple Music", logos: [{ src: "/dsp/apple-music.svg", alt: "Apple Music logo", className: "rounded-lg object-contain" }] },
  { name: "YouTube", logos: [{ src: "/dsp/youtube.svg", alt: "YouTube logo", className: "object-contain" }] },
  { name: "YT Music", logos: [{ src: "/dsp/yt-music.svg", alt: "YT Music logo", className: "rounded-full object-contain" }] },
  { name: "JioSaavn", logos: [{ src: "/dsp/jiosaavn.webp", alt: "JioSaavn logo", className: "rounded-full object-cover" }] },
  { name: "Gaana", logos: [{ src: "/dsp/gaana.webp", alt: "Gaana logo", className: "rounded-lg object-cover" }] },
  { name: "Amazon Music", logos: [{ src: "/dsp/amazon-music.webp", alt: "Amazon Music logo", className: "rounded-lg object-cover" }] },
  { name: "Baahi", logos: [{ src: "/dsp/baahi.webp", alt: "Baahi logo", className: "rounded-full object-cover" }] },
];

export const DSP_ROW_TWO: DspPartner[] = [
  { name: "Tidal", logos: [{ src: "/dsp/tidal.svg", alt: "Tidal logo", className: "object-contain dark:brightness-0 dark:invert" }] },
  { name: "Deezer", logos: [{ src: "/dsp/deezer.svg", alt: "Deezer logo", className: "object-contain" }] },
  { name: "Snapchat", logos: [{ src: "/dsp/snapchat.webp", alt: "Snapchat logo", className: "rounded-lg object-cover" }] },
  {
    name: "Instagram & Meta",
    logos: [
      { src: "/dsp/instagram.svg", alt: "Instagram logo", className: "rounded-lg object-contain" },
      { src: "/dsp/meta.svg", alt: "Meta logo", className: "object-contain" },
    ],
  },
  { name: "TikTok", logos: [{ src: "/dsp/tiktok.svg", alt: "TikTok logo", className: "object-contain" }] },
  { name: "Pandora", logos: [{ src: "/dsp/pandora.webp", alt: "Pandora logo", className: "object-contain" }] },
  { name: "Shazam", logos: [{ src: "/dsp/shazam.svg", alt: "Shazam logo", className: "rounded-full object-contain" }] },
];

export const ALL_DSP_PARTNERS: DspPartner[] = [...DSP_ROW_ONE, ...DSP_ROW_TWO];

function MarqueeTrack({
  partners,
  animationClass,
}: {
  partners: DspPartner[];
  animationClass: string;
}) {
  return (
    <div className="w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
      <div className={`${animationClass} items-center gap-12 md:gap-16 py-2`}>
        {[0, 1].map((dupIdx) => (
          <div
            key={dupIdx}
            aria-hidden={dupIdx === 1}
            className="flex items-center gap-12 md:gap-16 shrink-0"
          >
            {partners.map((partner) => (
              <div
                key={`${dupIdx}-${partner.name}`}
                className="flex items-center gap-3.5 bg-transparent opacity-85 hover:opacity-100 hover:scale-105 transition-all duration-300 grayscale hover:grayscale-0 shrink-0 select-none"
              >
                <div className="flex items-center gap-1.5 shrink-0">
                  {partner.logos.map((logo) => (
                    <img
                      key={logo.src}
                      src={logo.src}
                      alt={logo.alt}
                      width={34}
                      height={34}
                      className={`w-8 h-8 md:w-9 md:h-9 bg-transparent shrink-0 ${logo.className || "object-contain"}`}
                    />
                  ))}
                </div>
                <span className="font-display font-black text-xl text-foreground tracking-tight whitespace-nowrap">
                  {partner.name}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Displays 15 transparent DSP partner logos in a seamless 2-row marquee alongside the Caller Tune (CBRT) callout.
 */
export default function DspPartnersSection() {
  return (
    <section className="py-24 bg-black/40 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 md:px-8 text-center relative z-10">
        <h2 className="text-sm font-display font-black text-foreground/45 uppercase tracking-[0.3em] mb-12">
          Global Reach Across All DSP Platforms
        </h2>

        <div className="space-y-6">
          <MarqueeTrack partners={DSP_ROW_ONE} animationClass="animate-marquee-slow" />
          <MarqueeTrack partners={DSP_ROW_TWO} animationClass="animate-marquee-reverse" />
        </div>

        {/* Caller Tune Distribution (CBRT) Highlight */}
        <div className="mt-14 max-w-3xl mx-auto">
          <div className="bg-[#111113] border-2 border-foreground px-6 py-5 shadow-[5px_5px_0px_0px_#ffc301] flex flex-col sm:flex-row items-center justify-between gap-4 text-left">
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 bg-[#f00a88]/15 border-2 border-[#f00a88] flex items-center justify-center shrink-0">
                <PhoneCall className="w-5 h-5 text-[#f00a88]" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-black text-base md:text-lg text-foreground">
                    Caller Tune Distribution (CBRT)
                  </span>
                  <span className="px-2 py-0.5 bg-[#ffc301] text-[#080809] font-black text-[10px] uppercase tracking-widest border border-black">
                    Telecom Ready
                  </span>
                </div>
                <p className="text-foreground/70 text-xs md:text-sm font-sans font-medium mt-0.5">
                  We also provide official caller tune (CBRT) distribution across JioTunes, Airtel HelloTunes, Vi &amp; BSNL.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[#00b0fc] font-black text-xs uppercase tracking-widest shrink-0">
              <Radio className="w-4 h-4 animate-pulse" />
              <span>Included</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

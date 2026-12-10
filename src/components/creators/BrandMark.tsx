"use client";

import Image from "next/image";

interface BrandMarkProps {
  compact?: boolean;
  subtitle?: string;
}

export function BrandMark({ compact = false, subtitle }: BrandMarkProps) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className="relative shrink-0 border-2 p-1 rounded-lg"
        style={{
          width: compact ? 36 : 44,
          height: compact ? 36 : 44,
          backgroundColor: "#080809",
          borderColor: "rgba(255, 255, 255, 0.9)",
          boxShadow: "2px 2px 0px 0px #f00a88",
        }}
      >
        <Image
          src="/logo.png"
          alt="Fastit Music India"
          fill
          sizes="44px"
          className="object-contain p-0.5"
          priority
        />
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-display tracking-tighter leading-none">
            <span
              className="text-xl font-black"
              style={{ color: "#ffffff" }}
            >
              Fastit
            </span>
            <span
              className="text-sm font-semibold"
              style={{ color: "rgba(255,255,255,0.72)" }}
            >
              Music India
            </span>
            <span className="font-black text-xl -ml-0.5" style={{ color: "#f00a88" }}>
              .
            </span>
          </div>
          {subtitle && (
            <p
              className="text-[10px] font-bold uppercase tracking-[0.2em] mt-1"
              style={{ color: "#ffc301" }}
            >
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

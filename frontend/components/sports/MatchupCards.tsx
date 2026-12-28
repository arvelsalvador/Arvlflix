"use client";

import { useState } from "react";
import type { SportplusTeam } from "@/lib/sportplus";
import {
  getTeamAccentHex,
  getTeamInitials,
  hexToRgba,
  textColorForHex,
} from "./sportsUtils";

type CrestSize = "xs" | "sm" | "md" | "lg" | "xl";

const CREST_SIZES: Record<
  CrestSize,
  { box: string; imgPx: number; text: string; pad: string }
> = {
  xs: { box: "size-6", imgPx: 18, text: "text-[9px]", pad: "p-0.5" },
  sm: { box: "size-7", imgPx: 22, text: "text-[10px]", pad: "p-1" },
  md: { box: "size-11", imgPx: 34, text: "text-xs", pad: "p-1.5" },
  lg: {
    box: "size-16 sm:size-[72px]",
    imgPx: 50,
    text: "text-base sm:text-lg",
    pad: "p-2.5",
  },
  xl: {
    box: "size-16 sm:size-20",
    imgPx: 56,
    text: "text-lg sm:text-xl",
    pad: "p-3",
  },
};

export function TeamCrest({
  team,
  fallbackColor,
  size = "sm",
  className = "",
}: {
  team: SportplusTeam;
  fallbackColor?: string | null;
  size?: CrestSize;
  className?: string;
}) {
  const crestUrl = team.espnId
    ? `/api/img/${team.espnId}`
    : team.logoUrl ?? null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgFailed = failedUrl !== null && failedUrl === crestUrl;
  const spec = CREST_SIZES[size];
  const accentHex = getTeamAccentHex(team.name, team.color, fallbackColor);

  if (crestUrl && !imgFailed) {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#101a33] shadow-[0_4px_14px_rgba(0,0,0,0.4)] ${spec.box} ${spec.pad} ${className}`}
        style={{
          boxShadow: `0 4px 14px rgba(0,0,0,0.4), 0 0 0 1px ${hexToRgba(accentHex, 0.28)}`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={crestUrl}
          alt=""
          width={spec.imgPx}
          height={spec.imgPx}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(crestUrl)}
          className="size-full object-contain"
        />
      </div>
    );
  }

  const label = team.code
    ? team.code.slice(0, 3).toUpperCase()
    : getTeamInitials(team.name);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-full font-extrabold tracking-tight shadow-[0_4px_14px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.22)] ${spec.box} ${spec.text} ${className}`}
      style={{
        backgroundColor: accentHex,
        color: textColorForHex(accentHex),
      }}
      aria-hidden="true"
    >
      {label}
    </div>
  );
}

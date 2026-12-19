"use client";

import { useState } from "react";
import type { SportplusFixture, SportplusTeam } from "@/lib/sportplus";

export type SportThemeKey =
  | "nba"
  | "nfl"
  | "nhl"
  | "mlb"
  | "ufc"
  | "boxing"
  | "football"
  | "cricket"
  | "darts"
  | "tennis"
  | "motorsport"
  | "rugby"
  | "golf"
  | "generic";

interface SportBackdropSpec {
  theme: SportThemeKey;
  imageSrc?: string;
  gradient: string;
}

export function resolveSportBackdrop(match: SportplusFixture): SportBackdropSpec {
  const haystack = [
    match.sport_name,
    match.tournament_name,
    match.name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (match.poster && /^https?:\/\//i.test(match.poster)) {
    return {
      theme: "generic",
      imageSrc: match.poster,
      gradient: "linear-gradient(135deg, #10245C 0%, #070E28 100%)",
    };
  }

  if (/\bufc\b|\bmma\b|\bfight\b|\bbellator\b|\bone championship\b|\bpfl\b/.test(haystack)) {
    return {
      theme: "ufc",
      imageSrc: "/tv/ufc-bg.png",
      gradient: "linear-gradient(135deg, #6E1420 0%, #240A1E 52%, #080C22 100%)",
    };
  }

  if (/\bboxing\b|\bwbc\b|\bwba\b|\bibf\b|\bwbo\b/.test(haystack)) {
    return {
      theme: "boxing",
      imageSrc: "/tv/boxing-bg.svg",
      gradient: "linear-gradient(135deg, #6B1624 0%, #26102B 52%, #080C22 100%)",
    };
  }

  if (/\bnba\b|\bbasketball\b|\bncaab\b|\beuroleague\b|\bfiba\b|\bwnba\b/.test(haystack)) {
    return {
      theme: "nba",
      imageSrc: "/tv/nba-bg.png",
      gradient: "linear-gradient(135deg, #6B3410 0%, #1B245A 55%, #070C24 100%)",
    };
  }

  if (/\bnfl\b|\bamerican football\b|\bncaaf\b|\bcfl\b/.test(haystack)) {
    return {
      theme: "nfl",
      imageSrc: "/tv/nfl-bg.png",
      gradient: "linear-gradient(135deg, #0E4A2F 0%, #102552 55%, #070C24 100%)",
    };
  }

  if (/\bnhl\b|\bhockey\b|\bkhl\b/.test(haystack)) {
    return {
      theme: "nhl",
      imageSrc: "/tv/nhl-bg.png",
      gradient: "linear-gradient(135deg, #124C73 0%, #102552 55%, #070C24 100%)",
    };
  }

  if (/\bmlb\b|\bbaseball\b|\bnpb\b|\bkbo\b/.test(haystack)) {
    return {
      theme: "mlb",
      imageSrc: "/tv/mlb-bg.png",
      gradient: "linear-gradient(135deg, #1B3B78 0%, #4E162B 55%, #070C24 100%)",
    };
  }

  if (/\bcricket\b|\bipl\b|\bbbl\b|\bodi\b|\bt20\b|\btest match\b/.test(haystack)) {
    return {
      theme: "cricket",
      gradient: "linear-gradient(135deg, #0D543D 0%, #0D2D44 55%, #070C24 100%)",
    };
  }

  if (/\bdarts\b|\bpdc\b/.test(haystack)) {
    return {
      theme: "darts",
      gradient: "linear-gradient(135deg, #691729 0%, #154233 55%, #070C24 100%)",
    };
  }

  if (/\btennis\b|\batp\b|\bwta\b|\bwimbledon\b|\broland garros\b|\bus open\b/.test(haystack)) {
    return {
      theme: "tennis",
      gradient: "linear-gradient(135deg, #145369 0%, #26481D 55%, #070C24 100%)",
    };
  }

  if (/\bformula\b|\bf1\b|\bmotogp\b|\bnascar\b|\bmotor\b|\bracing\b|\bindycar\b/.test(haystack)) {
    return {
      theme: "motorsport",
      gradient: "linear-gradient(135deg, #731B20 0%, #1B234A 55%, #070C24 100%)",
    };
  }

  if (/\brugby\b|\bnrl\b|\bsix nations\b/.test(haystack)) {
    return {
      theme: "rugby",
      gradient: "linear-gradient(135deg, #0F4D34 0%, #172758 55%, #070C24 100%)",
    };
  }

  if (/\bgolf\b|\bpga\b|\bliv\b/.test(haystack)) {
    return {
      theme: "golf",
      gradient: "linear-gradient(135deg, #135937 0%, #11304C 55%, #070C24 100%)",
    };
  }

  if (
    /\bfootball\b|\bsoccer\b|\bpremier league\b|\bepl\b|\bchampions league\b|\blaliga\b|\bserie a\b|\bbundesliga\b|\bligue 1\b|\bmls\b|\buefa\b|\bfifa\b/.test(
      haystack
    )
  ) {
    return {
      theme: "football",
      gradient: "linear-gradient(135deg, #0F593A 0%, #122A5E 55%, #070C24 100%)",
    };
  }

  return {
    theme: "generic",
    gradient: "linear-gradient(135deg, #17347A 0%, #0E1B46 55%, #070C24 100%)",
  };
}

function SportMotifSvg({ theme }: { theme: SportThemeKey }) {
  if (theme === "darts") {
    return (
      <svg
        viewBox="0 0 180 120"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -right-4 -bottom-4 h-28 w-28 opacity-25"
      >
        <circle cx="90" cy="60" r="50" stroke="#F5B724" strokeWidth="2.5" />
        <circle cx="90" cy="60" r="35" stroke="#19CC88" strokeWidth="2" />
        <circle cx="90" cy="60" r="20" stroke="#EF4444" strokeWidth="2.5" />
        <circle cx="90" cy="60" r="7" fill="#EF4444" />
        <path d="M90 10V110M40 60H140M55 25L125 95M125 25L55 95" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.2" />
      </svg>
    );
  }

  if (theme === "cricket") {
    return (
      <svg
        viewBox="0 0 180 120"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -right-2 -bottom-2 h-28 w-32 opacity-22"
      >
        <ellipse cx="105" cy="70" rx="68" ry="44" stroke="#19CC88" strokeWidth="2" />
        <rect x="86" y="42" width="38" height="56" rx="4" stroke="#E2F8EE" strokeOpacity="0.55" strokeWidth="1.6" />
        <line x1="99" y1="54" x2="99" y2="86" stroke="#F5B724" strokeWidth="2.2" />
        <line x1="105" y1="54" x2="105" y2="86" stroke="#F5B724" strokeWidth="2.2" />
        <line x1="111" y1="54" x2="111" y2="86" stroke="#F5B724" strokeWidth="2.2" />
        <line x1="97" y1="54" x2="113" y2="54" stroke="#F5B724" strokeWidth="2.2" />
      </svg>
    );
  }

  if (theme === "football" || theme === "rugby") {
    return (
      <svg
        viewBox="0 0 220 120"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
      >
        <rect x="14" y="12" width="192" height="96" rx="4" stroke="#34D399" strokeWidth="1.8" />
        <line x1="110" y1="12" x2="110" y2="108" stroke="#34D399" strokeWidth="1.6" />
        <circle cx="110" cy="60" r="22" stroke="#34D399" strokeWidth="1.6" />
        <rect x="14" y="34" width="26" height="52" stroke="#34D399" strokeWidth="1.5" />
        <rect x="180" y="34" width="26" height="52" stroke="#34D399" strokeWidth="1.5" />
      </svg>
    );
  }

  if (theme === "tennis") {
    return (
      <svg
        viewBox="0 0 200 120"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-22"
      >
        <rect x="20" y="16" width="160" height="88" stroke="#7DD3FC" strokeWidth="1.8" />
        <line x1="100" y1="12" x2="100" y2="108" stroke="#E0F2FE" strokeWidth="2" strokeDasharray="3 3" />
        <line x1="20" y1="30" x2="180" y2="30" stroke="#7DD3FC" strokeWidth="1.3" />
        <line x1="20" y1="90" x2="180" y2="90" stroke="#7DD3FC" strokeWidth="1.3" />
        <line x1="56" y1="60" x2="144" y2="60" stroke="#7DD3FC" strokeWidth="1.3" />
      </svg>
    );
  }

  if (theme === "motorsport") {
    return (
      <svg
        viewBox="0 0 200 120"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -right-4 top-0 h-full w-36 opacity-22"
      >
        <path d="M20 100 C60 20, 120 20, 180 90" stroke="#F87171" strokeWidth="4" strokeDasharray="8 6" />
        <path d="M40 110 C80 35, 135 35, 190 98" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="2" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 200 120"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute -right-4 -bottom-4 h-28 w-28 opacity-18"
    >
      <circle cx="100" cy="60" r="46" stroke="#60A5FA" strokeWidth="2" />
      <circle cx="100" cy="60" r="24" stroke="#19CC88" strokeWidth="1.8" />
      <path d="M54 60H146M100 14V106" stroke="#93C5FD" strokeWidth="1.4" />
    </svg>
  );
}

export function SportsCardBackdrop({ match }: { match: SportplusFixture }) {
  const [imgFailed, setImgFailed] = useState(false);
  const spec = resolveSportBackdrop(match);
  const showImage = Boolean(spec.imageSrc) && !imgFailed;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      style={{ background: spec.gradient }}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={spec.imageSrc}
          alt=""
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center opacity-35"
        />
      ) : (
        <SportMotifSvg theme={spec.theme} />
      )}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(6,11,30,0.48) 0%, rgba(6,11,30,0.74) 55%, rgba(5,9,26,0.92) 100%)",
        }}
      />
    </div>
  );
}

const TEAM_PALETTES = [
  "linear-gradient(135deg, #2E6BFF 0%, #15358F 100%)",
  "linear-gradient(135deg, #14B87A 0%, #095C3F 100%)",
  "linear-gradient(135deg, #E11D48 0%, #7F1D3A 100%)",
  "linear-gradient(135deg, #D97706 0%, #78350F 100%)",
  "linear-gradient(135deg, #7C3AED 0%, #4C1D95 100%)",
  "linear-gradient(135deg, #0891B2 0%, #155E75 100%)",
  "linear-gradient(135deg, #DC2626 0%, #7F1D1D 100%)",
  "linear-gradient(135deg, #4F46E5 0%, #312E81 100%)",
];

function hashTeamName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function getTeamInitials(name: string): string {
  const cleaned = (name || "?").replace(/[^a-zA-Z0-9\s]/g, " ").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

export function TeamCircleLogo({
  team,
  fallbackColor,
  size = "md",
}: {
  team?: SportplusTeam;
  fallbackColor?: string | null;
  size?: "sm" | "md";
}) {
  const [failed, setFailed] = useState(false);
  const name = team?.name || "Team";
  const src =
    team?.logoUrl || (team?.espnId ? `/api/img/${team.espnId}` : null);
  const rawHex = (team?.color || fallbackColor || "").replace(/^#/, "").trim();
  const hasHex = /^[0-9a-fA-F]{6}$/.test(rawHex);
  const bgStyle = hasHex
    ? { background: `linear-gradient(135deg, #${rawHex} 0%, #0A1330 130%)` }
    : { background: TEAM_PALETTES[hashTeamName(name) % TEAM_PALETTES.length] };

  const sizeClass = size === "sm" ? "h-7 w-7 text-[9.5px]" : "h-8 w-8 text-[10.5px]";

  if (src && !failed) {
    return (
      <span
        className={`flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0C163B]/95 ring-1 ring-white/25 p-1 shadow-sm`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full ring-1 ring-white/25 font-extrabold tracking-tight text-white shadow-sm select-none`}
      style={bgStyle}
      aria-hidden="true"
    >
      {getTeamInitials(name)}
    </span>
  );
}

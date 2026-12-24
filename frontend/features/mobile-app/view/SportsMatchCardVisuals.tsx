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
  | "snooker"
  | "tennis"
  | "motorsport"
  | "rugby"
  | "golf"
  | "generic";

interface SportBackdropSpec {
  theme: SportThemeKey;
  imagePool: string[];
  gradient: string;
}

const SPORT_BANNER_POOLS: Record<string, string[]> = {
  basketball: [
    "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=640&q=75",
    "https://images.unsplash.com/photo-1570587031956-6b6d5694ea11?auto=format&fit=crop&w=640&q=75",
  ],
  football: [
    "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=640&q=75",
    "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=640&q=75",
    "https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=640&q=75",
    "https://images.unsplash.com/photo-1518091043644-c1d4457512c6?auto=format&fit=crop&w=640&q=75",
    "https://images.unsplash.com/photo-1546608235-3310a2494cdf?auto=format&fit=crop&w=640&q=75",
  ],
  nfl: [
    "https://images.unsplash.com/photo-1566577739112-5180d4bf9390?auto=format&fit=crop&w=640&q=75",
    "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=640&q=75",
  ],
  hockey: [
    "https://images.unsplash.com/photo-1580748141549-71748dbe0bdc?auto=format&fit=crop&w=640&q=75",
    "https://images.unsplash.com/photo-1515703231179-11ae99e6021d?auto=format&fit=crop&w=640&q=75",
  ],
  fight: [
    "https://images.unsplash.com/photo-1549719386-74dfcbf7dbed?auto=format&fit=crop&w=640&q=75",
    "https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=640&q=75",
  ],
  cricket: [
    "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=640&q=75",
  ],
  motorsport: [
    "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=640&q=75",
  ],
  rugby: [
    "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=640&q=75",
  ],
  tennis: [
    "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=640&q=75",
  ],
  golf: [
    "https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=640&q=75",
  ],
  baseball: [
    "https://images.unsplash.com/photo-1508344928928-7165b67de128?auto=format&fit=crop&w=640&q=75",
  ],
  darts: [
    "https://images.unsplash.com/photo-1545041552-becc2efcccc4?auto=format&fit=crop&w=640&q=75",
  ],
  snooker: [
    "https://images.unsplash.com/photo-1599474924187-334a4ae5bd3c?auto=format&fit=crop&w=640&q=75",
  ],
  stadium: [
    "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=640&q=75",
  ],
};

const MATCH_ACCENT_HEX = [
  "#2E6BFF",
  "#14B87A",
  "#E11D48",
  "#D97706",
  "#7C3AED",
  "#0891B2",
  "#DC2626",
  "#4F46E5",
];

export function resolveTeamHex(
  team?: SportplusTeam,
  fallbackColor?: string | null,
  seedOffset = 0
): string {
  const raw = (team?.color || fallbackColor || "").replace(/^#/, "").trim();
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw}`;
  const name = team?.name?.trim() || "";
  if (name) {
    return MATCH_ACCENT_HEX[(hashTeamName(name) + seedOffset) % MATCH_ACCENT_HEX.length];
  }
  return MATCH_ACCENT_HEX[seedOffset % MATCH_ACCENT_HEX.length];
}

function getTeamLogoSrc(team?: SportplusTeam): string | null {
  return team?.logoUrl || (team?.espnId ? `/api/img/${team.espnId}` : null);
}

const CROP_POSITIONS = [
  "object-center",
  "object-top",
  "object-bottom",
  "object-left",
  "object-right",
] as const;

export function resolveSportBackdrop(match: SportplusFixture): SportBackdropSpec {
  const haystack = [
    match.sport_name,
    match.tournament_name,
    match.name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/\bnfl\b|\bamerican football\b|\bncaaf\b|\bcfl\b|\bgridiron\b|\bsuper bowl\b/.test(haystack)) {
    return {
      theme: "nfl",
      imagePool: SPORT_BANNER_POOLS.nfl,
      gradient: "linear-gradient(135deg, #0E4A2F 0%, #102552 55%, #070C24 100%)",
    };
  }

  if (/\bufc\b|\bmma\b|\bfight\b|\bbellator\b|\bone championship\b|\bpfl\b|\bwwe\b|\baew\b|\bwrestling\b|\bkickboxing\b|\bbkfc\b/.test(haystack)) {
    return {
      theme: "ufc",
      imagePool: SPORT_BANNER_POOLS.fight,
      gradient: "linear-gradient(135deg, #6E1420 0%, #240A1E 52%, #080C22 100%)",
    };
  }

  if (/\bboxing\b|\bwbc\b|\bwba\b|\bibf\b|\bwbo\b/.test(haystack)) {
    return {
      theme: "boxing",
      imagePool: SPORT_BANNER_POOLS.fight,
      gradient: "linear-gradient(135deg, #6B1624 0%, #26102B 52%, #080C22 100%)",
    };
  }

  if (/\bnba\b|\bbasketball\b|\bncaab\b|\beuroleague\b|\bfiba\b|\bwnba\b|\bnbl\b/.test(haystack)) {
    return {
      theme: "nba",
      imagePool: SPORT_BANNER_POOLS.basketball,
      gradient: "linear-gradient(135deg, #6B3410 0%, #1B245A 55%, #070C24 100%)",
    };
  }

  if (/\bnhl\b|\bhockey\b|\bkhl\b/.test(haystack)) {
    return {
      theme: "nhl",
      imagePool: SPORT_BANNER_POOLS.hockey,
      gradient: "linear-gradient(135deg, #124C73 0%, #102552 55%, #070C24 100%)",
    };
  }

  if (/\bmlb\b|\bbaseball\b|\bnpb\b|\bkbo\b/.test(haystack)) {
    return {
      theme: "mlb",
      imagePool: SPORT_BANNER_POOLS.baseball,
      gradient: "linear-gradient(135deg, #1B3B78 0%, #4E162B 55%, #070C24 100%)",
    };
  }

  if (/\bcricket\b|\bipl\b|\bbbl\b|\bodi\b|\bt20\b|\btest match\b|\bashes\b/.test(haystack)) {
    return {
      theme: "cricket",
      imagePool: SPORT_BANNER_POOLS.cricket,
      gradient: "linear-gradient(135deg, #0D543D 0%, #0D2D44 55%, #070C24 100%)",
    };
  }

  if (/\bdarts\b|\bpdc\b/.test(haystack)) {
    return {
      theme: "darts",
      imagePool: SPORT_BANNER_POOLS.darts,
      gradient: "linear-gradient(135deg, #691729 0%, #154233 55%, #070C24 100%)",
    };
  }

  if (/\bsnooker\b|\bbilliard\b|\bpool\b/.test(haystack)) {
    return {
      theme: "snooker",
      imagePool: SPORT_BANNER_POOLS.snooker,
      gradient: "linear-gradient(135deg, #0F4D34 0%, #132A4F 55%, #070C24 100%)",
    };
  }

  if (/\btennis\b|\batp\b|\bwta\b|\bwimbledon\b|\broland garros\b|\bus open\b/.test(haystack)) {
    return {
      theme: "tennis",
      imagePool: SPORT_BANNER_POOLS.tennis,
      gradient: "linear-gradient(135deg, #145369 0%, #26481D 55%, #070C24 100%)",
    };
  }

  if (/\bformula\b|\bf1\b|\bmotogp\b|\bnascar\b|\bmotor\b|\bracing\b|\brally\b|\bindycar\b/.test(haystack)) {
    return {
      theme: "motorsport",
      imagePool: SPORT_BANNER_POOLS.motorsport,
      gradient: "linear-gradient(135deg, #731B20 0%, #1B234A 55%, #070C24 100%)",
    };
  }

  if (/\brugby\b|\bnrl\b|\bsix nations\b|\bafl\b|\baustralian football\b/.test(haystack)) {
    return {
      theme: "rugby",
      imagePool: SPORT_BANNER_POOLS.rugby,
      gradient: "linear-gradient(135deg, #0F4D34 0%, #172758 55%, #070C24 100%)",
    };
  }

  if (/\bgolf\b|\bpga\b|\bliv\b|\bmasters\b/.test(haystack)) {
    return {
      theme: "golf",
      imagePool: SPORT_BANNER_POOLS.golf,
      gradient: "linear-gradient(135deg, #135937 0%, #11304C 55%, #070C24 100%)",
    };
  }

  if (
    /\bfootball\b|\bsoccer\b|\bpremier league\b|\bepl\b|\bchampions league\b|\blaliga\b|\bserie a\b|\bbundesliga\b|\bligue 1\b|\bmls\b|\buefa\b|\bfifa\b|\bliga\b|\bcup\b/.test(
      haystack
    )
  ) {
    return {
      theme: "football",
      imagePool: SPORT_BANNER_POOLS.football,
      gradient: "linear-gradient(135deg, #0F593A 0%, #122A5E 55%, #070C24 100%)",
    };
  }

  return {
    theme: "generic",
    imagePool: SPORT_BANNER_POOLS.stadium,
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

export function SportsCardBackdrop({
  match,
  variant = "card",
}: {
  match: SportplusFixture;
  variant?: "card" | "hero" | "wide-hero" | "banner";
}) {
  const [failedSrcs, setFailedSrcs] = useState<string[]>([]);
  const spec = resolveSportBackdrop(match);
  const seed = hashTeamName(`${match.id}-${match.name || ""}`);
  const isHero = variant === "hero";
  const isWideHero = variant === "wide-hero";
  const isHeroLike = isHero || isWideHero;
  const isBanner = variant === "banner";

  const posterSrc =
    match.poster && /^https?:\/\//i.test(match.poster) ? match.poster : "";

  // Rotate pool starting at a deterministic per-match index so consecutive matches don't duplicate
  const poolOffset = seed % spec.imagePool.length;
  const orderedPool = [
    ...spec.imagePool.slice(poolOffset),
    ...spec.imagePool.slice(0, poolOffset),
  ];
  const candidateSrcs = posterSrc ? [posterSrc, ...orderedPool] : orderedPool;
  const activeSrc = candidateSrcs.find((url) => !failedSrcs.includes(url)) || "";
  const usingCustomPoster = Boolean(posterSrc && activeSrc === posterSrc);

  const homeHex = resolveTeamHex(match.home, match.home_color, seed);
  const awayHex = resolveTeamHex(match.away, match.away_color, seed + 3);
  const homeLogo = getTeamLogoSrc(match.home);
  const awayLogo = getTeamLogoSrc(match.away);
  const showHomeWatermark = Boolean(homeLogo && !failedSrcs.includes(homeLogo));
  const showAwayWatermark = Boolean(awayLogo && !failedSrcs.includes(awayLogo));
  const hasTeamWatermarks = !usingCustomPoster && (showHomeWatermark || showAwayWatermark);
  const cropClass = CROP_POSITIONS[seed % CROP_POSITIONS.length];

  const markFailed = (url: string) => {
    setFailedSrcs((prev) => (prev.includes(url) ? prev : [...prev, url]));
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      style={{ background: isHeroLike ? "#05091E" : spec.gradient }}
    >
      {/* Sport / match photograph */}
      {activeSrc &&
        (isWideHero ? (
          <>
            {/* Mobile (<640px): single-column card is ~16:9, so full-bleed cover fits cleanly */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeSrc}
              alt=""
              loading="eager"
              decoding="async"
              onError={() => markFailed(activeSrc)}
              className={`h-full w-full object-cover object-center sm:hidden ${
                usingCustomPoster ? "opacity-95" : "opacity-80 scale-[1.02]"
              }`}
            />

            {/* Tablet/Desktop (sm+): blurred ambient fill + unstretched natural-aspect right artwork */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeSrc}
              alt=""
              loading="eager"
              decoding="async"
              onError={() => markFailed(activeSrc)}
              className="hidden h-full w-full scale-125 object-cover object-center opacity-65 blur-3xl saturate-125 sm:block"
            />
            <div
              className="absolute inset-y-0 right-0 hidden h-full max-w-[68%] items-center justify-end overflow-hidden sm:flex"
              style={{
                WebkitMaskImage:
                  "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.05) 6%, rgba(0,0,0,0.24) 14%, rgba(0,0,0,0.55) 22%, rgba(0,0,0,0.84) 30%, rgba(0,0,0,0.97) 38%, black 44%, black 100%)",
                maskImage:
                  "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.05) 6%, rgba(0,0,0,0.24) 14%, rgba(0,0,0,0.55) 22%, rgba(0,0,0,0.84) 30%, rgba(0,0,0,0.97) 38%, black 44%, black 100%)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeSrc}
                alt=""
                loading="eager"
                decoding="async"
                onError={() => markFailed(activeSrc)}
                className={`h-full w-auto max-w-none shrink-0 object-contain object-right ${
                  usingCustomPoster ? "opacity-95" : "opacity-85"
                }`}
              />
            </div>
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeSrc}
            alt=""
            loading={isHero ? "eager" : "lazy"}
            decoding="async"
            onError={() => markFailed(activeSrc)}
            className={`h-full w-full object-cover ${
              isHero || isBanner || usingCustomPoster ? "object-center" : cropClass
            } ${
              isBanner
                ? "opacity-100"
                : isHero
                  ? usingCustomPoster
                    ? "opacity-95"
                    : "opacity-80 scale-[1.02]"
                  : usingCustomPoster
                    ? "opacity-65"
                    : "opacity-40 mix-blend-luminosity scale-[1.06]"
            }`}
          />
        ))}

      {/* Per-match home vs away team color lighting */}
      {!usingCustomPoster && !isBanner && (
        <div
          className="absolute inset-0"
          style={{
            background: isHeroLike
              ? `radial-gradient(ellipse 70% 80% at 84% 16%, ${homeHex}44 0%, transparent 66%), radial-gradient(ellipse 65% 75% at 18% 12%, ${awayHex}30 0%, transparent 62%)`
              : `radial-gradient(ellipse 75% 95% at 14% 12%, ${homeHex}66 0%, transparent 64%), radial-gradient(ellipse 75% 95% at 88% 18%, ${awayHex}5C 0%, transparent 64%)`,
          }}
        />
      )}

      {/* Matchup team crest watermarks (or sport motif when no team crests) */}
      {!isHeroLike &&
        !isBanner &&
        (hasTeamWatermarks ? (
          <div className="pointer-events-none absolute -right-2 top-1/2 flex -translate-y-1/2 items-center -space-x-5 opacity-[0.22]">
            {showHomeWatermark && homeLogo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={homeLogo}
                alt=""
                loading="lazy"
                onError={() => markFailed(homeLogo)}
                className="h-24 w-24 -rotate-6 object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
              />
            )}
            {showAwayWatermark && awayLogo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={awayLogo}
                alt=""
                loading="lazy"
                onError={() => markFailed(awayLogo)}
                className="h-24 w-24 rotate-6 object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
              />
            )}
          </div>
        ) : (
          !usingCustomPoster && <SportMotifSvg theme={spec.theme} />
        ))}

      {/* Readability scrim */}
      <div
        className="absolute inset-0"
        style={{
          background: isBanner
            ? "linear-gradient(180deg, rgba(5,9,24,0.12) 0%, rgba(5,9,24,0) 35%, rgba(5,9,24,0.22) 100%)"
            : isWideHero
              ? "linear-gradient(90deg, rgba(7,12,32,0.86) 0%, rgba(7,12,32,0.72) 26%, rgba(7,12,32,0.44) 48%, rgba(7,12,32,0.16) 66%, rgba(7,12,32,0.03) 84%, rgba(7,12,32,0) 100%)"
              : isHero
                ? "linear-gradient(90deg, rgba(7,12,32,0.86) 0%, rgba(7,12,32,0.56) 44%, rgba(7,12,32,0.12) 78%, rgba(7,12,32,0.02) 100%)"
                : "linear-gradient(180deg, rgba(6,11,30,0.34) 0%, rgba(6,11,30,0.56) 54%, rgba(5,9,26,0.9) 100%)",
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
  size?: "xs" | "sm" | "md";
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

  const sizeClass =
    size === "xs"
      ? "h-[26px] w-[26px] text-[9px]"
      : size === "sm"
        ? "h-7 w-7 text-[9.5px]"
        : "h-8 w-8 text-[10.5px]";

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
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full ring-1 ring-white/20 font-extrabold tracking-tight text-white shadow-sm select-none`}
      style={bgStyle}
      aria-hidden="true"
    >
      {getTeamInitials(name)}
    </span>
  );
}

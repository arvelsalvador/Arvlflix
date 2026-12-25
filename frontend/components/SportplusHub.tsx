"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import ScrollableFilterRow from "@/components/ScrollableFilterRow";
import WatchHelpButton from "@/components/WatchHelpButton";
import { useModalBackHistory } from "@/lib/historyNavigation";
import { useLowEndMode } from "@/lib/lowEndMode";
import {
  fetchSportplusMatchesClient,
  fetchSportplusSidebarClient,
  type SportplusFixture,
  type SportplusHighlightItem,
  type SportplusSidebarSport,
} from "@/lib/sportplus";
import { SportsCardBackdrop } from "@/features/mobile-app/view/SportsMatchCardVisuals";
import ResolutionBadge from "@/components/ResolutionBadge";
import { extractYearFromDate, resolveSportsResolution } from "@/lib/mediaQuality";
import { SportCategoryIcon, TrophyIcon } from "./sports/SportIcons";
import { FixturePlayerModal } from "./sports/SportsPlayerModal";
import {
  formatCompactCountdown,
  formatTimeShort,
  getFixtureDisplayTitle,
  isSlowConnection,
  LEAGUE_PRIORITY,
  POLL_INTERVAL_MS,
  sortSportsList,
  SPORT_PRIORITY,
  SPORTS_QUALITY_PREF_KEY,
} from "./sports/sportsUtils";

interface SportplusHubProps {
  initialSidebar: SportplusSidebarSport[];
  initialMatches: SportplusFixture[];
  initialHighlights?: SportplusHighlightItem[];
}

function prioritizeFixtures(fixtures: SportplusFixture[]): SportplusFixture[] {
  return [...fixtures].sort((a, b) => {
    if (a.is_live !== b.is_live) return a.is_live ? -1 : 1;
    const leagueA = (a.tournament_name || a.sport_name || "").trim().toLowerCase();
    const leagueB = (b.tournament_name || b.sport_name || "").trim().toLowerCase();
    const lpA = LEAGUE_PRIORITY[leagueA] ?? 50;
    const lpB = LEAGUE_PRIORITY[leagueB] ?? 50;
    if (lpA !== lpB) return lpA - lpB;
    const sportA = (a.sport_name || "").trim().toLowerCase();
    const sportB = (b.sport_name || "").trim().toLowerCase();
    const spA = SPORT_PRIORITY[sportA] ?? 50;
    const spB = SPORT_PRIORITY[sportB] ?? 50;
    if (spA !== spB) return spA - spB;
    if (!a.is_live && !b.is_live) {
      return Date.parse(a.start) - Date.parse(b.start);
    }
    return a.id - b.id;
  });
}

function formatLiveMinute(match: SportplusFixture): string {
  if (typeof match.time_sec === "number" && match.time_sec > 0) {
    return `${Math.max(1, Math.floor(match.time_sec / 60))}'`;
  }
  const st = (match.status || "").trim();
  if (st && st.length <= 6 && !/^live$/i.test(st)) return st;
  return "Live";
}

function FeaturedSportsHeroCard({
  fixture,
  nowMs,
  fullWidth,
  onSelect,
}: {
  fixture: SportplusFixture;
  nowMs: number;
  fullWidth: boolean;
  onSelect: (fixture: SportplusFixture) => void;
}) {
  const isLive = fixture.is_live;
  const displayTitle = getFixtureDisplayTitle(fixture);
  const leagueLabel = (fixture.tournament_name || "").trim();
  const sportLabel = (fixture.sport_name || "Sports").trim();
  const resolution = resolveSportsResolution(fixture);
  const year = extractYearFromDate(fixture.start);
  const hasScores =
    isLive &&
    fixture.home_score !== null &&
    fixture.home_score !== undefined &&
    fixture.away_score !== null &&
    fixture.away_score !== undefined;

  const startMs = Date.parse(fixture.start);
  const msRemaining = Number.isNaN(startMs) ? 0 : startMs - nowMs;

  const metaParts: string[] = [];
  if (leagueLabel && leagueLabel.toLowerCase() !== sportLabel.toLowerCase()) {
    metaParts.push(leagueLabel);
  }
  metaParts.push(sportLabel);
  if (isLive) {
    const minute = formatLiveMinute(fixture);
    if (minute && minute !== "Live") metaParts.push(minute);
    if (hasScores) metaParts.push(`${fixture.home_score} - ${fixture.away_score}`);
  } else {
    const timeStr = formatTimeShort(fixture.start);
    if (timeStr) {
      metaParts.push(
        msRemaining > 0
          ? `${timeStr} · ${formatCompactCountdown(msRemaining)}`
          : timeStr
      );
    }
  }

  return (
    <button
      type="button"
      data-tv-focusable="true"
      onClick={() => onSelect(fixture)}
      aria-label={`${isLive ? "Watch live" : "View match"} ${displayTitle}`}
      className={`group relative flex min-h-[212px] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-[var(--arvl-radius-lg)] bg-[#0b1224] p-6 text-left shadow-[0_14px_34px_rgba(0,0,0,0.42)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(0,0,0,0.5)] active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF] sm:min-h-[222px] sm:p-7 ${
        fullWidth
          ? "sm:col-span-2 lg:col-span-4"
          : "sm:col-span-2 lg:col-span-3"
      }`}
    >
      {/* Match poster backdrop */}
      <div className="pointer-events-none absolute inset-0 transition-transform duration-500 group-hover:scale-[1.03]">
        <SportsCardBackdrop match={fixture} variant="wide-hero" />
      </div>

      <div className="relative z-10 max-w-[78%] sm:max-w-[54%]">
        {isLive ? (
          <span className="inline-flex items-center gap-1.5 rounded-[var(--arvl-radius-tag)] bg-[#f43f5e] px-2.5 py-1 text-[11px] font-bold leading-none text-white shadow-[0_4px_14px_rgba(244,63,94,0.45)]">
            <span className="size-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" />
            Live
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-[var(--arvl-radius-tag)] bg-black/50 px-2.5 py-1 text-[11px] font-bold leading-none text-slate-200 backdrop-blur-sm">
            Upcoming
          </span>
        )}

        <h3 className="mt-3.5 line-clamp-2 text-[22px] font-extrabold leading-[1.18] tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] sm:text-[26px]">
          {displayTitle}
        </h3>

        <div className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-slate-200/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] tabular-nums">
          <ResolutionBadge quality={resolution} size="xs" />
          {year ? <span className="shrink-0">{year}</span> : null}
          {year && metaParts.length > 0 ? <span aria-hidden="true">·</span> : null}
          <span className="truncate">{metaParts.join(" · ")}</span>
        </div>
      </div>

      <div className="relative z-10 mt-5">
        <span className="inline-flex min-h-[40px] items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-5 py-2 text-[13px] font-bold text-white transition duration-200 group-hover:bg-[#4778FF]">
          {isLive ? "Watch live" : "View match"}
        </span>
      </div>
    </button>
  );
}

function SportsBentoCard({
  fixture,
  nowMs,
  onSelect,
}: {
  fixture: SportplusFixture;
  nowMs: number;
  onSelect: (fixture: SportplusFixture) => void;
}) {
  const isLive = fixture.is_live;
  const displayTitle = getFixtureDisplayTitle(fixture);
  const resolution = resolveSportsResolution(fixture);
  const year = extractYearFromDate(fixture.start);
  const sportLabel = (
    fixture.tournament_name ||
    fixture.sport_name ||
    "Sports"
  ).trim();
  const hasScores =
    isLive &&
    fixture.home_score !== null &&
    fixture.home_score !== undefined &&
    fixture.away_score !== null &&
    fixture.away_score !== undefined;

  const startMs = Date.parse(fixture.start);
  const msRemaining = Number.isNaN(startMs) ? 0 : startMs - nowMs;

  const subtitleParts: string[] = [sportLabel];
  if (isLive) {
    const minute = formatLiveMinute(fixture);
    if (minute && minute !== "Live") subtitleParts.push(minute);
    if (hasScores) subtitleParts.push(`${fixture.home_score} - ${fixture.away_score}`);
  } else {
    const timeStr = formatTimeShort(fixture.start);
    if (timeStr) {
      subtitleParts.push(
        msRemaining > 0
          ? `${timeStr} · ${formatCompactCountdown(msRemaining)}`
          : timeStr
      );
    }
  }

  return (
    <button
      type="button"
      data-tv-focusable="true"
      onClick={() => onSelect(fixture)}
      aria-label={`${isLive ? "Watch live" : "View match"} ${displayTitle}`}
      className="group flex min-h-[212px] w-full cursor-pointer flex-col overflow-hidden rounded-[var(--arvl-radius-md)] bg-[#0c1326] text-left shadow-[0_10px_26px_rgba(0,0,0,0.36)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_rgba(0,0,0,0.48)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF] sm:min-h-[222px]"
    >
      {/* Match Poster Banner */}
      <div className="relative h-[136px] w-full shrink-0 overflow-hidden bg-[#0a1124]">
        <div className="pointer-events-none absolute inset-0 transition-transform duration-500 group-hover:scale-[1.04]">
          <SportsCardBackdrop match={fixture} variant="banner" />
        </div>

        {/* Top-left floating status pill */}
        <div className="absolute top-3 left-3 z-10">
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 rounded-[var(--arvl-radius-tag)] bg-[#f43f5e] px-2.5 py-1 text-[11px] font-bold leading-none text-white shadow-[0_4px_14px_rgba(244,63,94,0.45)]">
              <span className="size-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" />
              Live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-[var(--arvl-radius-tag)] bg-black/55 px-2.5 py-1 text-[11px] font-semibold leading-none text-slate-200 backdrop-blur-sm tabular-nums">
              {formatTimeShort(fixture.start) || "Upcoming"}
            </span>
          )}
        </div>

        {/* Bottom-right live score badge when available */}
        {hasScores && (
          <div className="absolute right-3 bottom-2.5 z-10">
            <span className="inline-flex items-center rounded-[var(--arvl-radius-tag)] bg-black/60 px-2 py-0.5 text-[11px] font-extrabold text-white backdrop-blur-sm tabular-nums">
              {fixture.home_score} - {fixture.away_score}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Info Bar */}
      <div className="flex flex-1 items-center justify-between gap-3 bg-[#0d1428] px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-bold leading-snug text-white">
            {displayTitle}
          </p>
          <div className="mt-1 flex items-center gap-1.5 text-[12px] font-medium text-slate-400 tabular-nums">
            <ResolutionBadge quality={resolution} size="xs" />
            {year ? <span className="shrink-0">{year}</span> : null}
            {year && subtitleParts.length > 0 ? <span aria-hidden="true">·</span> : null}
            <span className="truncate">{subtitleParts.join(" · ")}</span>
          </div>
        </div>

        {isLive ? (
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3568FF] text-white transition duration-200 group-hover:scale-105 group-hover:bg-[#4778FF]"
          >
            <svg
              className="ml-0.5 size-4"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.8-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14Z" />
            </svg>
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border-[1.7px] border-[var(--arvl-outline-color)] bg-[#141f3d] text-[#8ea4d6] transition duration-200 group-hover:border-transparent group-hover:bg-[#3568FF] group-hover:text-white"
          >
            <svg
              className="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
        )}
      </div>
    </button>
  );
}

export default function SportplusHub({
  initialSidebar,
  initialMatches,
}: SportplusHubProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { lowEndMode } = useLowEndMode();

  const [sidebar, setSidebar] =
    useState<SportplusSidebarSport[]>(initialSidebar);
  const [matches, setMatches] = useState<SportplusFixture[]>(initialMatches);

  const initialHasLive = initialMatches.some(
    (f) => f.is_live && (f.sport_name || "").toLowerCase() !== "iptv live"
  );

  const [activeSport, setActiveSport] = useState<string>("all");
  const [activeSection, setActiveSection] = useState<
    "live" | "upcoming" | "all"
  >(initialHasLive ? "live" : "all");
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedFixture, setSelectedFixture] =
    useState<SportplusFixture | null>(null);

  const closeSelectedFixture = useCallback(() => {
    setSelectedFixture(null);
  }, []);

  useModalBackHistory(
    Boolean(selectedFixture),
    closeSelectedFixture,
    "sportsPlayerModal"
  );

  // Keep the open player modal synced with polled match updates so upcoming
  // matches automatically unlock when they transition to live.
  const activeSelectedFixture = useMemo(() => {
    if (!selectedFixture) return null;
    return matches.find((m) => m.id === selectedFixture.id) ?? selectedFixture;
  }, [matches, selectedFixture]);

  const [sdPref, setSdPref] = useState<"auto" | "sd" | "hd">(() => {
    if (typeof window === "undefined") return "auto";
    try {
      const raw = window.localStorage.getItem(SPORTS_QUALITY_PREF_KEY);
      return raw === "sd" || raw === "hd" ? raw : "auto";
    } catch {
      return "auto";
    }
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const preferSd =
    sdPref === "sd" ||
    (sdPref === "auto" && (lowEndMode || isSlowConnection()));

  const refreshData = useCallback(async () => {
    try {
      const [nextSidebar, nextMatches] = await Promise.all([
        fetchSportplusSidebarClient("en"),
        fetchSportplusMatchesClient({ lang: "en" }),
      ]);
      if (nextSidebar.length > 0) setSidebar(nextSidebar);
      if (nextMatches.items.length > 0) {
        setMatches(nextMatches.items);
      }
      setNowMs(Date.now());
    } catch {
      // Ignore transient poll errors
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setNowMs(Date.now());
        void refreshData();
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refreshData]);

  const trimmedSearch = searchQuery.trim().toLowerCase();
  const sortedSidebar = useMemo(() => sortSportsList(sidebar), [sidebar]);

  const allNonIptvLive = useMemo(
    () =>
      matches.filter(
        (f) => f.is_live && (f.sport_name || "").toLowerCase() !== "iptv live"
      ),
    [matches]
  );

  // Per-sport live & total counts derived directly from matches so pill counts stay accurate
  const sportCounts = useMemo(() => {
    const map = new Map<string, { live: number; total: number }>();
    for (const f of matches) {
      const key = (f.sport_name || "").toLowerCase();
      const entry = map.get(key) ?? { live: 0, total: 0 };
      entry.total += 1;
      if (f.is_live) entry.live += 1;
      map.set(key, entry);
    }
    return map;
  }, [matches]);

  const filteredFixtures = useMemo(() => {
    return matches.filter((f) => {
      const sportKey = (f.sport_name || "").toLowerCase();
      if (activeSport === "all") {
        if (!trimmedSearch && sportKey === "iptv live") return false;
      } else if (sportKey !== activeSport) {
        return false;
      }
      if (trimmedSearch) {
        const hay =
          `${f.name} ${f.home.name} ${f.away.name} ${f.sport_name || ""} ${f.tournament_name || ""}`.toLowerCase();
        if (!hay.includes(trimmedSearch)) return false;
      }
      return true;
    });
  }, [matches, activeSport, trimmedSearch]);

  const liveFixtures = useMemo(
    () => filteredFixtures.filter((f) => f.is_live),
    [filteredFixtures]
  );

  const upcomingFixtures = useMemo(
    () =>
      filteredFixtures
        .filter((f) => !f.is_live)
        .sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    [filteredFixtures]
  );

  const prioritizedLiveFixtures = useMemo(
    () => prioritizeFixtures(liveFixtures),
    [liveFixtures]
  );

  const prioritizedUpcomingFixtures = useMemo(
    () => prioritizeFixtures(upcomingFixtures),
    [upcomingFixtures]
  );

  const prioritizedAllFixtures = useMemo(
    () => [...prioritizedLiveFixtures, ...prioritizedUpcomingFixtures],
    [prioritizedLiveFixtures, prioritizedUpcomingFixtures]
  );

  const liveCount = liveFixtures.length;
  const upcomingCount = upcomingFixtures.length;
  const allMatchCount = liveCount + upcomingCount;
  const globalLiveCount = allNonIptvLive.length;

  const handleOpenFixture = useCallback((fixture: SportplusFixture) => {
    setSelectedFixture(fixture);
  }, []);

  const toggleSdFirst = useCallback(() => {
    const next = preferSd ? "hd" : "sd";
    setSdPref(next);
    try {
      window.localStorage.setItem(SPORTS_QUALITY_PREF_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, [preferSd]);

  const sectionHeading =
    activeSection === "live"
      ? "Live matches"
      : activeSection === "upcoming"
        ? "Upcoming matches"
        : "All matches";

  const activeFixtures =
    activeSection === "live"
      ? prioritizedLiveFixtures
      : activeSection === "upcoming"
        ? prioritizedUpcomingFixtures
        : prioritizedAllFixtures;

  const featuredFixture = activeFixtures[0] ?? null;
  const remainingFixtures = activeFixtures.slice(1);

  return (
    <div
      ref={rootRef}
      className="mx-auto w-full max-w-[1280px] px-3.5 pt-2 pb-14 sm:px-6 lg:px-8"
    >
      <TvRemoteNavigation rootRef={rootRef} />

      {/* Screen-reader live summary */}
      <span role="status" aria-atomic="true" className="sr-only">
        {`${liveCount} live matches and ${upcomingCount} upcoming matches available.`}
      </span>

      {/* Top Header Row: "Sports" + "live now" pill + Search + Help */}
      <header className="mb-4 flex flex-col justify-between gap-3 sm:mb-6 sm:gap-4 md:flex-row md:items-center">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3 sm:gap-4">
            <h1 className="font-[family-name:var(--font-poppins)] text-[28px] font-black leading-none tracking-tight text-white sm:text-5xl md:text-6xl">
              Sports
            </h1>
            <button
              type="button"
              onClick={() => {
                setActiveSport("all");
                setActiveSection("live");
              }}
              className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[var(--arvl-radius-xs)] border-[1.7px] border-transparent bg-[#f43f5e] px-3 py-1.5 text-xs font-bold leading-none text-white shadow-[0_4px_16px_rgba(244,63,94,0.45)] transition hover:bg-[#fb4d6b] sm:text-[13px]"
            >
              <span
                className={`size-2 rounded-full bg-white ${
                  globalLiveCount > 0
                    ? "animate-pulse motion-reduce:animate-none"
                    : ""
                }`}
              />
              <span className="tabular-nums">{globalLiveCount} live now</span>
            </button>
          </div>

          <div className="shrink-0 pt-0.5 md:hidden">
            <WatchHelpButton
              variant="sports-hub"
              className="px-3 py-1.5 text-xs font-semibold"
            />
          </div>
        </div>

        <div className="flex w-full items-center gap-2 md:w-auto">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              searchInputRef.current?.focus();
            }}
            className="flex flex-1 items-center gap-2 md:w-[380px] lg:w-[420px]"
          >
            <label htmlFor="sports-inline-search" className="sr-only">
              Search teams, leagues, or sports
            </label>
            <input
              ref={searchInputRef}
              id="sports-inline-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search teams, leagues, or sports..."
              className="min-w-0 w-full h-10 sm:h-[42px] rounded-[var(--arvl-radius-sm)] bg-white/[0.06] border-[1.7px] border-[var(--arvl-outline-color)] px-3 sm:px-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3568FF]"
            />
            <button
              type="submit"
              className="h-10 sm:h-[42px] px-3.5 sm:px-4 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] text-sm font-semibold text-white transition cursor-pointer shrink-0"
            >
              Search
            </button>
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="h-10 sm:h-[42px] px-2.5 sm:px-3 rounded-[var(--arvl-radius-sm)] bg-white/[0.06] hover:bg-white/[0.12] border-[1.7px] border-[var(--arvl-outline-color)] text-xs sm:text-sm text-slate-300 transition cursor-pointer shrink-0"
              >
                Clear
              </button>
            )}
          </form>

          <div className="hidden shrink-0 md:flex">
            <WatchHelpButton
              variant="sports-hub"
              className="h-[42px] px-3.5 text-xs font-semibold"
            />
          </div>
        </div>
      </header>

      {/* Sport Category Pills Row */}
      <nav aria-label="Filter by sport" className="mb-3">
        <ScrollableFilterRow innerClassName="flex flex-nowrap items-center gap-2 py-1">
          <button
            type="button"
            data-tv-focusable="true"
            onClick={() => setActiveSport("all")}
            aria-pressed={activeSport === "all"}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[var(--arvl-radius-sm)] border-[1.7px] px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF] sm:text-sm ${
              activeSport === "all"
                ? "border-transparent bg-[#3568FF] text-white"
                : "border-[var(--arvl-outline-color)] bg-[#0e1529] text-slate-300 hover:bg-[#131d38] hover:text-white"
            }`}
          >
            <SportCategoryIcon sport="all" className="size-4 shrink-0" />
            <span>All</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums ${
                activeSport === "all"
                  ? "bg-white/20 text-white"
                  : "bg-white/[0.08] text-slate-300"
              }`}
            >
              {globalLiveCount}
            </span>
          </button>

          {sortedSidebar.map((sport) => {
            const key = sport.name.toLowerCase();
            const isSelected = activeSport === key;
            const liveBadgeCount = sportCounts.get(key)?.live ?? 0;

            return (
              <button
                key={sport.id}
                type="button"
                data-tv-focusable="true"
                onClick={() => setActiveSport(key)}
                aria-pressed={isSelected}
                className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[var(--arvl-radius-sm)] border-[1.7px] px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF] sm:text-sm ${
                  isSelected
                    ? "border-transparent bg-[#3568FF] text-white"
                    : "border-[var(--arvl-outline-color)] bg-[#0e1529] text-slate-300 hover:bg-[#131d38] hover:text-white"
                }`}
              >
                <SportCategoryIcon
                  sport={sport.name}
                  className="size-4 shrink-0"
                />
                <span>{sport.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums ${
                    isSelected
                      ? "bg-white/20 text-white"
                      : "bg-white/[0.08] text-slate-300"
                  }`}
                >
                  {liveBadgeCount}
                </span>
              </button>
            );
          })}
        </ScrollableFilterRow>
      </nav>

      {/* Segmented Status Bar: Live | All | Upcoming */}
      <div
        role="tablist"
        aria-label="Match status filter"
        className="mb-4 flex w-full items-center gap-1 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#080e1d]/90 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_8px_24px_rgba(0,0,0,0.32)] backdrop-blur-md sm:mb-5 sm:inline-flex sm:w-auto"
      >
        {(
          [
            {
              id: "live" as const,
              label: "Live",
              count: liveCount,
              isLiveTab: true,
            },
            {
              id: "all" as const,
              label: "All",
              count: allMatchCount,
              isLiveTab: false,
            },
            {
              id: "upcoming" as const,
              label: "Upcoming",
              count: upcomingCount,
              isLiveTab: false,
            },
          ] as const
        ).map((tab, index, tabs) => {
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-tv-focusable="true"
              aria-selected={isActive}
              aria-controls="sports-matches-panel"
              onClick={() => setActiveSection(tab.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  const next = tabs[(index + 1) % tabs.length];
                  setActiveSection(next.id);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  const prev = tabs[(index - 1 + tabs.length) % tabs.length];
                  setActiveSection(prev.id);
                }
              }}
              className={`group relative flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[var(--arvl-radius-xs)] border-[1.7px] px-3 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF] sm:flex-initial sm:px-4 sm:text-[13.5px] ${
                isActive
                  ? "border-transparent bg-[#3568FF] text-white"
                  : "border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
              }`}
            >
              {tab.isLiveTab && (
                <span className="relative flex size-2 shrink-0 items-center justify-center">
                  {liveCount > 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute inline-flex size-full rounded-full bg-[#f43f5e] opacity-75 ${
                        isActive
                          ? "animate-ping motion-reduce:animate-none"
                          : "animate-pulse motion-reduce:animate-none"
                      }`}
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex size-2 rounded-full ${
                      liveCount > 0
                        ? "bg-[#f43f5e] shadow-[0_0_8px_rgba(244,63,94,0.85)]"
                        : "bg-slate-500"
                    }`}
                  />
                </span>
              )}
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums transition-colors duration-200 ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-white/[0.06] text-slate-400 group-hover:bg-white/[0.1] group-hover:text-slate-200"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bento Grid: 3-col Featured Hero + 1-col Card on Row 1, then 4-col Cards */}
      <section
        id="sports-matches-panel"
        aria-labelledby="sports-matches-section-heading"
      >
        <h2
          id="sports-matches-section-heading"
          className="sr-only"
        >
          {sectionHeading}
        </h2>

        {featuredFixture ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FeaturedSportsHeroCard
              fixture={featuredFixture}
              nowMs={nowMs}
              fullWidth={remainingFixtures.length === 0}
              onSelect={handleOpenFixture}
            />
            {remainingFixtures.map((fixture) => (
              <SportsBentoCard
                key={fixture.id}
                fixture={fixture}
                nowMs={nowMs}
                onSelect={handleOpenFixture}
              />
            ))}
          </div>
        ) : (
          <EmptySportsState
            message={
              activeSection === "live"
                ? "No live matches in this category right now."
                : "No matches match your current filters."
            }
            actionLabel={
              activeSection === "live" && upcomingCount > 0
                ? `View ${upcomingCount} upcoming`
                : "Show all sports"
            }
            onReset={() => {
              if (activeSection === "live" && upcomingCount > 0) {
                setActiveSection("upcoming");
              } else {
                setSearchQuery("");
                setActiveSport("all");
                setActiveSection("all");
              }
            }}
          />
        )}
      </section>

      {/* Live / Upcoming Broadcast Player Modal */}
      {activeSelectedFixture && (
        <FixturePlayerModal
          fixture={activeSelectedFixture}
          otherLiveFixtures={allNonIptvLive}
          preferSd={preferSd}
          nowMs={nowMs}
          onToggleSdFirst={toggleSdFirst}
          onSwitchFixture={handleOpenFixture}
          onClose={() => setSelectedFixture(null)}
        />
      )}
    </div>
  );
}

function EmptySportsState({
  message = "No matches found.",
  actionLabel = "Reset filters",
  onReset,
}: {
  message?: string;
  actionLabel?: string;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-col items-center rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0c1326]/90 px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#141f3d] text-[#7ea6ff]">
        <TrophyIcon className="size-6" />
      </span>
      <p className="mt-3.5 text-sm font-semibold text-white">{message}</p>
      <button
        type="button"
        onClick={onReset}
        className="mt-4 min-h-[42px] cursor-pointer rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#4778FF]"
      >
        {actionLabel}
      </button>
    </div>
  );
}

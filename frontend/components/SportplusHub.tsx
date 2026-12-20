"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import ScrollableFilterRow from "@/components/ScrollableFilterRow";
import WatchHelpButton from "@/components/WatchHelpButton";
import { useLowEndMode } from "@/lib/lowEndMode";
import {
  fetchSportplusMatchesClient,
  fetchSportplusSidebarClient,
  type SportplusFixture,
  type SportplusHighlightItem,
  type SportplusSidebarSport,
} from "@/lib/sportplus";
import {
  HighlightLeagueAccordion,
  LeagueMatchAccordion,
  type HighlightLeagueGroup,
  type LeagueGroup,
} from "./sports/MatchupCards";
import { SportCategoryIcon, TrophyIcon } from "./sports/SportIcons";
import SportsHeroStage from "./sports/SportsHeroStage";
import {
  FixturePlayerModal,
  HighlightDetailModal,
} from "./sports/SportsPlayerModal";
import {
  isSlowConnection,
  LEAGUE_PRIORITY,
  POLL_INTERVAL_MS,
  rankSpotlightFixtures,
  sortSportsList,
  SPORT_PRIORITY,
  SPORTS_QUALITY_PREF_KEY,
} from "./sports/sportsUtils";

interface SportplusHubProps {
  initialSidebar: SportplusSidebarSport[];
  initialMatches: SportplusFixture[];
  initialHighlights?: SportplusHighlightItem[];
}

function groupFixturesByLeague(
  fixtures: SportplusFixture[],
  sectionPrefix: string
): LeagueGroup[] {
  const map = new Map<string, LeagueGroup>();

  for (const f of fixtures) {
    const sportName = (f.sport_name || "Sports").trim();
    const leagueName = (f.tournament_name || sportName).trim();
    const key = `${sectionPrefix}:${sportName.toLowerCase()}::${leagueName.toLowerCase()}`;
    let group = map.get(key);
    if (!group) {
      group = {
        key,
        leagueName,
        sportName,
        liveCount: 0,
        upcomingCount: 0,
        items: [],
      };
      map.set(key, group);
    }
    group.items.push(f);
    if (f.is_live) group.liveCount += 1;
    else group.upcomingCount += 1;
  }

  return [...map.values()].sort((a, b) => {
    const lpA = LEAGUE_PRIORITY[a.leagueName.toLowerCase()] ?? 50;
    const lpB = LEAGUE_PRIORITY[b.leagueName.toLowerCase()] ?? 50;
    if (lpA !== lpB) return lpA - lpB;
    if (b.liveCount !== a.liveCount) return b.liveCount - a.liveCount;
    const spA = SPORT_PRIORITY[a.sportName.toLowerCase()] ?? 50;
    const spB = SPORT_PRIORITY[b.sportName.toLowerCase()] ?? 50;
    if (spA !== spB) return spA - spB;
    return b.items.length - a.items.length;
  });
}

function groupHighlightsByLeague(
  items: SportplusHighlightItem[]
): HighlightLeagueGroup[] {
  const map = new Map<string, HighlightLeagueGroup>();
  for (const item of items) {
    const sportName = (item.sport_name || "Sports").trim();
    const leagueName = (item.tournament_name || sportName).trim();
    const key = `finals:${sportName.toLowerCase()}::${leagueName.toLowerCase()}`;
    let group = map.get(key);
    if (!group) {
      group = { key, leagueName, sportName, items: [] };
      map.set(key, group);
    }
    group.items.push(item);
  }
  return [...map.values()].sort((a, b) => {
    const lpA = LEAGUE_PRIORITY[a.leagueName.toLowerCase()] ?? 50;
    const lpB = LEAGUE_PRIORITY[b.leagueName.toLowerCase()] ?? 50;
    if (lpA !== lpB) return lpA - lpB;
    return b.items.length - a.items.length;
  });
}

export default function SportplusHub({
  initialSidebar,
  initialMatches,
  initialHighlights = [],
}: SportplusHubProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { lowEndMode } = useLowEndMode();

  const [sidebar, setSidebar] =
    useState<SportplusSidebarSport[]>(initialSidebar);
  const [matches, setMatches] = useState<SportplusFixture[]>(initialMatches);
  const [highlights, setHighlights] =
    useState<SportplusHighlightItem[]>(initialHighlights);

  const initialHasLive = initialMatches.some(
    (f) => f.is_live && (f.sport_name || "").toLowerCase() !== "iptv live"
  );

  const [activeSport, setActiveSport] = useState<string>("all");
  const [activeSection, setActiveSection] = useState<
    "live" | "upcoming" | "all" | "finished"
  >(initialHasLive ? "live" : "all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsedKeys, setCollapsedKeys] = useState<Record<string, boolean>>(
    {}
  );

  const [selectedFixture, setSelectedFixture] =
    useState<SportplusFixture | null>(null);
  const [selectedHighlight, setSelectedHighlight] =
    useState<SportplusHighlightItem | null>(null);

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
        if (nextMatches.highlights) setHighlights(nextMatches.highlights);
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

  const filteredHighlights = useMemo(() => {
    return highlights.filter((h) => {
      if (activeSport !== "all") {
        if (h.sport_name.toLowerCase() !== activeSport) return false;
      }
      if (trimmedSearch) {
        const hay =
          `${h.title} ${h.home.name} ${h.away.name} ${h.sport_name} ${h.tournament_name}`.toLowerCase();
        if (!hay.includes(trimmedSearch)) return false;
      }
      return true;
    });
  }, [highlights, activeSport, trimmedSearch]);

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

  const liveLeagueGroups = useMemo(
    () => groupFixturesByLeague(liveFixtures, "live"),
    [liveFixtures]
  );

  const upcomingLeagueGroups = useMemo(
    () => groupFixturesByLeague(upcomingFixtures, "upcoming"),
    [upcomingFixtures]
  );

  const allLeagueGroups = useMemo(
    () =>
      groupFixturesByLeague(
        [...liveFixtures, ...upcomingFixtures],
        "all"
      ),
    [liveFixtures, upcomingFixtures]
  );

  const highlightLeagueGroups = useMemo(
    () => groupHighlightsByLeague(filteredHighlights),
    [filteredHighlights]
  );

  const spotlightFixtures = useMemo(() => {
    const pool =
      activeSection === "upcoming"
        ? upcomingFixtures
        : liveFixtures.length > 0
          ? liveFixtures
          : filteredFixtures;
    return rankSpotlightFixtures(pool.length > 0 ? pool : matches, 5);
  }, [activeSection, liveFixtures, upcomingFixtures, filteredFixtures, matches]);

  const liveCount = liveFixtures.length;
  const upcomingCount = upcomingFixtures.length;
  const allMatchCount = liveCount + upcomingCount;
  const endedCount = filteredHighlights.length;
  const globalLiveCount = allNonIptvLive.length;

  const visibleGroupKeys = useMemo(() => {
    if (activeSection === "live") return liveLeagueGroups.map((g) => g.key);
    if (activeSection === "upcoming")
      return upcomingLeagueGroups.map((g) => g.key);
    if (activeSection === "finished")
      return highlightLeagueGroups.map((g) => g.key);
    return allLeagueGroups.map((g) => g.key);
  }, [
    activeSection,
    liveLeagueGroups,
    upcomingLeagueGroups,
    allLeagueGroups,
    highlightLeagueGroups,
  ]);

  const allCollapsed =
    visibleGroupKeys.length > 0 &&
    visibleGroupKeys.every((k) => Boolean(collapsedKeys[k]));

  const toggleGroupCollapse = useCallback((groupKey: string) => {
    setCollapsedKeys((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  }, []);

  const toggleCollapseAll = useCallback(() => {
    const nextState = !allCollapsed;
    setCollapsedKeys((prev) => {
      const updated = { ...prev };
      for (const k of visibleGroupKeys) {
        updated[k] = nextState;
      }
      return updated;
    });
  }, [allCollapsed, visibleGroupKeys]);

  const handleOpenFixture = useCallback((fixture: SportplusFixture) => {
    setSelectedHighlight(null);
    setSelectedFixture(fixture);
  }, []);

  const handleOpenHighlight = useCallback((item: SportplusHighlightItem) => {
    setSelectedFixture(null);
    setSelectedHighlight(item);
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

  const handleToggleSearch = () => {
    setSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => searchInputRef.current?.focus(), 40);
      } else {
        setSearchQuery("");
      }
      return next;
    });
  };

  const sectionHeading =
    activeSection === "live"
      ? "Live matches"
      : activeSection === "upcoming"
        ? "Upcoming matches"
        : activeSection === "finished"
          ? "Recent finals"
          : "All matches";

  const activeGroups =
    activeSection === "live"
      ? liveLeagueGroups
      : activeSection === "upcoming"
        ? upcomingLeagueGroups
        : allLeagueGroups;

  return (
    <div
      ref={rootRef}
      className="mx-auto w-full max-w-[1280px] px-3.5 pt-2 pb-14 sm:px-6 lg:px-8"
    >
      <TvRemoteNavigation rootRef={rootRef} />

      {/* Screen-reader live summary */}
      <span role="status" aria-atomic="true" className="sr-only">
        {`${liveCount} live matches, ${upcomingCount} upcoming matches, and ${endedCount} highlights available.`}
      </span>

      {/* Top Header Row: Trophy Badge + "Sports" + "89 live now" pill */}
      <header className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#4f7cff]/25 bg-[#121c38] text-[#7ea6ff] shadow-[0_6px_18px_rgba(0,0,0,0.35)] sm:size-11">
            <TrophyIcon className="size-5" />
          </span>
          <h1 className="text-[26px] font-extrabold leading-none tracking-tight text-white sm:text-3xl">
            Sports
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSport("all");
              setActiveSection("live");
            }}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border border-rose-500/35 bg-[#2e1221]/90 px-3.5 py-1.5 text-xs font-semibold text-rose-200 shadow-[0_4px_16px_rgba(225,29,72,0.18)] transition hover:border-rose-400/60 hover:bg-[#3c162b] sm:text-sm"
          >
            <span
              className={`size-2 rounded-full bg-[#f43f5e] shadow-[0_0_8px_#f43f5e] ${
                globalLiveCount > 0 ? "animate-pulse" : ""
              }`}
            />
            <span className="tabular-nums">{globalLiveCount} live now</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSearch}
            aria-expanded={searchOpen}
            aria-label={searchOpen ? "Close sports search" : "Search sports"}
            title="Search teams or leagues"
            className={`flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#537cff] ${
              searchOpen || searchQuery
                ? "border-[#537cff] bg-[#16244b] text-white"
                : "border-white/[0.09] bg-[#0e1529] text-slate-300 hover:border-white/25 hover:text-white"
            }`}
          >
            <svg
              className="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>

          <div className="hidden sm:block">
            <WatchHelpButton
              variant="sports-hub"
              className="h-10 rounded-full border-white/[0.09] bg-[#0e1529] px-3.5 text-xs font-semibold"
            />
          </div>
        </div>
      </header>

      {/* Expandable Inline Search Bar */}
      {searchOpen && (
        <div className="mb-3.5">
          <label htmlFor="sports-inline-search" className="sr-only">
            Search teams, leagues, or sports
          </label>
          <div className="relative">
            <svg
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              ref={searchInputRef}
              id="sports-inline-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search teams, leagues, or sports..."
              className="min-h-[44px] w-full rounded-2xl border border-[#4f7cff]/40 bg-[#0d152a] pr-10 pl-10 text-base text-white placeholder:text-slate-500 focus:border-[#537cff] focus:outline-none sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <svg
                  className="size-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Sport Category Pills Row */}
      <nav aria-label="Filter by sport" className="mb-3">
        <ScrollableFilterRow innerClassName="flex flex-nowrap items-center gap-2 py-1">
          <button
            type="button"
            data-tv-focusable="true"
            onClick={() => setActiveSport("all")}
            aria-pressed={activeSport === "all"}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#537cff] sm:text-sm ${
              activeSport === "all"
                ? "border-[#537cff] bg-[#142046] text-white shadow-[0_0_0_1px_rgba(83,124,255,0.25)]"
                : "border-white/[0.08] bg-[#0e1529] text-slate-300 hover:border-white/20 hover:bg-[#131d38] hover:text-white"
            }`}
          >
            <SportCategoryIcon sport="all" className="size-4 shrink-0" />
            <span>All</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums ${
                activeSport === "all"
                  ? "bg-[#4f7cff] text-white"
                  : "bg-white/[0.08] text-slate-300"
              }`}
            >
              {globalLiveCount > 0 ? globalLiveCount : matches.length}
            </span>
          </button>

          {sortedSidebar.map((sport) => {
            const key = sport.name.toLowerCase();
            const isSelected = activeSport === key;
            const counts = sportCounts.get(key);
            const badgeNum =
              counts && counts.live > 0
                ? counts.live
                : counts?.total ??
                  ((sport.cs?.live ?? 0) + (sport.cs?.not_started ?? 0));

            return (
              <button
                key={sport.id}
                type="button"
                data-tv-focusable="true"
                onClick={() => setActiveSport(key)}
                aria-pressed={isSelected}
                className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#537cff] sm:text-sm ${
                  isSelected
                    ? "border-[#537cff] bg-[#142046] text-white shadow-[0_0_0_1px_rgba(83,124,255,0.25)]"
                    : "border-white/[0.08] bg-[#0e1529] text-slate-300 hover:border-white/20 hover:bg-[#131d38] hover:text-white"
                }`}
              >
                <SportCategoryIcon
                  sport={sport.name}
                  className="size-4 shrink-0"
                />
                <span>{sport.name}</span>
                {badgeNum > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums ${
                      isSelected
                        ? "bg-[#4f7cff] text-white"
                        : "bg-white/[0.08] text-slate-300"
                    }`}
                  >
                    {badgeNum}
                  </span>
                )}
              </button>
            );
          })}
        </ScrollableFilterRow>
      </nav>

      {/* Segmented Status Bar: Live | Upcoming | All (+ Finals) */}
      <div
        role="tablist"
        aria-label="Match status filter"
        className="mb-4 flex items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0b1223] p-1.5 sm:mb-5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === "live"}
          onClick={() => setActiveSection("live")}
          className={`flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#537cff] sm:text-sm ${
            activeSection === "live"
              ? "border-[#4f7cff]/40 bg-[#172347] text-white shadow-sm"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <span
            className={`size-2 shrink-0 rounded-full bg-[#f43f5e] ${
              liveCount > 0 ? "animate-pulse" : ""
            }`}
          />
          <span>Live</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums ${
              activeSection === "live"
                ? "bg-[#3d1728] text-rose-200"
                : "bg-white/[0.06] text-slate-400"
            }`}
          >
            {liveCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSection === "upcoming"}
          onClick={() => setActiveSection("upcoming")}
          className={`flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#537cff] sm:text-sm ${
            activeSection === "upcoming"
              ? "border-[#4f7cff]/40 bg-[#172347] text-white shadow-sm"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <span>Upcoming</span>
          <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
            {upcomingCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSection === "all"}
          onClick={() => setActiveSection("all")}
          className={`flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#537cff] sm:text-sm ${
            activeSection === "all"
              ? "border-[#4f7cff]/40 bg-[#172347] text-white shadow-sm"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <span>All</span>
          <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
            {allMatchCount}
          </span>
        </button>

        {endedCount > 0 && (
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === "finished"}
            onClick={() => setActiveSection("finished")}
            className={`flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#537cff] sm:text-sm ${
              activeSection === "finished"
                ? "border-amber-400/40 bg-[#251f16] text-amber-200 shadow-sm"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>Finals</span>
            <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
              {endedCount}
            </span>
          </button>
        )}
      </div>

      {/* Swipable Featured Spotlight Carousel */}
      {!trimmedSearch && activeSection !== "finished" && (
        <SportsHeroStage
          spotlightFixtures={spotlightFixtures}
          nowMs={nowMs}
          lowEndMode={lowEndMode}
          onSelectFixture={handleOpenFixture}
        />
      )}

      {/* Section Header: "Live matches" + "Collapse all" */}
      <section aria-labelledby="sports-matches-section-heading">
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <h2
            id="sports-matches-section-heading"
            className="text-lg font-bold tracking-tight text-white sm:text-xl"
          >
            {sectionHeading}
          </h2>

          {visibleGroupKeys.length > 0 && (
            <button
              type="button"
              onClick={toggleCollapseAll}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-white/[0.05] hover:text-white sm:text-sm"
            >
              <svg
                className="size-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m7 15 5 5 5-5" />
                <path d="m7 9 5-5 5 5" />
              </svg>
              <span>{allCollapsed ? "Expand all" : "Collapse all"}</span>
            </button>
          )}
        </div>

        {/* League Accordion List */}
        {activeSection === "finished" ? (
          highlightLeagueGroups.length > 0 ? (
            <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-2 lg:gap-4">
              {highlightLeagueGroups.map((group) => (
                <HighlightLeagueAccordion
                  key={group.key}
                  group={group}
                  collapsed={Boolean(collapsedKeys[group.key])}
                  onToggleCollapse={toggleGroupCollapse}
                  onSelectHighlight={handleOpenHighlight}
                />
              ))}
            </div>
          ) : (
            <EmptySportsState
              onReset={() => {
                setSearchQuery("");
                setActiveSport("all");
                setActiveSection("all");
              }}
            />
          )
        ) : activeGroups.length > 0 ? (
          <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-2 lg:gap-4">
            {activeGroups.map((group) => (
              <LeagueMatchAccordion
                key={group.key}
                group={group}
                collapsed={Boolean(collapsedKeys[group.key])}
                nowMs={nowMs}
                onToggleCollapse={toggleGroupCollapse}
                onSelectFixture={handleOpenFixture}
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
      {selectedFixture && (
        <FixturePlayerModal
          fixture={selectedFixture}
          otherLiveFixtures={allNonIptvLive}
          preferSd={preferSd}
          nowMs={nowMs}
          onToggleSdFirst={toggleSdFirst}
          onSwitchFixture={handleOpenFixture}
          onClose={() => setSelectedFixture(null)}
        />
      )}

      {/* Post-Game Highlights Modal */}
      {selectedHighlight && (
        <HighlightDetailModal
          item={selectedHighlight}
          onClose={() => setSelectedHighlight(null)}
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
    <div className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-[#0c1326]/90 px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl border border-[#4f7cff]/25 bg-[#141f3d] text-[#7ea6ff]">
        <TrophyIcon className="size-6" />
      </span>
      <p className="mt-3.5 text-sm font-semibold text-white">{message}</p>
      <button
        type="button"
        onClick={onReset}
        className="mt-4 min-h-[42px] cursor-pointer rounded-xl bg-gradient-to-r from-[#5582ff] to-[#3964f6] px-5 py-2 text-xs font-bold text-white shadow-[0_6px_18px_rgba(63,108,248,0.4)] transition hover:brightness-110"
      >
        {actionLabel}
      </button>
    </div>
  );
}

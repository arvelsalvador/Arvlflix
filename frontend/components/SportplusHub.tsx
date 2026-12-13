"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import WatchHelpButton from "@/components/WatchHelpButton";
import EmbedServerHint from "@/components/EmbedServerHint";
import { useLowEndMode } from "@/lib/lowEndMode";
import {
  fetchSportplusMatchDetailClient,
  fetchSportplusMatchesClient,
  fetchSportplusSidebarClient,
  type SportplusEmbedStream,
  type SportplusFixture,
  type SportplusMatchDetail,
  type SportplusOddEntry,
  type SportplusTeam,
  type SportplusSidebarSport,
} from "@/lib/sportplus";

const SPORTS_QUALITY_PREF_KEY = "arvlflix_sports_quality_pref";

function isSdEmbedStream(stream: SportplusEmbedStream): boolean {
  if (stream.quality?.toUpperCase() === "SD") return true;
  const combined = `${stream.label ?? ""} ${stream.url ?? ""}`;
  return /\bSD\b|540p|480p|360p|low[-_\s]?res/i.test(combined);
}

function isSlowConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string; downlink?: number };
  };
  const conn = nav.connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  const eff = (conn.effectiveType || "").toLowerCase();
  if (eff === "slow-2g" || eff === "2g" || eff === "3g") return true;
  if (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 3) {
    return true;
  }
  return false;
}

interface SportplusHubProps {
  initialSidebar: SportplusSidebarSport[];
  initialMatches: SportplusFixture[];
}

const AVATAR_GRADIENTS = [
  "from-blue-500/80 to-indigo-700/80",
  "from-emerald-500/80 to-teal-700/80",
  "from-violet-500/80 to-purple-700/80",
  "from-amber-500/80 to-orange-700/80",
  "from-rose-500/80 to-red-700/80",
  "from-cyan-500/80 to-sky-700/80",
];

function teamAvatarGradient(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_GRADIENTS[Math.abs(h) % AVATAR_GRADIENTS.length];
}

function textColorForHex(hex: string | null | undefined): string {
  if (!hex) return "#ffffff";
  const clean = hex.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#ffffff";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.55 ? "#111827" : "#ffffff";
}

function TeamCrest({
  team,
  streamColor,
  className,
}: {
  team: SportplusTeam;
  streamColor?: string | null;
  className: string;
}) {
  const crestUrl = team.espnId ? `/api/img/${team.espnId}` : team.logoUrl ?? null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgFailed = failedUrl !== null && failedUrl === crestUrl;

  if (crestUrl && !imgFailed) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white/[0.06] ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={crestUrl}
          alt=""
          width={48}
          height={48}
          loading="lazy"
          onError={() => setFailedUrl(crestUrl)}
          className="size-full object-contain p-0.5"
        />
      </span>
    );
  }

  const tileColor = team.color ?? streamColor ?? null;
  return (
    <span
      className={
        tileColor
          ? `flex shrink-0 items-center justify-center font-extrabold shadow-sm ${className}`
          : `flex shrink-0 items-center justify-center bg-gradient-to-br text-white shadow-sm ${teamAvatarGradient(team.name)} ${className}`
      }
      style={
        tileColor
          ? { backgroundColor: `#${tileColor}`, color: textColorForHex(tileColor) }
          : undefined
      }
    >
      {teamInitials(team.name)}
    </span>
  );
}

function teamInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function periodPrefix(sportName?: string | null): string {
  const s = (sportName || "").toLowerCase();
  if (s.includes("volleyball") || s.includes("tennis") || s.includes("table tennis")) return "S";
  if (s.includes("basketball") || s.includes("american football")) return "Q";
  if (s.includes("football") || s.includes("soccer")) return "H";
  return "P";
}

function formatTeamLines(name: string): string[] {
  if (name.includes("/")) {
    return name
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [name];
}

function formatStart(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso || "TBD";
  const d = new Date(ts);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (isToday) return `Today · ${time}`;
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatOddLabel(entry: SportplusOddEntry, idx: number): string {
  if (entry.type === 1) return "1";
  if (entry.type === 2) return "X";
  if (entry.type === 3) return "2";
  const raw = (entry.display || "").trim();
  if (/^П1\b/i.test(raw)) return "1";
  if (/^(Х|X|Ничья)\b/i.test(raw)) return "X";
  if (/^П2\b/i.test(raw)) return "2";
  return raw || `#${idx + 1}`;
}

function formatOddValue(entry: SportplusOddEntry): string {
  if (entry.oddsMarketView?.["3"]) return entry.oddsMarketView["3"];
  if (typeof entry.oddsMarket === "number") return entry.oddsMarket.toFixed(2);
  return "—";
}

export default function SportplusHub({
  initialSidebar,
  initialMatches,
}: SportplusHubProps) {
  const [sidebar, setSidebar] = useState<SportplusSidebarSport[]>(initialSidebar);

  const sportsList = useMemo(
    () =>
      sidebar.filter(
        (s) =>
          typeof s.id === "number" &&
          Array.isArray(s.tournaments) &&
          s.tournaments.length > 0
      ),
    [sidebar]
  );

  const { sportNameById, tournamentNameById } = useMemo(() => {
    const sports = new Map<number, string>();
    const tourneys = new Map<number, string>();
    for (const s of sidebar) {
      if (typeof s.id === "number" && s.name) {
        sports.set(s.id, s.name);
      }
      for (const t of s.tournaments ?? []) {
        if (typeof t.id === "number" && t.name && !tourneys.has(t.id)) {
          tourneys.set(t.id, t.name);
        }
      }
    }
    return { sportNameById: sports, tournamentNameById: tourneys };
  }, [sidebar]);

  const [selectedSportId, setSelectedSportId] = useState<number | null>(null);
  const [selectedTournamentId, setSelectedTournamentId] = useState<number | null>(null);
  const [matches, setMatches] = useState<SportplusFixture[]>(initialMatches);
  const [loadingList, setLoadingList] = useState(false);
  const [liveOnly, setLiveOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Client-side fallback if SSR returned empty (e.g. cold backend or transient error)
  useEffect(() => {
    const needSidebar = initialSidebar.length === 0;
    const needMatches = initialMatches.length === 0;
    if (!needSidebar && !needMatches) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled && needMatches) setLoadingList(true);
      Promise.all([
        needSidebar ? fetchSportplusSidebarClient("en") : Promise.resolve(null),
        needMatches ? fetchSportplusMatchesClient({ lang: "en" }) : Promise.resolve(null),
      ])
        .then(([nextSidebar, nextMatches]) => {
          if (cancelled) return;
          if (nextSidebar && nextSidebar.length > 0) setSidebar(nextSidebar);
          if (nextMatches && nextMatches.items.length > 0) setMatches(nextMatches.items);
        })
        .catch(() => {
          // Ignore transient network errors
        })
        .finally(() => {
          if (!cancelled && needMatches) setLoadingList(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [initialSidebar, initialMatches]);

  const [selectedFixture, setSelectedFixture] = useState<SportplusFixture | null>(null);
  const [detail, setDetail] = useState<SportplusMatchDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const activeSport = useMemo(
    () => sportsList.find((s) => Number(s.id) === selectedSportId) ?? null,
    [sportsList, selectedSportId]
  );

  // Put tournaments with live games first so mobile/desktop users find live matches immediately
  const sortedTournaments = useMemo(() => {
    if (!activeSport) return [];
    return [...activeSport.tournaments].sort((a, b) => {
      const aLive = a.cs?.live ?? 0;
      const bLive = b.cs?.live ?? 0;
      if (aLive !== bLive) return bLive - aLive;
      return (b.priority ?? 0) - (a.priority ?? 0);
    });
  }, [activeSport]);

  const loadMatches = useCallback(
    async (sportId: number | null, tournamentId: number | null, silent = false) => {
      if (!silent) setLoadingList(true);
      try {
        const res = await fetchSportplusMatchesClient(
          sportId && tournamentId ? { sportId, tournamentId } : undefined
        );
        setMatches(res.items);
      } finally {
        if (!silent) setLoadingList(false);
      }
    },
    []
  );

  const handleSelectTop = () => {
    setSelectedSportId(null);
    setSelectedTournamentId(null);
    void loadMatches(null, null);
  };

  const handleSelectSport = (sport: SportplusSidebarSport) => {
    const numId = Number(sport.id);
    setSelectedSportId(numId);
    const ordered = [...sport.tournaments].sort(
      (a, b) => (b.cs?.live ?? 0) - (a.cs?.live ?? 0)
    );
    const firstTourney = ordered[0];
    if (firstTourney) {
      setSelectedTournamentId(firstTourney.id);
      void loadMatches(numId, firstTourney.id);
    } else {
      setSelectedTournamentId(null);
    }
  };

  const handleSelectTournament = (sportId: number, tournamentId: number) => {
    setSelectedSportId(sportId);
    setSelectedTournamentId(tournamentId);
    void loadMatches(sportId, tournamentId);
  };

  const buildEmbedDetailFromFixture = useCallback(
    (fixture: SportplusFixture): SportplusMatchDetail | null => {
      if (!fixture.embed_streams || fixture.embed_streams.length === 0) {
        return null;
      }
      return {
        ...fixture,
        end: null,
        uri: null,
        sport_name:
          fixture.sport_name ?? sportNameById.get(fixture.sport_id) ?? null,
        tournament_name:
          fixture.tournament_name ??
          tournamentNameById.get(fixture.tournament_id) ??
          null,
        main_odds: [],
        bookmaker_links: [],
        hls_streams: [],
        embed_streams: fixture.embed_streams,
        regions: [],
        detected_cc: null,
        viewer_cc: null,
        in_region: true,
        player_available: true,
        shard: "ppv-embed",
      };
    },
    [sportNameById, tournamentNameById]
  );

  const loadDetail = useCallback(
    async (fixture: SportplusFixture, silent = false) => {
      const instant = buildEmbedDetailFromFixture(fixture);
      if (instant) {
        setDetail(instant);
        return;
      }
      if (!silent) setLoadingDetail(true);
      try {
        const pbp =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("pbp")
            : null;
        const d = await fetchSportplusMatchDetailClient({
          id: fixture.id,
          sportId: fixture.sport_id,
          tournamentId: fixture.tournament_id,
          pbp,
        });
        if (d) setDetail(d);
      } finally {
        if (!silent) setLoadingDetail(false);
      }
    },
    [buildEmbedDetailFromFixture]
  );

  const handleOpenFixture = (fixture: SportplusFixture) => {
    if (!fixture.is_live) return;
    const wasAlreadyOpen = Boolean(selectedFixture);
    setSelectedFixture(fixture);
    if (!wasAlreadyOpen) {
      try {
        window.history.pushState(
          { ...(window.history.state ?? {}), sportplusModal: fixture.id },
          ""
        );
      } catch {
        // Ignore history errors
      }
    }
    const instant = buildEmbedDetailFromFixture(fixture);
    if (instant) {
      setDetail(instant);
      setLoadingDetail(false);
      return;
    }
    setDetail(null);
    void loadDetail(fixture);
  };

  const handleCloseFixture = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      window.history.state?.sportplusModal !== undefined
    ) {
      window.history.back();
      return;
    }
    setSelectedFixture(null);
  }, []);

  const hasLiveInList = useMemo(() => matches.some((m) => m.is_live), [matches]);
  const liveCountInList = useMemo(
    () => matches.filter((m) => m.is_live).length,
    [matches]
  );

  const visibleMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (liveOnly && !m.is_live) return false;
      if (!q) return true;
      return `${m.home.name} ${m.away.name} ${m.name}`.toLowerCase().includes(q);
    });
  }, [matches, liveOnly, searchQuery]);

  // Pause background polling while a live stream is playing so 100% of CPU & Wi-Fi goes to the video
  const isWatchingStream = Boolean(
    selectedFixture && (detail?.embed_streams?.length ?? 0) > 0
  );

  // Auto-refresh live lists every 30s (paused while tab is hidden or watching a stream)
  useEffect(() => {
    if (!hasLiveInList || isWatchingStream) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void loadMatches(selectedSportId, selectedTournamentId, true);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [hasLiveInList, isWatchingStream, loadMatches, selectedSportId, selectedTournamentId]);

  // Auto-refresh live detail every 20s (paused while tab is hidden or watching a stream)
  useEffect(() => {
    if (!selectedFixture || !detail?.is_live || isWatchingStream) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void loadDetail(selectedFixture, true);
      }
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [selectedFixture, detail?.is_live, isWatchingStream, loadDetail]);

  // Close fullscreen preview on phone Back button (popstate), Escape key, and lock background scroll while open
  useEffect(() => {
    if (!selectedFixture) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleCloseFixture();
    };
    const onPopState = () => {
      if (!window.history.state?.sportplusModal) {
        setSelectedFixture(null);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", onPopState);
    };
  }, [selectedFixture, handleCloseFixture]);

  return (
    <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6 pt-2 pb-16">
      {/* Header matching target design */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/sports"
            className="group inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 transition hover:text-white"
          >
            <span className="transition-transform group-hover:-translate-x-0.5">←</span>
            <span>Live Sports</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              Live Odds
            </span>
            <WatchHelpButton
              variant="global-fixtures"
              className="rounded-full border-white/15 bg-[#0b1630]/60 px-3 py-1 text-xs font-semibold backdrop-blur-md"
            />
          </div>
        </div>

        <div>
          <h1 className="font-[family-name:var(--font-poppins)] text-3xl font-black tracking-tight text-white sm:text-4xl">
            Global <span className="text-[#4F8BFF]">Sports</span>
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            Live streams, real-time scores and odds across global leagues.
          </p>
        </div>

        {/* Unified search + live count pill bar */}
        <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0b1428]/90 px-3.5 py-2 focus-within:border-[#4F8BFF]/60">
          <svg
            className="size-4 shrink-0 text-slate-500"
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
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter teams"
            aria-label="Filter fixtures by team"
            className="h-7 w-full min-w-0 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="cursor-pointer px-1 text-xs text-slate-400 hover:text-white"
            >
              ✕
            </button>
          )}
          <button
            type="button"
            onClick={() => setLiveOnly((v) => !v)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
              liveOnly
                ? "bg-red-600 text-white shadow-[0_0_16px_rgba(239,68,68,0.4)]"
                : "bg-red-500/15 text-red-300 hover:bg-red-500/25"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                liveOnly ? "animate-pulse bg-white" : "bg-red-400"
              }`}
            />
            <span>{liveCountInList} live</span>
          </button>
        </div>
      </div>

      {/* Sport pills */}
      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1.5">
        <button
          type="button"
          onClick={handleSelectTop}
          className={`shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            selectedSportId === null
              ? "bg-[#4F8BFF] text-white shadow-[0_0_20px_rgba(79,139,255,0.45)]"
              : "border border-white/12 bg-[#0b1630]/65 text-slate-300 hover:border-white/25 hover:text-white"
          }`}
        >
          Top Live
        </button>
        {sportsList.slice(0, 14).map((sport) => {
          const isActive = selectedSportId === Number(sport.id);
          const liveCount = sport.cs?.live ?? 0;
          return (
            <button
              key={sport.id}
              type="button"
              onClick={() => handleSelectSport(sport)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? "bg-[#4F8BFF] text-white shadow-[0_0_20px_rgba(79,139,255,0.45)]"
                  : "border border-white/12 bg-[#0b1630]/65 text-slate-300 hover:border-white/25 hover:text-white"
              }`}
            >
              <span>{sport.name}</span>
              {liveCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    isActive ? "bg-white/25 text-white" : "bg-[#2F6BFF] text-white"
                  }`}
                >
                  {liveCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Compact mobile tournament pills (replaces tall vertical list on < lg screens) */}
      {activeSport && sortedTournaments.length > 0 && (
        <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
          {sortedTournaments.slice(0, 24).map((t) => {
            const isActive = selectedTournamentId === t.id;
            const live = t.cs?.live ?? 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTournament(Number(activeSport.id), t.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  isActive
                    ? "border-[#4F8BFF]/70 bg-[#4F8BFF]/20 text-white"
                    : "border-white/10 bg-[#0b1630]/55 text-slate-300 hover:border-white/25"
                }`}
              >
                <span className="max-w-[160px] truncate">{t.name}</span>
                {live > 0 && (
                  <span className="rounded-full bg-[#2F6BFF] px-1.5 py-0.2 text-[9px] font-bold text-white">
                    {live}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Main content grid */}
      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Desktop tournament sidebar */}
        {activeSport && (
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-20 rounded-2xl border border-white/10 bg-[#081229]/75 p-3 backdrop-blur-md">
              <div className="mb-2.5 flex items-center justify-between px-1">
                <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  {activeSport.name}
                </p>
                <span className="text-[10px] text-slate-500">
                  {sortedTournaments.length} leagues
                </span>
              </div>
              <div className="max-h-[calc(100vh-14rem)] space-y-1 overflow-y-auto pr-1">
                {sortedTournaments.slice(0, 50).map((t) => {
                  const isActive = selectedTournamentId === t.id;
                  const live = t.cs?.live ?? 0;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSelectTournament(Number(activeSport.id), t.id)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                        isActive
                          ? "bg-[#4F8BFF]/20 font-semibold text-white ring-1 ring-[#4F8BFF]/50"
                          : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
                      }`}
                    >
                      <span className="truncate">{t.name}</span>
                      {live > 0 && (
                        <span className="shrink-0 rounded-full bg-[#2F6BFF] px-2 py-0.5 text-[10px] font-bold text-white">
                          {live} LIVE
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        )}

        {/* Fixtures list */}
        <section className={activeSport ? "lg:col-span-9" : "lg:col-span-12"}>
          {loadingList ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 rounded-2xl border border-white/10 bg-[#081229]/60 arvl-shimmer"
                />
              ))}
            </div>
          ) : visibleMatches.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#081229]/60 p-8 text-center">
              <p className="text-sm font-semibold text-white">No fixtures match</p>
              <p className="mt-1 text-xs text-slate-400">
                {liveOnly
                  ? "No live games in this league right now. Turn off the Live filter to see upcoming matches."
                  : "Try selecting another sport or league above."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {visibleMatches.map((fixture) => {
                const isSelected = selectedFixture?.id === fixture.id;
                const oddsEntries = fixture.odds?.e?.slice(0, 3) ?? [];
                const sportLabel = sportNameById.get(fixture.sport_id) ?? null;
                const tournamentLabel = tournamentNameById.get(fixture.tournament_id) ?? null;
                const pPrefix = periodPrefix(sportLabel);
                const homeLines = formatTeamLines(fixture.home.name);
                const awayLines = formatTeamLines(fixture.away.name);
                const hasScores =
                  fixture.home_score !== null && fixture.away_score !== null;
                const homeLeading =
                  hasScores && (fixture.home_score ?? 0) > (fixture.away_score ?? 0);
                const awayLeading =
                  hasScores && (fixture.away_score ?? 0) > (fixture.home_score ?? 0);

                const isPlayable = Boolean(fixture.is_live);
                return (
                  <div
                    key={fixture.id}
                    role={isPlayable ? "button" : undefined}
                    tabIndex={isPlayable ? 0 : undefined}
                    aria-disabled={isPlayable ? undefined : "true"}
                    onClick={isPlayable ? () => handleOpenFixture(fixture) : undefined}
                    onKeyDown={
                      isPlayable
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleOpenFixture(fixture);
                            }
                          }
                        : undefined
                    }
                    className={`group w-full rounded-2xl border p-4 text-left transition duration-150 ${
                      !isPlayable
                        ? "cursor-not-allowed border-white/[0.06] bg-[#0b1428]/70 opacity-75 select-none"
                        : isSelected
                          ? "cursor-pointer border-[#4F8BFF] bg-[#0e1b36] shadow-[0_0_24px_rgba(79,139,255,0.2)]"
                          : "cursor-pointer border-white/[0.08] bg-[#0b1428]/90 hover:border-white/20 hover:bg-[#0e1a33]"
                    }`}
                  >
                    {/* Card Header: LIVE + Sport / Tournament on left, Blue Watch button on right */}
                    <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] pb-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {fixture.is_live ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DC0000] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase shadow-[0_0_12px_rgba(220,0,0,0.55)]">
                              <span className="size-1.5 animate-pulse rounded-full bg-white" />
                              Live
                            </span>
                          ) : (
                            <>
                              <span className="rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                                Upcoming
                              </span>
                              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-semibold text-slate-400">
                                {formatStart(fixture.start)}
                              </span>
                            </>
                          )}
                          {sportLabel && (
                            <span className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                              {sportLabel}
                            </span>
                          )}
                        </div>
                        {tournamentLabel && (
                          <p className="mt-1.5 truncate text-xs text-slate-400">
                            {tournamentLabel}
                          </p>
                        )}
                      </div>

                      {isPlayable ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenFixture(fixture);
                          }}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2F6BFF] px-4 py-2.5 text-xs font-bold text-white shadow-[0_4px_18px_rgba(47,107,255,0.35)] transition hover:bg-[#3f79ff] active:scale-[0.98]"
                        >
                          <span className="text-[10px]">▶</span>
                          <span>Watch</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="inline-flex shrink-0 cursor-not-allowed items-center rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-slate-400"
                        >
                          Upcoming
                        </button>
                      )}
                    </div>

                    {/* Scoreboard Table inside card */}
                    <div className="mt-3">
                      {hasScores && (
                        <div className="mb-2 flex items-center justify-end gap-3 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                          {fixture.score.map((p) => (
                            <span
                              key={p.period}
                              className="w-6 text-center font-mono"
                            >
                              {pPrefix}
                              {p.period}
                            </span>
                          ))}
                          <span className="w-9 text-right font-mono">TOT</span>
                        </div>
                      )}

                      <div className="space-y-3">
                        {/* Home Row */}
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <TeamCrest
                              team={fixture.home}
                              streamColor={fixture.home_color}
                              className="size-9 rounded-xl text-xs"
                            />
                            <div className="min-w-0 leading-snug">
                              {homeLines.map((line, idx) => (
                                <p
                                  key={idx}
                                  className="truncate text-[14px] font-bold text-white"
                                >
                                  {line}
                                </p>
                              ))}
                            </div>
                          </div>

                          {hasScores && (
                            <div className="flex shrink-0 items-center gap-3">
                              {fixture.score.map((p) => (
                                <span
                                  key={p.period}
                                  className="w-6 text-center font-mono text-xs font-medium text-slate-400 tabular-nums"
                                >
                                  {p.home ?? "–"}
                                </span>
                              ))}
                              <span
                                className={`w-9 text-right font-mono text-xl font-extrabold tabular-nums ${
                                  homeLeading ? "text-[#4F8BFF]" : "text-white"
                                }`}
                              >
                                {fixture.home_score}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Away Row */}
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <TeamCrest
                              team={fixture.away}
                              streamColor={fixture.away_color}
                              className="size-9 rounded-xl text-xs"
                            />
                            <div className="min-w-0 leading-snug">
                              {awayLines.map((line, idx) => (
                                <p
                                  key={idx}
                                  className="truncate text-[14px] font-medium text-slate-200"
                                >
                                  {line}
                                </p>
                              ))}
                            </div>
                          </div>

                          {hasScores && (
                            <div className="flex shrink-0 items-center gap-3">
                              {fixture.score.map((p) => (
                                <span
                                  key={p.period}
                                  className="w-6 text-center font-mono text-xs font-medium text-slate-400 tabular-nums"
                                >
                                  {p.away ?? "–"}
                                </span>
                              ))}
                              <span
                                className={`w-9 text-right font-mono text-xl font-extrabold tabular-nums ${
                                  awayLeading ? "text-[#4F8BFF]" : "text-white"
                                }`}
                              >
                                {fixture.away_score}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Odds pills */}
                    {oddsEntries.length > 0 && (
                      <div className="mt-3.5 grid grid-cols-3 gap-1.5 border-t border-white/[0.06] pt-3">
                        {oddsEntries.map((odd, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-lg bg-black/30 px-2.5 py-1 text-[11px]"
                          >
                            <span className="font-medium text-slate-400">
                              {formatOddLabel(odd, idx)}
                            </span>
                            <span className="font-mono font-bold text-emerald-300">
                              {formatOddValue(odd)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Fullscreen Match Center overlay portaled to document.body to escape <main z-20> stacking context */}
      {selectedFixture &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedFixture.home.name} vs ${selectedFixture.away.name}`}
            className="animate-arvl-page-in fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-[#050b1f] text-white"
          >
            <div className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#050b1f]/95 backdrop-blur-md">
              <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
                <button
                  type="button"
                  onClick={handleCloseFixture}
                  className="group inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#0b1630]/90 px-4 py-2 text-xs font-semibold text-white transition hover:border-[#4F8BFF]/60 hover:bg-[#13254d]"
                >
                  <span className="transition-transform group-hover:-translate-x-0.5">←</span>
                  <span>Fixtures</span>
                </button>
                <span className="truncate text-[11px] font-bold tracking-[0.2em] text-slate-400 uppercase">
                  Match Center
                </span>
                <div className="flex items-center gap-2">
                  <WatchHelpButton
                    variant="global-fixtures"
                    className="rounded-full border-white/15 bg-[#0b1630]/90 px-3 py-1.5 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={handleCloseFixture}
                    aria-label="Close fullscreen preview"
                    className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[#0b1630]/90 text-sm font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/10 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>

            <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-4 pb-12 sm:px-6 sm:py-6">
              {loadingDetail && !detail ? (
                <DetailSkeleton />
              ) : !detail ? (
                <p className="py-16 text-center text-sm text-slate-400">
                  Could not load fixture details right now.
                </p>
              ) : (
                <MatchDetailCard detail={detail} />
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-3 py-2">
      <div className="h-5 w-2/3 rounded bg-white/10" />
      <div className="aspect-video w-full rounded-xl bg-white/5 arvl-shimmer" />
      <div className="h-16 rounded-xl bg-white/5 arvl-shimmer" />
    </div>
  );
}

function MatchDetailCard({ detail }: { detail: SportplusMatchDetail }) {
  const { lowEndMode } = useLowEndMode();
  const [activeStreamIdx, setActiveStreamIdx] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [sdPref, setSdPref] = useState<"auto" | "sd" | "hd">(() => {
    if (typeof window === "undefined") return "auto";
    try {
      const raw = window.localStorage.getItem(SPORTS_QUALITY_PREF_KEY);
      return raw === "sd" || raw === "hd" ? raw : "auto";
    } catch {
      return "auto";
    }
  });
  const rawEmbedStreams = detail.embed_streams ?? [];
  const preferSd =
    sdPref === "sd" || (sdPref === "auto" && (lowEndMode || isSlowConnection()));
  const hasSdStream = useMemo(
    () => rawEmbedStreams.some(isSdEmbedStream),
    [rawEmbedStreams]
  );
  const embedStreams = useMemo(() => {
    if (!preferSd) return rawEmbedStreams;
    const sd: SportplusEmbedStream[] = [];
    const hd: SportplusEmbedStream[] = [];
    for (const s of rawEmbedStreams) {
      if (isSdEmbedStream(s)) sd.push(s);
      else hd.push(s);
    }
    return [...sd, ...hd];
  }, [rawEmbedStreams, preferSd]);
  const canPlayEmbed = embedStreams.length > 0;
  const canPlayLive = canPlayEmbed;
  const currentEmbed = embedStreams[activeStreamIdx] ?? embedStreams[0] ?? null;
  const hasScores = detail.home_score !== null && detail.away_score !== null;

  // Play-on-click: no iframe exists until the user presses play. Failover
  // candidates are parents/failovers only; substreams are variants that are
  // selectable only after a parent is already playing.
  const [started, setStarted] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [failoverNotice, setFailoverNotice] = useState<string | null>(null);
  const candidateIndices = useMemo(
    () =>
      embedStreams
        .map((s, i) => ({ kind: s.kind, i }))
        .filter((x) => x.kind !== "variant")
        .map((x) => x.i),
    [embedStreams]
  );

  const advanceToNextCandidate = useCallback(() => {
    const pos = candidateIndices.indexOf(activeStreamIdx);
    const next = pos >= 0 && pos + 1 < candidateIndices.length ? candidateIndices[pos + 1] : undefined;
    if (next === undefined) {
      setFailoverNotice("No other source available");
      return;
    }
    setActiveStreamIdx(next);
    setIframeLoaded(false);
    setFailoverNotice("Trying another source…");
  }, [candidateIndices, activeStreamIdx]);

  const handleSelectStream = useCallback((idx: number) => {
    setActiveStreamIdx(idx);
    setStarted(true);
    setIframeLoaded(false);
    setFailoverNotice(null);
  }, []);

  useEffect(() => {
    if (!started || iframeLoaded || !currentEmbed) return;
    const timer = window.setTimeout(advanceToNextCandidate, 15_000);
    return () => window.clearTimeout(timer);
  }, [started, iframeLoaded, currentEmbed, activeStreamIdx, advanceToNextCandidate]);

  const toggleSdFirst = () => {
    const next = preferSd ? "hd" : "sd";
    setSdPref(next);
    setActiveStreamIdx(0);
    setIframeLoaded(false);
    try {
      window.localStorage.setItem(SPORTS_QUALITY_PREF_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const [prevDetailId, setPrevDetailId] = useState(detail.id);
  if (prevDetailId !== detail.id) {
    setPrevDetailId(detail.id);
    setActiveStreamIdx(0);
    setStarted(false);
    setIframeLoaded(false);
    setFailoverNotice(null);
  }

  return (
    <div className="space-y-4">
      {/* Hero Scoreboard Card */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b1428]/90 p-4">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-2">
            {detail.sport_name && (
              <span className="shrink-0 rounded-md bg-white/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-slate-200 uppercase">
                {detail.sport_name}
              </span>
            )}
            {detail.tournament_name && (
              <span className="truncate text-xs text-slate-400">
                {detail.tournament_name}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          {/* Home Team */}
          <div className="flex flex-col items-center text-center">
            <TeamCrest
              team={detail.home}
              streamColor={detail.home_color}
              className="size-12 rounded-2xl text-sm shadow-md"
            />
            <p className="mt-2 line-clamp-2 text-xs sm:text-sm font-bold text-white">
              {detail.home.name}
            </p>
          </div>

          {/* Center Score & Status */}
          <div className="flex flex-col items-center">
            {hasScores ? (
              <div className="flex items-center gap-2 font-mono text-3xl sm:text-4xl font-black tracking-tight text-white tabular-nums">
                <span>{detail.home_score}</span>
                <span className="text-slate-500">:</span>
                <span>{detail.away_score}</span>
              </div>
            ) : (
              <span className="text-lg font-extrabold tracking-widest text-slate-400 uppercase">
                VS
              </span>
            )}
            {detail.is_live ? (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-red-400 uppercase">
                <span className="size-1.5 animate-pulse rounded-full bg-red-400" />
                In Progress
              </span>
            ) : (
              <span className="mt-2 rounded-full bg-white/[0.07] px-2.5 py-0.5 text-[10px] font-semibold text-slate-300">
                {formatStart(detail.start)}
              </span>
            )}
          </div>

          {/* Away Team */}
          <div className="flex flex-col items-center text-center">
            <TeamCrest
              team={detail.away}
              streamColor={detail.away_color}
              className="size-12 rounded-2xl text-sm shadow-md"
            />
            <p className="mt-2 line-clamp-2 text-xs sm:text-sm font-bold text-white">
              {detail.away.name}
            </p>
          </div>
        </div>
      </div>

      {/* Third-party embed player: poster + play button first, iframe only after click */}
      {canPlayEmbed && currentEmbed && (
        <div className="space-y-3">
          {failoverNotice && (
            <p role="status" className="text-xs font-semibold text-amber-300">
              {failoverNotice}
            </p>
          )}
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-black shadow-2xl">
            {!started ? (
              <button
                type="button"
                onClick={() => {
                  setStarted(true);
                  setIframeLoaded(false);
                }}
                aria-label={`Play ${detail.name}`}
                className="group absolute inset-0 h-full w-full cursor-pointer"
              >
                {detail.poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={detail.poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <span className="absolute inset-0 bg-gradient-to-br from-[#0b2a5b] via-[#081a3a] to-black" />
                )}
                <span className="absolute inset-0 bg-black/45 transition group-hover:bg-black/35" />
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                  <span className="flex size-16 items-center justify-center rounded-full bg-[#2F6BFF] text-xl text-white shadow-[0_8px_30px_rgba(47,107,255,0.5)] transition group-hover:scale-105">
                    ▶
                  </span>
                  <span className="text-xs font-bold tracking-wide text-white">Play</span>
                </span>
              </button>
            ) : (
              <>
                <iframe
                  key={`${currentEmbed.url}::${reloadNonce}`}
                  src={currentEmbed.url}
                  title={`${detail.name} — ${currentEmbed.label}`}
                  className="h-full w-full border-0"
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  referrerPolicy="origin"
                  onLoad={() => {
                    setIframeLoaded(true);
                    setFailoverNotice(null);
                  }}
                  onError={() => advanceToNextCandidate()}
                />
                {!iframeLoaded && (
                  <div aria-hidden="true" className="arvl-shimmer absolute inset-0 bg-[#0b1428]" />
                )}
                <EmbedServerHint
                  servers={embedStreams.map((stream) => stream.label)}
                  selectedServer={activeStreamIdx}
                  onSelectServer={handleSelectStream}
                  onReload={() => {
                    setIframeLoaded(false);
                    setReloadNonce((n) => n + 1);
                  }}
                />
              </>
            )}
          </div>
          {started && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
              {embedStreams.map((stream, idx) => (
                <button
                  key={stream.url}
                  type="button"
                  onClick={() => handleSelectStream(idx)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    idx === activeStreamIdx
                      ? "bg-[#4F8BFF] text-white shadow-[0_0_18px_rgba(79,139,255,0.45)]"
                      : "border border-white/10 bg-[#0b1428]/90 text-slate-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span>{stream.label}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {candidateIndices.length > 1 && (
                <button
                  type="button"
                  onClick={() => advanceToNextCandidate()}
                  className="cursor-pointer rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-white/30 hover:text-white"
                >
                  Next Stream
                </button>
              )}
              {hasSdStream && (
                <button
                  type="button"
                  onClick={toggleSdFirst}
                  title="Prefer lower-resolution SD streams for smoother playback on slower internet"
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    preferSd
                      ? "border-emerald-500/70 bg-emerald-600/20 text-emerald-300"
                      : "border-white/15 text-zinc-400 hover:border-white/30 hover:text-white"
                  }`}
                >
                  {preferSd ? "SD First: ON" : "SD First: OFF"}
                </button>
              )}
              <a
                href={currentEmbed.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/30 hover:text-white"
              >
                Open in new tab ↗
              </a>
            </div>
          </div>
          )}
        </div>
      )}

      {/* Ended match replay & highlights fallback when live stream is no longer active */}
      {!canPlayEmbed && !detail.is_live && hasScores && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0b1428]/90 p-5 text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/20 px-3 py-0.5 text-[11px] font-semibold text-red-300 uppercase">
            Match Ended · Highlights &amp; Replay
          </span>
          <p className="text-sm font-semibold text-white">
            Live stream has ended for {detail.home.name} vs {detail.away.name}
          </p>
          <p className="text-xs text-slate-400">
            Watch the game highlights or search for a full replay on YouTube.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${detail.home.name} vs ${detail.away.name} highlights`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2F6BFF] hover:bg-[#3B7BFF] px-4 py-2 text-xs font-semibold text-white transition"
            >
              <span>Watch Highlights ↗</span>
            </a>
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${detail.home.name} vs ${detail.away.name} full game replay`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-4 py-2 text-xs font-semibold text-slate-200 transition"
            >
              <span>Full Game Replay ↗</span>
            </a>
          </div>
        </div>
      )}

      {/* Tabular period scoreboard */}
      {detail.score.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b1428]/90">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  <th className="px-4 py-2.5">Team</th>
                  {detail.score.map((p) => (
                    <th key={p.period} className="px-2.5 py-2.5 text-center font-mono">
                      P{p.period}
                    </th>
                  ))}
                  {hasScores && (
                    <th className="px-4 py-2.5 text-right font-mono text-[#4F8BFF]">T</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                <tr>
                  <td className="max-w-[160px] truncate px-4 py-3 font-bold text-white">
                    {detail.home.name}
                  </td>
                  {detail.score.map((p) => (
                    <td
                      key={p.period}
                      className="px-2.5 py-3 text-center font-mono text-slate-300"
                    >
                      {p.home ?? "–"}
                    </td>
                  ))}
                  {hasScores && (
                    <td className="px-4 py-3 text-right font-mono text-sm font-extrabold text-[#4F8BFF]">
                      {detail.home_score}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="max-w-[160px] truncate px-4 py-3 font-bold text-slate-100">
                    {detail.away.name}
                  </td>
                  {detail.score.map((p) => (
                    <td
                      key={p.period}
                      className="px-2.5 py-3 text-center font-mono text-slate-300"
                    >
                      {p.away ?? "–"}
                    </td>
                  ))}
                  {hasScores && (
                    <td className="px-4 py-3 text-right font-mono text-sm font-extrabold text-[#4F8BFF]">
                      {detail.away_score}
                    </td>
                  )}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Match odds */}
      {detail.main_odds.length > 0 && (
        <div>
          <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Match Odds
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {detail.main_odds.slice(0, 3).map((odd, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-white/[0.08] bg-[#0b1428]/90 p-2.5 text-center"
              >
                <div className="text-[11px] font-medium text-slate-400">
                  {formatOddLabel(odd, idx)}
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-emerald-300">
                  {formatOddValue(odd)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Region-aware external bookmaker links — NEVER render an empty video frame */}
      <div className="pt-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">
            {canPlayLive ? "More Ways to Watch" : "Bookmaker Links"}
          </p>
          {!detail.in_region && (
            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              Links only{detail.viewer_cc ? ` (${detail.viewer_cc.toUpperCase()})` : ""}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {canPlayLive
            ? "Alternative bookmaker pages open in a new tab."
            : detail.in_region
              ? "No live video feed is active yet. External bookmaker links open in a new tab."
              : "Streaming player is unavailable in your region. External bookmaker links open in a new tab."}
        </p>

        {detail.bookmaker_links.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            No external links listed for this fixture.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {detail.bookmaker_links.map((link, idx) => {
              const isOddLast =
                detail.bookmaker_links.length % 2 === 1 &&
                idx === detail.bookmaker_links.length - 1;
              return (
                <a
                  key={`${link.id}-${link.url}`}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#0b1428]/90 px-4 py-3 text-xs font-bold text-white transition hover:border-[#4F8BFF]/55 hover:bg-[#102042] ${
                    isOddLast ? "col-span-2" : ""
                  }`}
                >
                  <span className="truncate">{link.name}</span>
                  <span className="shrink-0 text-xs text-[#4F8BFF]">↗</span>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

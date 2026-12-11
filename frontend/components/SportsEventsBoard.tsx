"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import TvRemoteNavigation from "@/components/TvRemoteNavigation";
import ScrollableFilterRow from "@/components/ScrollableFilterRow";
import SportsSidebarTables, {
  WinLossTriggerButton,
} from "@/components/SportsSidebarTables";
import WatchHelpButton from "@/components/WatchHelpButton";
import {
  SPORTS_LEAGUES,
  getMatchOutcome,
  getMirrorCount,
  type SportsEvent,
} from "@/lib/sports";

const LEAGUE_ORDER = SPORTS_LEAGUES.map((l) => l.id as string);
const ALLOWED_LEAGUES = new Set(LEAGUE_ORDER);
const LEAGUE_LABELS: Record<string, string> = Object.fromEntries(
  SPORTS_LEAGUES.map((l) => [l.id, l.label])
);

const MULTI_WORD_NICKNAMES = [
  "Trail Blazers",
  "Blue Jackets",
  "Red Wings",
  "Maple Leafs",
  "Golden Knights",
  "Red Sox",
  "White Sox",
  "Blue Jays",
];

const TEAM_GRADIENTS = [
  "from-[#2563EB]/45 via-[#1E3A8A]/65 to-[#0F172A]/90",
  "from-[#7C3AED]/45 via-[#4C1D95]/65 to-[#0F172A]/90",
  "from-[#059669]/45 via-[#065F46]/65 to-[#0F172A]/90",
  "from-[#DC2626]/45 via-[#7F1D1D]/65 to-[#0F172A]/90",
  "from-[#D97706]/45 via-[#78350F]/65 to-[#0F172A]/90",
  "from-[#0891B2]/45 via-[#155E75]/65 to-[#0F172A]/90",
  "from-[#4F46E5]/45 via-[#312E81]/65 to-[#0F172A]/90",
  "from-[#DB2777]/45 via-[#831843]/65 to-[#0F172A]/90",
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function getTeamGradient(name: string): string {
  return TEAM_GRADIENTS[hashString(name) % TEAM_GRADIENTS.length];
}

function getLeagueLabel(league: string): string {
  const key = league.trim().toLowerCase();
  return LEAGUE_LABELS[key] || league.toUpperCase();
}

function groupByLeague(
  list: SportsEvent[]
): Array<{ key: string; label: string; events: SportsEvent[] }> {
  const byLeague = new Map<string, SportsEvent[]>();
  for (const e of list) {
    const key = e.league.trim().toLowerCase();
    const bucket = byLeague.get(key) ?? [];
    bucket.push(e);
    byLeague.set(key, bucket);
  }
  return [...byLeague.entries()]
    .sort(([a], [b]) => {
      const ia = LEAGUE_ORDER.indexOf(a);
      const ib = LEAGUE_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    })
    .map(([key, events]) => ({
      key,
      label: getLeagueLabel(key),
      events,
    }));
}

function splitTeamName(fullName: string): { city: string; nickname: string } {
  const trimmed = fullName.trim();
  for (const multi of MULTI_WORD_NICKNAMES) {
    if (trimmed.toLowerCase().endsWith(multi.toLowerCase())) {
      const city = trimmed.slice(0, trimmed.length - multi.length).trim();
      return { city, nickname: multi };
    }
  }
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) {
    return { city: "", nickname: trimmed };
  }
  const nickname = parts[parts.length - 1];
  const city = parts.slice(0, -1).join(" ");
  return { city, nickname };
}

function getTeamAbbr(name: string, abbr?: string | null): string {
  if (abbr && abbr.trim()) return abbr.trim().toUpperCase().slice(0, 4);
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

function getLocalDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "tbd";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateGroupParts(
  iso: string,
  now: Date
): { primary: string; secondary: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { primary: "Upcoming", secondary: "TBD" };

  const eventDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (eventDay.getTime() - today.getTime()) / (24 * 60 * 60 * 1000)
  );

  const shortDate = d.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  if (diffDays === 0) return { primary: "Today", secondary: shortDate };
  if (diffDays === 1) return { primary: "Tomorrow", secondary: shortDate };
  if (diffDays === -1) return { primary: "Yesterday", secondary: shortDate };

  const weekday = d.toLocaleDateString([], { weekday: "long" });
  const monthDay = d.toLocaleDateString([], { month: "short", day: "numeric" });
  return { primary: weekday, secondary: monthDay };
}

function formatTimeParts(iso: string): { time: string; period: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { time: "TBD", period: "" };
  const formatted = d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const match = formatted.match(/^([\d:]+)\s*([APMapm]+)?$/);
  if (!match) return { time: formatted, period: "" };
  return {
    time: match[1],
    period: (match[2] ?? "").toUpperCase(),
  };
}

function TeamEmblem({
  name,
  abbr,
  logo,
}: {
  name: string;
  abbr?: string | null;
  logo?: string | null;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const { city, nickname } = splitTeamName(name);
  const shortCode = getTeamAbbr(name, abbr);
  const gradient = getTeamGradient(name);

  return (
    <div className="flex flex-col items-center text-center min-w-0">
      {logo && !imgFailed ? (
        <div className="relative flex size-12 sm:size-16 items-center justify-center">
          <Image
            src={logo}
            alt={name}
            width={64}
            height={64}
            unoptimized
            onError={() => setImgFailed(true)}
            className="size-12 sm:size-16 object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)] transition-transform duration-300 ease-out group-hover:scale-105"
          />
        </div>
      ) : (
        <div
          className={`relative flex size-12 sm:size-16 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br ${gradient} shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_8px_20px_rgba(0,0,0,0.45)]`}
        >
          <span className="text-xs sm:text-sm font-extrabold tracking-wide text-white">
            {shortCode}
          </span>
        </div>
      )}
      <div className="mt-2 sm:mt-2.5 min-h-[30px] sm:min-h-[34px] max-w-full px-0.5">
        {city && (
          <p className="truncate text-[10px] sm:text-[11px] leading-tight text-slate-400">
            {city}
          </p>
        )}
        <p className="truncate text-xs sm:text-[13px] font-bold leading-snug text-white transition-colors group-hover:text-[#7AA4FF]">
          {nickname}
        </p>
      </div>
    </div>
  );
}

function SportsEventCard({
  event: e,
}: {
  event: SportsEvent;
}) {
  const mirrorCount = getMirrorCount(e);
  const isLive = e.status === "in";
  const isEnded = e.status === "post";
  const isUpcoming = !isLive && !isEnded;
  const outcome = getMatchOutcome(e);
  const { time, period } = formatTimeParts(e.starts_at);
  const upcomingDateLabel = (() => {
    const d = new Date(e.starts_at);
    if (Number.isNaN(d.getTime())) return "TBD";
    const datePart = d.toLocaleDateString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    return `${datePart} · ${time}${period ? ` ${period}` : ""}`;
  })();

  const cardBody = (
    <>
      {/* Top Row: League pill + Time / Status */}
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-md border border-[#4F8BFF]/25 bg-[#13254d]/80 px-2 py-0.5 text-[11px] font-bold tracking-wider text-[#7BA8FF] uppercase">
          {getLeagueLabel(e.league)}
        </span>

        {isLive ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase shadow-[0_0_12px_rgba(239,68,68,0.5)]">
            <span className="size-1.5 animate-pulse rounded-full bg-white" />
            LIVE
          </span>
        ) : isEnded ? (
          <div className="flex items-center gap-1.5">
            {e.home_score && e.away_score && (
              <span className="text-xs font-bold text-white tabular-nums">
                <span
                  className={
                    outcome.winner === "home"
                      ? "text-emerald-400"
                      : outcome.winner === "away"
                        ? "text-slate-400"
                        : "text-white"
                  }
                >
                  {e.home_score}
                </span>
                <span className="mx-1 text-slate-500">–</span>
                <span
                  className={
                    outcome.winner === "away"
                      ? "text-emerald-400"
                      : outcome.winner === "home"
                        ? "text-slate-400"
                        : "text-white"
                  }
                >
                  {e.away_score}
                </span>
              </span>
            )}
            <span className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
              FINAL
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-white/15 bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-300 uppercase">
              Upcoming
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-sm font-bold tracking-tight text-white">
                {time}
              </span>
              {period && (
                <span className="text-[10px] font-semibold tracking-wider text-slate-400">
                  {period}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Center Matchup Emblems */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-3 sm:py-5">
        <TeamEmblem name={e.home} abbr={e.home_abbr} logo={e.home_logo} />
        <span className="pb-6 sm:pb-7 text-[10px] sm:text-[11px] font-bold tracking-widest text-slate-500 uppercase">
          VS
        </span>
        <TeamEmblem name={e.away} abbr={e.away_abbr} logo={e.away_logo} />
      </div>

      {/* Bottom Footer Row */}
      <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`size-1.5 shrink-0 rounded-full ${
              isLive
                ? "bg-emerald-400"
                : isEnded
                  ? "bg-[#4F8BFF]"
                  : "bg-slate-500"
            }`}
          />
          <span
            className={`truncate text-xs font-medium ${
              isLive
                ? "text-emerald-400"
                : isEnded
                  ? "text-slate-300"
                  : "text-slate-400"
            }`}
          >
            {isLive
              ? mirrorCount > 0
                ? `${mirrorCount} ${mirrorCount === 1 ? "mirror" : "mirrors"}`
                : "Finding streams"
              : isEnded
                ? "Game highlights"
                : upcomingDateLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isLive ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#4F8BFF] px-3 py-1.5 text-xs font-semibold text-white transition group-hover:bg-[#3B7BFF]">
              Watch live
            </span>
          ) : isEnded ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition group-hover:border-[#4F8BFF]/50 group-hover:bg-[#4F8BFF]/15 group-hover:text-white">
              <svg
                className="size-3.5"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
              Highlights
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-400">
              Upcoming
            </span>
          )}
        </div>
      </div>
    </>
  );

  if (isUpcoming) {
    return (
      <div
        aria-disabled="true"
        className="flex flex-col justify-between overflow-hidden rounded-xl sm:rounded-2xl border border-white/[0.07] bg-[#0a152e]/75 p-3 sm:p-4 opacity-80 cursor-not-allowed select-none"
      >
        {cardBody}
      </div>
    );
  }

  return (
    <Link
      href={`/sports/${e.slug}`}
      className="arvl-poster-hover group flex flex-col justify-between overflow-hidden rounded-xl sm:rounded-2xl border border-white/[0.09] bg-[#0a152e]/95 p-3 sm:p-4 hover:bg-[#0d1c3d]/95"
    >
      {cardBody}
    </Link>
  );
}

function LeagueSubheader({ label }: { label: string }) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <span className="rounded-md border border-[#4F8BFF]/25 bg-[#13254d]/80 px-2.5 py-0.5 text-xs font-bold tracking-wider text-[#7BA8FF] uppercase">
        {label}
      </span>
    </div>
  );
}

function SectionLeagueFilterBar({
  value,
  onChange,
  counts,
}: {
  value: string;
  onChange: (next: string) => void;
  counts: Record<string, number>;
}) {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const options = [
    { id: "all", label: "All", count: total },
    ...SPORTS_LEAGUES.map((l) => ({
      id: l.id,
      label: l.label,
      count: counts[l.id] ?? 0,
    })),
  ];

  return (
    <ScrollableFilterRow innerClassName="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 sm:overflow-visible">
      {options.map((opt) => {
        const isActive = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1 text-xs font-semibold transition ${
              isActive
                ? "bg-[#4F8BFF] text-white shadow-[0_0_16px_rgba(79,139,255,0.4)]"
                : "border border-white/12 bg-[#0b1630]/55 text-slate-300 backdrop-blur-sm hover:border-white/25 hover:text-white"
            }`}
          >
            <span>{opt.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                isActive
                  ? "bg-white/20 text-white"
                  : "bg-white/[0.08] text-slate-400"
              }`}
            >
              {opt.count}
            </span>
          </button>
        );
      })}
    </ScrollableFilterRow>
  );
}

interface SportsEventsBoardProps {
  initialEvents: SportsEvent[];
  league?: string;
}

export default function SportsEventsBoard({
  initialEvents,
  league,
}: SportsEventsBoardProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const initialLeague =
    league && league.trim().toLowerCase() !== "all"
      ? league.trim().toLowerCase()
      : "all";
  const [events, setEvents] = useState<SportsEvent[]>(initialEvents);
  const [retrying, setRetrying] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLeague, setSelectedLeague] = useState<string>(initialLeague);
  const [activeSection, setActiveSection] = useState<
    "all" | "live" | "upcoming" | "finished"
  >("all");
  const [nextLiveFilter, setNextLiveFilter] = useState<string>("all");
  const [finishedFilter, setFinishedFilter] = useState<string>("all");
  const [mobileWinLossOpen, setMobileWinLossOpen] = useState(false);
  const [prevSyncKey, setPrevSyncKey] = useState({ initialEvents, league });

  if (
    prevSyncKey.initialEvents !== initialEvents ||
    prevSyncKey.league !== league
  ) {
    setPrevSyncKey({ initialEvents, league });
    setEvents(initialEvents);
    setSelectedLeague(initialLeague);
    setActiveSection("all");
    setNextLiveFilter("all");
    setFinishedFilter("all");
  }

  const handleSelectLeague = (nextLeague: string) => {
    if (nextLeague === selectedLeague) return;
    setSelectedLeague(nextLeague);
    setNextLiveFilter("all");
    setFinishedFilter("all");
    try {
      const nextUrl =
        nextLeague === "all"
          ? "/sports"
          : `/sports?league=${encodeURIComponent(nextLeague)}`;
      window.history.pushState(
        { ...(window.history.state ?? {}), sportsLeague: nextLeague },
        "",
        nextUrl
      );
    } catch {
      // Ignore history errors
    }
  };

  const handleOpenMobileWinLoss = () => {
    setMobileWinLossOpen(true);
    try {
      window.history.pushState(
        { ...(window.history.state ?? {}), sportsWinLossDrawer: true },
        ""
      );
    } catch {
      // Ignore history errors
    }
  };

  const handleCloseMobileWinLoss = () => {
    if (
      typeof window !== "undefined" &&
      window.history.state?.sportsWinLossDrawer
    ) {
      window.history.back();
      return;
    }
    setMobileWinLossOpen(false);
  };

  // Sync league filter and mobile Win/Loss drawer when the user presses Back on mobile
  useEffect(() => {
    const onPopState = () => {
      const state = window.history.state as
        | { sportsLeague?: string; sportsWinLossDrawer?: boolean }
        | null;
      if (!state?.sportsWinLossDrawer) {
        setMobileWinLossOpen(false);
      }
      const params = new URLSearchParams(window.location.search);
      const urlLeague = params.get("league")?.trim().toLowerCase() ?? "all";
      const nextLeague =
        urlLeague && ALLOWED_LEAGUES.has(urlLeague) ? urlLeague : "all";
      setSelectedLeague(nextLeague);
      setNextLiveFilter("all");
      setFinishedFilter("all");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // If SSR returned empty (e.g. backend was still starting up), retry once client-side.
  useEffect(() => {
    if (initialEvents.length > 0) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled) setRetrying(true);
      fetch("/api/sports/events", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => {
          if (!cancelled && Array.isArray(data) && data.length > 0) {
            setEvents(data as SportsEvent[]);
          }
        })
        .catch(() => {
          // Ignore transient network errors
        })
        .finally(() => {
          if (!cancelled) setRetrying(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [initialEvents]);

  const trimmedSearch = searchQuery.trim().toLowerCase();

  const {
    liveGroups,
    upcomingDateGroups,
    endedLeagueGroups,
    sidebarFinishedEvents,
    liveCount,
    upcomingCount,
    upcomingLeagueCounts,
    endedCount,
    endedLeagueCounts,
    totalMatched,
  } = useMemo(() => {
    const allowedEvents = events.filter((e) => {
      const eventLeague = e.league.trim().toLowerCase();
      if (!ALLOWED_LEAGUES.has(eventLeague)) return false;
      if (selectedLeague !== "all" && eventLeague !== selectedLeague) {
        return false;
      }
      if (!trimmedSearch) return true;
      const haystack = [
        e.home,
        e.away,
        e.home_abbr ?? "",
        e.away_abbr ?? "",
        e.league,
        e.title ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(trimmedSearch);
    });
    const live = allowedEvents.filter((e) => e.status === "in");
    const allUpcoming = allowedEvents
      .filter((e) => e.status !== "in" && e.status !== "post")
      .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    const allEnded = allowedEvents
      .filter((e) => e.status === "post")
      .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));

    const upcomingCounts: Record<string, number> = {};
    for (const e of allUpcoming) {
      const k = e.league.trim().toLowerCase();
      upcomingCounts[k] = (upcomingCounts[k] ?? 0) + 1;
    }
    const endedCounts: Record<string, number> = {};
    for (const e of allEnded) {
      const k = e.league.trim().toLowerCase();
      endedCounts[k] = (endedCounts[k] ?? 0) + 1;
    }

    const filteredUpcoming =
      nextLiveFilter === "all"
        ? allUpcoming
        : allUpcoming.filter(
            (e) => e.league.trim().toLowerCase() === nextLiveFilter
          );

    const filteredEnded =
      finishedFilter === "all"
        ? allEnded
        : allEnded.filter(
            (e) => e.league.trim().toLowerCase() === finishedFilter
          );

    const sortedLiveGroups = groupByLeague(live);

    // Group upcoming events by local date, then by sport/league inside each date
    const now = new Date();
    const byDate = new Map<
      string,
      { primary: string; secondary: string; events: SportsEvent[] }
    >();
    for (const e of filteredUpcoming) {
      const dateKey = getLocalDateKey(e.starts_at);
      const existing = byDate.get(dateKey);
      if (existing) {
        existing.events.push(e);
      } else {
        const parts = formatDateGroupParts(e.starts_at, now);
        byDate.set(dateKey, {
          ...parts,
          events: [e],
        });
      }
    }
    const sortedUpcomingDateGroups = [...byDate.entries()].map(
      ([dateKey, group]) => ({
        key: dateKey,
        primary: group.primary,
        secondary: group.secondary,
        totalCount: group.events.length,
        leagueGroups: groupByLeague(group.events),
      })
    );

    const sortedEndedLeagueGroups = groupByLeague(filteredEnded);

    const allSidebarFinished = events
      .filter((e) => {
        const eventLeague = e.league.trim().toLowerCase();
        if (!ALLOWED_LEAGUES.has(eventLeague) || e.status !== "post") {
          return false;
        }
        if (!trimmedSearch) return true;
        const haystack = [
          e.home,
          e.away,
          e.home_abbr ?? "",
          e.away_abbr ?? "",
          e.league,
          e.title ?? "",
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(trimmedSearch);
      })
      .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));

    return {
      liveGroups: sortedLiveGroups,
      upcomingDateGroups: sortedUpcomingDateGroups,
      endedLeagueGroups: sortedEndedLeagueGroups,
      sidebarFinishedEvents: allSidebarFinished,
      liveCount: live.length,
      upcomingCount: allUpcoming.length,
      upcomingLeagueCounts: upcomingCounts,
      endedCount: allEnded.length,
      endedLeagueCounts: endedCounts,
      totalMatched: allowedEvents.length,
    };
  }, [events, selectedLeague, nextLiveFilter, finishedFilter, trimmedSearch]);

  const activeLeague = selectedLeague !== "all" ? selectedLeague : undefined;
  const showSidebar = events.length > 0 && !(totalMatched === 0 && trimmedSearch);

  return (
    <div ref={rootRef} className="mx-auto max-w-[1440px] px-3.5 sm:px-6 pt-2 pb-10 sm:pb-14">
      <TvRemoteNavigation rootRef={rootRef} />
      {/* Page header + Search bar (matching Movies / Series / Anime) */}
      <div className="mb-4 sm:mb-6 flex flex-col justify-between gap-3 sm:gap-4 md:flex-row md:items-center">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-[family-name:var(--font-poppins)] text-[28px] font-black leading-none tracking-tight text-white sm:text-5xl md:text-6xl">
              Live <span className="text-[#4F8BFF]">Sports</span>
            </h1>
            <p className="mt-1.5 sm:mt-3 text-xs sm:text-sm text-slate-400">
              {trimmedSearch
                ? `Results matching "${searchQuery.trim()}"`
                : "NBA, NFL, NHL, UFC and Boxing. Free mirrors, no sign-up."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 pt-0.5 md:hidden">
            <WatchHelpButton
              variant="sports-hub"
              className="rounded-full border-white/15 bg-[#0b1630]/60 px-3 py-1.5 text-xs font-semibold backdrop-blur-md"
            />
            {showSidebar && (
              <WinLossTriggerButton
                count={sidebarFinishedEvents.length}
                open={mobileWinLossOpen}
                onClick={() =>
                  mobileWinLossOpen
                    ? handleCloseMobileWinLoss()
                    : handleOpenMobileWinLoss()
                }
              />
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <form
            onSubmit={(e) => e.preventDefault()}
            className="flex flex-1 items-center gap-2 md:w-[420px]"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sports..."
              aria-label="Search live sports"
              className="h-10 sm:h-[46px] w-full min-w-0 rounded-[10px] border border-white/[0.08] bg-white/[0.06] px-3 sm:px-4 text-sm sm:text-base text-white placeholder:text-slate-500 focus:border-[#2F6BFF]/70 focus:outline-none"
            />
            <button
              type="submit"
              className="h-10 sm:h-[46px] shrink-0 cursor-pointer rounded-[10px] bg-[#2F6BFF] px-3.5 sm:px-5 text-sm sm:text-base font-semibold text-white transition hover:bg-[#2558DB]"
            >
              Search
            </button>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="h-10 sm:h-[46px] shrink-0 cursor-pointer rounded-[10px] border border-white/10 bg-white/[0.06] px-2.5 sm:px-3 text-xs sm:text-sm text-slate-300 transition hover:bg-white/[0.12]"
              >
                Clear
              </button>
            )}
          </form>
          <div className="hidden shrink-0 items-center gap-2.5 md:flex">
            <WatchHelpButton
              variant="sports-hub"
              className="h-[46px] rounded-[10px] border-white/12 bg-[#0b1630]/65 px-3.5 text-xs font-semibold backdrop-blur-md"
            />
            {showSidebar && (
              <div className="xl:hidden">
                <WinLossTriggerButton
                  count={sidebarFinishedEvents.length}
                  open={mobileWinLossOpen}
                  onClick={() =>
                    mobileWinLossOpen
                      ? handleCloseMobileWinLoss()
                      : handleOpenMobileWinLoss()
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* League filter pills + visible Global Fixtures entry (wraps cleanly on mobile so nothing is hidden off-screen) */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 pb-1">
        <button
          type="button"
          onClick={() => handleSelectLeague("all")}
          className={`shrink-0 cursor-pointer rounded-full px-3.5 sm:px-5 py-1.5 text-xs sm:text-sm font-medium transition ${
            !activeLeague
              ? "bg-[#4F8BFF] text-white shadow-[0_0_20px_rgba(79,139,255,0.45)]"
              : "border border-white/12 bg-[#0b1630]/55 text-slate-300 backdrop-blur-sm hover:border-white/25 hover:text-white"
          }`}
        >
          All
        </button>
        <Link
          href="/sports/sportplus"
          className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3.5 sm:px-5 py-1.5 text-xs sm:text-sm font-medium text-emerald-200 backdrop-blur-sm transition hover:border-emerald-400/65 hover:bg-emerald-500/20 hover:text-white"
        >
          Global Fixtures &amp; Odds ↗
        </Link>
        {SPORTS_LEAGUES.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => handleSelectLeague(l.id)}
            className={`shrink-0 cursor-pointer rounded-full px-3.5 sm:px-5 py-1.5 text-xs sm:text-sm font-medium transition ${
              activeLeague === l.id
                ? "bg-[#4F8BFF] text-white shadow-[0_0_20px_rgba(79,139,255,0.45)]"
                : "border border-white/12 bg-[#0b1630]/55 text-slate-300 backdrop-blur-sm hover:border-white/25 hover:text-white"
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      {/* Sticky Section Switcher: jump straight to Live, Next Live, or Recently Finished Highlights without scrolling */}
      {events.length > 0 && totalMatched > 0 && (
        <div className="sticky top-[56px] sm:top-[64px] z-20 -mx-3.5 mt-4 px-3.5 sm:mx-0 sm:px-0 py-2.5 bg-[#050b1f]/85 backdrop-blur-md border-y border-white/[0.07]">
          <ScrollableFilterRow
            role="tablist"
            ariaLabel="Filter sports by game status"
            innerClassName="flex flex-nowrap items-center gap-2"
          >
            {(
              [
                {
                  id: "all",
                  label: "All",
                  count: totalMatched,
                  dotClass: "bg-white/60",
                  pulse: false,
                },
                {
                  id: "live",
                  label: "Live Now",
                  count: liveCount,
                  dotClass: "bg-red-500",
                  pulse: liveCount > 0,
                },
                {
                  id: "upcoming",
                  label: "Next Live",
                  count: upcomingCount,
                  dotClass: "bg-[#4F8BFF]",
                  pulse: false,
                },
                {
                  id: "finished",
                  label: "Highlights",
                  count: endedCount,
                  dotClass: "bg-emerald-400",
                  pulse: false,
                },
              ] as const
            ).map((tab) => {
              const isSelected = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveSection(tab.id)}
                  className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold border transition cursor-pointer ${
                    isSelected
                      ? "bg-[#2F6BFF] border-[#5B8EFF] text-white shadow-[0_0_18px_rgba(47,107,255,0.45)]"
                      : "bg-[#0a152e]/85 border-white/10 text-slate-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span
                    className={`size-2 rounded-full ${tab.dotClass} ${
                      tab.pulse ? "animate-pulse" : ""
                    }`}
                  />
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-white/[0.08] text-slate-400"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </ScrollableFilterRow>
        </div>
      )}

      {events.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-white/10 bg-[#0a152e]/65 py-20 text-center backdrop-blur-md">
          <p className="text-lg font-semibold text-white">
            {retrying ? "Loading sports schedule..." : "No games on right now"}
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Streams appear at tip-off. Check the schedule for what&apos;s next.
          </p>
        </div>
      ) : totalMatched === 0 && trimmedSearch ? (
        <div className="mt-12 rounded-2xl border border-white/10 bg-[#0a152e]/65 py-16 text-center backdrop-blur-md">
          <p className="text-base font-semibold text-white">
            No matchups found for &ldquo;{searchQuery.trim()}&rdquo;
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Try searching by team name, city, or league (e.g. Lakers, Pistons,
            NBA, NFL).
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="mt-4 inline-flex cursor-pointer items-center rounded-full border border-[#4F8BFF]/40 bg-[#4F8BFF]/15 px-4 py-1.5 text-xs font-semibold text-[#9AB8FF] transition hover:bg-[#4F8BFF]/25 hover:text-white"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
          <div className="min-w-0 space-y-10">
          {/* 1. Now showing (Live Today), organized by sport */}
          {(activeSection === "all" || activeSection === "live") && (
          <section>
            <div className="flex flex-wrap items-center gap-3">
              <span className="size-2.5 rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.85)]" />
              <h2 className="font-[family-name:var(--font-poppins)] text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Now showing
              </h2>
              <span className="rounded-full border border-white/10 bg-white/[0.07] px-2.5 py-0.5 text-xs font-semibold text-slate-300">
                {liveCount} live
              </span>
            </div>

            {liveGroups.length === 0 ? (
              <div className="mt-4 rounded-xl border border-white/10 bg-[#09142b]/45 px-5 py-6 text-sm text-slate-400 backdrop-blur-sm">
                No games are live right now.
              </div>
            ) : (
              <div className="mt-5 space-y-7">
                {liveGroups.map((group) => (
                  <div key={group.key}>
                    <LeagueSubheader label={group.label} />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {group.events.map((e) => (
                        <SportsEventCard
                          key={e.id}
                          event={e}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
          )}

          {/* 2. Next live (Upcoming), date inline next to title + inner league filter bar */}
          {(activeSection === "all" || activeSection === "upcoming") && upcomingCount > 0 && (
            <section id="next-live-section" className="scroll-mt-24">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="size-2.5 rounded-full bg-[#4F8BFF] shadow-[0_0_10px_rgba(79,139,255,0.85)]" />
                  <h2 className="font-[family-name:var(--font-poppins)] text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    Next live
                  </h2>
                  {upcomingDateGroups[0] && (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-bold text-white">
                        {upcomingDateGroups[0].primary}
                      </span>
                      <span className="font-medium text-slate-400">
                        {upcomingDateGroups[0].secondary}
                      </span>
                    </div>
                  )}
                </div>

                {!activeLeague && (
                  <SectionLeagueFilterBar
                    value={nextLiveFilter}
                    onChange={setNextLiveFilter}
                    counts={upcomingLeagueCounts}
                  />
                )}
              </div>

              {upcomingDateGroups.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-[#09142b]/55 px-5 py-6 text-sm text-slate-400 backdrop-blur-md">
                  No upcoming {getLeagueLabel(nextLiveFilter)} games scheduled
                  right now.
                </div>
              ) : (
                <div className="mt-5 space-y-9">
                  {upcomingDateGroups.map((dateGroup, dateIdx) => (
                    <div key={dateGroup.key} className="space-y-5">
                      {dateIdx > 0 && (
                        <div className="flex items-center gap-2.5 border-b border-white/[0.08] pb-2.5">
                          <h3 className="text-sm font-bold text-white">
                            {dateGroup.primary}
                          </h3>
                          <span className="text-sm font-medium text-slate-400">
                            {dateGroup.secondary}
                          </span>
                        </div>
                      )}

                      <div className="space-y-6">
                        {dateGroup.leagueGroups.map((lg) => (
                          <div key={`${dateGroup.key}-${lg.key}`}>
                            <LeagueSubheader label={lg.label} />
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                              {lg.events.map((e) => (
                                <SportsEventCard
                                  key={e.id}
                                  event={e}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 3. Recently finished, organized by sport + inner league filter bar */}
          {(activeSection === "all" || activeSection === "finished") && endedCount > 0 && (
            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="size-2.5 rounded-full bg-slate-400" />
                  <h2 className="font-[family-name:var(--font-poppins)] text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    Recently finished
                  </h2>
                </div>

                {!activeLeague && (
                  <SectionLeagueFilterBar
                    value={finishedFilter}
                    onChange={setFinishedFilter}
                    counts={endedLeagueCounts}
                  />
                )}
              </div>

              {endedLeagueGroups.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-[#09142b]/55 px-5 py-6 text-sm text-slate-400 backdrop-blur-md">
                  No recently finished {getLeagueLabel(finishedFilter)} games
                  right now.
                </div>
              ) : (
                <div className="mt-5 space-y-7">
                  {endedLeagueGroups.map((lg) => (
                    <div key={`ended-${lg.key}`}>
                      <LeagueSubheader label={lg.label} />
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {lg.events.map((e) => (
                          <SportsEventCard
                            key={e.id}
                            event={e}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeSection === "upcoming" && upcomingCount === 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#09142b]/55 px-5 py-8 text-center text-sm text-slate-400">
              No upcoming games scheduled right now.
            </div>
          )}

          {activeSection === "finished" && endedCount === 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#09142b]/55 px-5 py-8 text-center text-sm text-slate-400">
              No recently finished highlights available right now.
            </div>
          )}
          </div>

          <SportsSidebarTables
            finishedEvents={sidebarFinishedEvents}
            mobileOpen={mobileWinLossOpen}
            onMobileOpenChange={(open) =>
              open ? handleOpenMobileWinLoss() : handleCloseMobileWinLoss()
            }
          />
        </div>
      )}
    </div>
  );
}

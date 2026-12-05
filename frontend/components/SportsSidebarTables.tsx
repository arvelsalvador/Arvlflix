"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import {
  SPORTS_LEAGUES,
  getMatchOutcome,
  type SportsEvent,
} from "@/lib/sports";

interface SportsSidebarTablesProps {
  finishedEvents: SportsEvent[];
  onInspectAnalytics: (event: SportsEvent, fromMobilePopup?: boolean) => void;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

function formatPlayedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const eventDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (eventDay.getTime() - today.getTime()) / (24 * 60 * 60 * 1000)
  );
  const shortDate = d.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
  if (diffDays === 0) return `Today, ${shortDate}`;
  if (diffDays === -1) return `Yesterday, ${shortDate}`;
  return shortDate;
}

function getShortAbbr(name: string, abbr?: string | null): string {
  if (abbr && abbr.trim()) return abbr.trim().toUpperCase().slice(0, 4);
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

function MiniTeamLogo({
  src,
  alt,
  abbr,
}: {
  src?: string | null;
  alt: string;
  abbr: string;
}) {
  if (src) {
    return (
      <Image
        src={src}
        alt={alt}
        width={18}
        height={18}
        unoptimized
        className="size-4.5 shrink-0 object-contain"
      />
    );
  }
  return (
    <span className="inline-flex size-4.5 shrink-0 items-center justify-center rounded-full bg-[#13254d] text-[8px] font-bold text-slate-200">
      {abbr.slice(0, 2)}
    </span>
  );
}

function AnalyticsIconButton({
  event,
  onInspect,
}: {
  event: SportsEvent;
  onInspect: (event: SportsEvent) => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onInspect(event);
      }}
      title={`View analytics for ${event.home} vs ${event.away}`}
      aria-label={`View analytics for ${event.home} vs ${event.away}`}
      className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-400 transition hover:border-[#4F8BFF]/50 hover:bg-[#4F8BFF]/15 hover:text-[#7BA8FF]"
    >
      <svg
        className="size-3.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 3v18h18" />
        <path d="M18 17V9" />
        <path d="M13 17V5" />
        <path d="M8 17v-3" />
      </svg>
    </button>
  );
}

function WinLossCardContent({
  finishedEvents,
  selectedSport,
  onSelectSport,
  onInspectAnalytics,
  onClose,
  scrollClassName,
}: {
  finishedEvents: SportsEvent[];
  selectedSport: string;
  onSelectSport: (sport: string) => void;
  onInspectAnalytics: (event: SportsEvent) => void;
  onClose?: () => void;
  scrollClassName: string;
}) {
  const { countsByLeague, visibleEvents } = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of finishedEvents) {
      const key = e.league.trim().toLowerCase();
      counts[key] = (counts[key] ?? 0) + 1;
    }
    const filtered =
      selectedSport === "all"
        ? finishedEvents
        : finishedEvents.filter(
            (e) => e.league.trim().toLowerCase() === selectedSport
          );
    return { countsByLeague: counts, visibleEvents: filtered };
  }, [finishedEvents, selectedSport]);

  const sportOptions = [
    { id: "all", label: "All", count: finishedEvents.length },
    ...SPORTS_LEAGUES.map((l) => ({
      id: l.id,
      label: l.label,
      count: countsByLeague[l.id] ?? 0,
    })),
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.11] bg-[#0a152e]/95 backdrop-blur-xl shadow-[0_16px_48px_rgba(0,0,0,0.55)]">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]" />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-white">
              Win / Loss Results
            </h2>
            <p className="text-[11px] text-slate-400">
              Who won &amp; lost at a glance
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-white/10 bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold text-slate-300 tabular-nums">
            {visibleEvents.length}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close win and loss results"
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
            >
              <svg
                className="size-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Inline Sport Filter */}
      <div
        role="tablist"
        aria-label="Filter win and loss results by sport"
        className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.07] bg-[#081228]/80 px-3.5 py-2.5"
      >
        {sportOptions.map((opt) => {
          const isActive = selectedSport === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectSport(opt.id)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                isActive
                  ? "bg-[#4F8BFF] text-white shadow-[0_0_12px_rgba(79,139,255,0.4)]"
                  : "border border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`rounded-full px-1 text-[9px] font-bold tabular-nums ${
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
      </div>

      {visibleEvents.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-slate-400">
          {selectedSport === "all"
            ? "No completed match results yet."
            : `No completed ${selectedSport.toUpperCase()} match results yet.`}
        </div>
      ) : (
        <div className={`${scrollClassName} overflow-y-auto`}>
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#081228]/95 backdrop-blur-sm">
              <tr className="border-b border-white/[0.07] text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                <th className="py-2 pl-3.5 pr-2">Won / Lost</th>
                <th className="px-2 py-2 text-right">Score</th>
                <th className="py-2 pl-2 pr-3 text-right">Stats</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {visibleEvents.map((e) => {
                const outcome = getMatchOutcome(e);
                const homeAbbr = getShortAbbr(e.home, e.home_abbr);
                const awayAbbr = getShortAbbr(e.away, e.away_abbr);
                const homeWon = outcome.winner === "home";
                const awayWon = outcome.winner === "away";
                const playedDate = formatPlayedDate(e.starts_at);

                const teams = [
                  {
                    side: "home",
                    name: e.home,
                    abbr: homeAbbr,
                    logo: e.home_logo,
                    score: e.home_score ?? "-",
                    won: homeWon,
                    lost: awayWon,
                  },
                  {
                    side: "away",
                    name: e.away,
                    abbr: awayAbbr,
                    logo: e.away_logo,
                    score: e.away_score ?? "-",
                    won: awayWon,
                    lost: homeWon,
                  },
                ];

                // Put winner on top so the user immediately reads who won first
                if (awayWon && !homeWon) {
                  teams.reverse();
                }

                return (
                  <tr
                    key={e.slug}
                    className="group transition hover:bg-white/[0.04]"
                  >
                    <td className="py-2.5 pl-3.5 pr-2 align-middle">
                      <Link
                        href={`/sports/${e.slug}`}
                        onClick={onClose}
                        title={`${e.home} vs ${e.away}`}
                        className="block space-y-1.5"
                      >
                        {teams.map((t) => (
                          <div
                            key={t.side}
                            className="flex items-center gap-1.5 min-w-0"
                          >
                            <span
                              className={`inline-flex w-9 shrink-0 items-center justify-center rounded px-1 py-0.5 text-[9px] font-extrabold tracking-wide uppercase ${
                                t.won
                                  ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-400"
                                  : t.lost
                                    ? "border border-rose-500/20 bg-rose-500/10 text-rose-400/80"
                                    : "border border-white/10 bg-white/[0.06] text-slate-400"
                              }`}
                            >
                              {t.won ? "WON" : t.lost ? "LOST" : "TIE"}
                            </span>
                            <MiniTeamLogo
                              src={t.logo}
                              alt={t.name}
                              abbr={t.abbr}
                            />
                            <span
                              className={`truncate text-xs ${
                                t.won
                                  ? "font-bold text-white group-hover:text-[#7BA8FF]"
                                  : "font-medium text-slate-400"
                              }`}
                            >
                              {t.abbr}
                            </span>
                          </div>
                        ))}
                        <span className="inline-block text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                          {[
                            e.league,
                            e.status_detail || "Final",
                            playedDate || null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </Link>
                    </td>

                    <td className="px-2 py-2.5 text-right align-middle tabular-nums">
                      <div className="space-y-1.5">
                        {teams.map((t) => (
                          <p
                            key={t.side}
                            className={`text-xs leading-tight ${
                              t.won
                                ? "font-extrabold text-emerald-400"
                                : "font-medium text-slate-500"
                            }`}
                          >
                            {t.score}
                          </p>
                        ))}
                      </div>
                    </td>

                    <td className="py-2.5 pl-2 pr-3 text-right align-middle">
                      <AnalyticsIconButton
                        event={e}
                        onInspect={(ev) => {
                          onClose?.();
                          onInspectAnalytics(ev);
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function WinLossTriggerButton({
  count,
  open,
  onClick,
}: {
  count: number;
  open: boolean;
  onClick: () => void;
}) {
  const gradId = useId();

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open Win and Loss Results"
      aria-expanded={open}
      title="Win / Loss Results"
      className={`relative flex size-[48px] sm:size-[52px] select-none cursor-pointer items-center justify-center rounded-[16px] sm:rounded-[18px] border-[1.5px] border-[#4F8BFF] bg-[#142759] transition duration-150 hover:bg-[#1a3370] active:scale-95 [-webkit-tap-highlight-color:transparent] ${
        open ? "scale-95 bg-[#1a3370]" : ""
      }`}
    >
      {/* Solid golden trophy icon */}
      <svg
        className="size-[22px] sm:size-6"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="12"
            y1="3"
            x2="12"
            y2="21"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFE27A" />
            <stop offset="55%" stopColor="#FFB82E" />
            <stop offset="100%" stopColor="#F59315" />
          </linearGradient>
        </defs>
        <path
          d="M7 6H4.75A1.75 1.75 0 0 0 3 7.75v1.1C3 11.1 4.65 12.75 7.2 13l.3-1.85C6.05 10.95 5 10.05 5 8.85V8h2V6Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M17 6h2.25A1.75 1.75 0 0 1 21 7.75v1.1c0 2.25-1.65 3.9-4.2 4.15l-.3-1.85c1.45-.2 2.5-1.1 2.5-2.3V8h-2V6Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M6.5 4.5h11V9.5a5.5 5.5 0 0 1-11 0V4.5Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M8.5 6.2h1.4v3.4c0 .7.3 1.3.7 1.7-.9-.3-2.1-1.3-2.1-2.8V6.2Z"
          fill="#FFF4C2"
          fillOpacity="0.6"
        />
        <rect
          x="10.7"
          y="14.4"
          width="2.6"
          height="2.7"
          rx="0.6"
          fill={`url(#${gradId})`}
        />
        <path
          d="M8.7 17h6.6l1.1 3.2a.6.6 0 0 1-.57.8H8.17a.6.6 0 0 1-.57-.8L8.7 17Z"
          fill={`url(#${gradId})`}
        />
      </svg>

      {/* Count badge */}
      {count > 0 && (
        <span className="pointer-events-none absolute -top-2 -right-2 flex min-w-[22px] h-[22px] sm:min-w-[24px] sm:h-[24px] items-center justify-center rounded-full border-[2.5px] border-[#060d20] bg-[#4F8BFF] px-1 text-[10px] sm:text-[11px] font-bold text-white tabular-nums">
          {count}
        </span>
      )}
    </button>
  );
}

export default function SportsSidebarTables({
  finishedEvents,
  onInspectAnalytics,
  mobileOpen,
  onMobileOpenChange,
}: SportsSidebarTablesProps) {
  const [selectedSport, setSelectedSport] = useState<string>("all");

  // Close mobile sheet on Escape and lock body scroll while open
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileOpenChange(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, onMobileOpenChange]);

  return (
    <>
      {/* Desktop Sticky Sidebar (xl+) */}
      <aside
        aria-label="Win and loss results"
        className="hidden xl:block xl:sticky xl:top-[76px]"
      >
        <WinLossCardContent
          finishedEvents={finishedEvents}
          selectedSport={selectedSport}
          onSelectSport={setSelectedSport}
          onInspectAnalytics={(ev) => onInspectAnalytics(ev, false)}
          scrollClassName="max-h-[calc(100vh-225px)]"
        />
      </aside>

      {/* Mobile / Tablet Centered Floating Popover */}
      {mobileOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Win and Loss Results"
            onClick={() => onMobileOpenChange(false)}
            className="animate-arvl-backdrop-in fixed inset-0 z-[100] flex xl:hidden items-center justify-center bg-black/65 px-3 py-16 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-arvl-popover-in w-full max-w-md"
            >
              <WinLossCardContent
                finishedEvents={finishedEvents}
                selectedSport={selectedSport}
                onSelectSport={setSelectedSport}
                onInspectAnalytics={(ev) => onInspectAnalytics(ev, true)}
                onClose={() => onMobileOpenChange(false)}
                scrollClassName="max-h-[380px]"
              />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

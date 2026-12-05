"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

const ORB_SIZE = 54;
const ORB_MARGIN = 12;

export default function SportsSidebarTables({
  finishedEvents,
  onInspectAnalytics,
  mobileOpen,
  onMobileOpenChange,
}: SportsSidebarTablesProps) {
  const [selectedSport, setSelectedSport] = useState<string>("all");
  const [isDragging, setIsDragging] = useState(false);
  const [orbPos, setOrbPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);
  const handledByPointerRef = useRef(false);
  const mobileOpenRef = useRef(mobileOpen);
  const onMobileOpenChangeRef = useRef(onMobileOpenChange);

  useEffect(() => {
    mobileOpenRef.current = mobileOpen;
    onMobileOpenChangeRef.current = onMobileOpenChange;
  }, [mobileOpen, onMobileOpenChange]);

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

  // Keep dragged orb inside viewport on resize
  useEffect(() => {
    const onResize = () => {
      setOrbPos((prev) => {
        if (!prev) return null;
        const maxX = Math.max(ORB_MARGIN, window.innerWidth - ORB_SIZE - ORB_MARGIN);
        const maxY = Math.max(ORB_MARGIN, window.innerHeight - ORB_SIZE - ORB_MARGIN);
        return {
          x: Math.min(Math.max(ORB_MARGIN, prev.x), maxX),
          y: Math.min(Math.max(ORB_MARGIN, prev.y), maxY),
        };
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const cleanupWindowListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupWindowListenersRef.current?.();
      cleanupWindowListenersRef.current = null;
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;

    cleanupWindowListenersRef.current?.();
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      lastX: rect.left,
      lastY: rect.top,
      moved: false,
    };

    const dragThreshold = e.pointerType === "mouse" ? 6 : 16;

    const handleWindowMove = (ev: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== ev.pointerId) return;
      const dx = ev.clientX - drag.startX;
      const dy = ev.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > dragThreshold) {
        drag.moved = true;
        setIsDragging(true);
      }
      if (drag.moved) {
        const maxX = Math.max(ORB_MARGIN, window.innerWidth - ORB_SIZE - ORB_MARGIN);
        const maxY = Math.max(ORB_MARGIN, window.innerHeight - ORB_SIZE - ORB_MARGIN);
        const nextX = Math.min(Math.max(ORB_MARGIN, drag.origX + dx), maxX);
        const nextY = Math.min(Math.max(ORB_MARGIN, drag.origY + dy), maxY);
        drag.lastX = nextX;
        drag.lastY = nextY;
        setOrbPos({ x: nextX, y: nextY });
      }
    };

    const finishPointer = (ev: PointerEvent, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== ev.pointerId) return;
      const wasTap = !cancelled && !drag.moved;
      const finalX = drag.lastX;
      const finalY = drag.lastY;
      const wasMoved = drag.moved;

      dragRef.current = null;
      setIsDragging(false);
      cleanupWindowListenersRef.current?.();
      cleanupWindowListenersRef.current = null;

      if (wasTap) {
        handledByPointerRef.current = true;
        window.setTimeout(() => {
          handledByPointerRef.current = false;
        }, 400);
        onMobileOpenChangeRef.current(!mobileOpenRef.current);
      } else if (wasMoved) {
        handledByPointerRef.current = true;
        window.setTimeout(() => {
          handledByPointerRef.current = false;
        }, 400);
        // Snap horizontally to nearest screen edge like iOS AssistiveTouch
        const midX = window.innerWidth / 2;
        const snapX =
          finalX + ORB_SIZE / 2 < midX
            ? ORB_MARGIN
            : Math.max(ORB_MARGIN, window.innerWidth - ORB_SIZE - ORB_MARGIN);
        setOrbPos({ x: snapX, y: finalY });
      }
    };

    const handleWindowUp = (ev: PointerEvent) => finishPointer(ev, false);
    const handleWindowCancel = (ev: PointerEvent) => finishPointer(ev, true);

    window.addEventListener("pointermove", handleWindowMove, { passive: true });
    window.addEventListener("pointerup", handleWindowUp);
    window.addEventListener("pointercancel", handleWindowCancel);

    cleanupWindowListenersRef.current = () => {
      window.removeEventListener("pointermove", handleWindowMove);
      window.removeEventListener("pointerup", handleWindowUp);
      window.removeEventListener("pointercancel", handleWindowCancel);
    };
  };

  const handleClick = () => {
    if (handledByPointerRef.current) {
      handledByPointerRef.current = false;
      return;
    }
    onMobileOpenChange(!mobileOpen);
  };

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

      {/* Mobile / Tablet AssistiveTouch Floating Orb (< xl) */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        aria-label="Open Win and Loss Results"
        title="Win / Loss Results (drag to move)"
        style={
          orbPos
            ? { left: `${orbPos.x}px`, top: `${orbPos.y}px` }
            : { right: "12px", top: "68px" }
        }
        className={`fixed z-[60] flex xl:hidden size-[54px] touch-none select-none cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#0c1b3b]/85 text-white shadow-[0_8px_28px_rgba(0,0,0,0.55),0_0_22px_rgba(79,139,255,0.4)] backdrop-blur-xl [-webkit-tap-highlight-color:transparent] ${
          isDragging
            ? "scale-110 transition-none ring-2 ring-[#4F8BFF]/60"
            : mobileOpen
              ? "scale-95 opacity-95 transition-[left,top,transform,opacity] duration-300 ease-out"
              : "opacity-90 hover:opacity-100 active:scale-95 transition-[left,top,transform,opacity] duration-300 ease-out"
        }`}
      >
        {/* Ambient ripple ring when idle */}
        {!isDragging && !mobileOpen && (
          <span
            aria-hidden="true"
            className="animate-arvl-assistive-ripple pointer-events-none absolute inset-0 rounded-full border border-[#4F8BFF]/60"
          />
        )}

        {/* Inner AssistiveTouch ring */}
        <span
          className={`pointer-events-none relative flex size-10 items-center justify-center rounded-full border border-white/20 bg-gradient-to-br from-[#4F8BFF]/45 to-emerald-500/35 transition-transform duration-300 ${
            mobileOpen ? "rotate-12 scale-95" : ""
          }`}
        >
          <svg
            className="size-5 text-white"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
          </svg>
        </span>

        {/* Count badge */}
        {finishedEvents.length > 0 && (
          <span className="pointer-events-none absolute -top-1 -right-1 flex min-w-5 h-5 items-center justify-center rounded-full border border-[#050b1f] bg-emerald-500 px-1 text-[10px] font-extrabold text-[#04111f] tabular-nums shadow">
            {finishedEvents.length}
          </span>
        )}
      </button>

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

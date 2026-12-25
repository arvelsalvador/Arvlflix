"use client";

import { useState } from "react";
import type {
  SportplusFixture,
  SportplusHighlightItem,
  SportplusTeam,
} from "@/lib/sportplus";
import { PlaySignalIcon, SportCategoryIcon } from "./SportIcons";
import ResolutionBadge from "@/components/ResolutionBadge";
import { extractYearFromDate, resolveSportsResolution } from "@/lib/mediaQuality";
import {
  formatCompactCountdown,
  formatTimeShort,
  getFixtureDisplayTitle,
  getStreamSummary,
  getTeamAccentHex,
  getTeamInitials,
  hexToRgba,
  isHeadToHeadFixture,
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

export interface LeagueGroup {
  key: string;
  leagueName: string;
  sportName: string;
  liveCount: number;
  upcomingCount: number;
  items: SportplusFixture[];
}

export function LeagueMatchAccordion({
  group,
  collapsed,
  nowMs,
  onToggleCollapse,
  onSelectFixture,
}: {
  group: LeagueGroup;
  collapsed: boolean;
  nowMs: number;
  onToggleCollapse: (groupKey: string) => void;
  onSelectFixture: (fixture: SportplusFixture) => void;
}) {
  const countLabel =
    group.liveCount > 0 && group.upcomingCount > 0
      ? `${group.liveCount} live · ${group.upcomingCount} upcoming`
      : group.liveCount > 0
        ? `${group.liveCount} live`
        : `${group.upcomingCount} upcoming`;

  return (
    <div className="overflow-hidden rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0c1326]/95 shadow-[0_10px_28px_rgba(0,0,0,0.35)]">
      {/* League Header */}
      <button
        type="button"
        onClick={() => onToggleCollapse(group.key)}
        aria-expanded={!collapsed}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left transition hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3568FF] sm:px-4"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#141f3d] text-[#7ea6ff]">
            <SportCategoryIcon sport={group.sportName} className="size-4" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[14px] font-bold leading-snug text-white sm:text-[15px]">
              {group.leagueName}
            </h3>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
              <span className="truncate">{group.sportName}</span>
              <span aria-hidden="true">·</span>
              {group.liveCount > 0 && (
                <span
                  className="size-1.5 shrink-0 rounded-full bg-[#f43f5e]"
                  aria-hidden="true"
                />
              )}
              <span className="shrink-0 tabular-nums">{countLabel}</span>
            </div>
          </div>
        </div>

        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-transform duration-200 ${
            collapsed ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        >
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m18 15-6-6-6 6" />
          </svg>
        </span>
      </button>

      {/* Stacked Match Rows */}
      {!collapsed && (
        <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {group.items.map((fixture) => (
            <LeagueMatchRow
              key={fixture.id}
              fixture={fixture}
              nowMs={nowMs}
              onSelect={onSelectFixture}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function LeagueMatchRow({
  fixture,
  nowMs,
  onSelect,
}: {
  fixture: SportplusFixture;
  nowMs: number;
  onSelect: (fixture: SportplusFixture) => void;
}) {
  const isLive = fixture.is_live;
  const headToHead = isHeadToHeadFixture(fixture);
  const displayTitle = getFixtureDisplayTitle(fixture);
  const streams = getStreamSummary(fixture);
  const resolution = resolveSportsResolution(fixture);
  const year = extractYearFromDate(fixture.start);
  const hasScores =
    fixture.home_score !== null &&
    fixture.home_score !== undefined &&
    fixture.away_score !== null &&
    fixture.away_score !== undefined;

  const startMs = Date.parse(fixture.start);
  const msRemaining = Number.isNaN(startMs) ? 0 : startMs - nowMs;

  return (
    <button
      type="button"
      data-tv-focusable="true"
      onClick={() => onSelect(fixture)}
      aria-label={`${isLive ? "Watch live" : "View match"} ${displayTitle}`}
      className="group flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition hover:bg-white/[0.035] active:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#537cff] sm:gap-4 sm:px-4"
    >
      {/* Left Status / Time Column */}
      <div className="flex w-[62px] shrink-0 flex-col justify-center border-r border-white/[0.08] pr-2.5 sm:w-[70px]">
        {isLive ? (
          <>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-[6px] bg-[#f43f5e] px-2 py-0.5 text-[10px] font-bold leading-none text-white shadow-[0_3px_10px_rgba(244,63,94,0.4)]">
              <span className="size-1.5 animate-pulse motion-reduce:animate-none rounded-full bg-white" />
              Live
            </span>
            <span className="mt-1 text-xs font-semibold text-emerald-400">
              Now
            </span>
          </>
        ) : (
          <>
            <span className="font-mono text-[11px] font-bold text-slate-100 tabular-nums">
              {formatTimeShort(fixture.start)}
            </span>
            <span className="mt-1 truncate font-mono text-[10px] font-medium text-slate-400 tabular-nums">
              {msRemaining > 0 ? formatCompactCountdown(msRemaining) : "Soon"}
            </span>
          </>
        )}
      </div>

      {/* Center Stacked Teams */}
      <div className="min-w-0 flex-1">
        {headToHead ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <TeamCrest
                  team={fixture.home}
                  fallbackColor={fixture.home_color}
                  size="sm"
                />
                <span className="truncate text-[14px] font-semibold text-white transition-colors group-hover:text-[#9ABFFF]">
                  {fixture.home.name}
                </span>
              </div>
              {hasScores && (
                <span className="shrink-0 font-mono text-sm font-bold text-white tabular-nums">
                  {fixture.home_score}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <TeamCrest
                  team={fixture.away}
                  fallbackColor={fixture.away_color}
                  size="sm"
                />
                <span className="truncate text-[14px] font-semibold text-white transition-colors group-hover:text-[#9ABFFF]">
                  {fixture.away.name}
                </span>
              </div>
              {hasScores && (
                <span className="shrink-0 font-mono text-sm font-bold text-white tabular-nums">
                  {fixture.away_score}
                </span>
              )}
            </div>
            {(resolution || year) && (
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 tabular-nums">
                <ResolutionBadge quality={resolution} size="xs" />
                {year ? <span>{year}</span> : null}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <TeamCrest
              team={fixture.home}
              fallbackColor={fixture.home_color}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-white transition-colors group-hover:text-[#9ABFFF]">
                {displayTitle}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                <ResolutionBadge quality={resolution} size="xs" />
                {year ? <span className="tabular-nums">{year}</span> : null}
                {streams.hasHls && (
                  <span className="font-semibold text-emerald-400">
                    Ad-Free HLS
                  </span>
                )}
                {streams.total > 0 && (
                  <span className="tabular-nums">
                    {streams.total} {streams.total === 1 ? "stream" : "streams"}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Square Play Button */}
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] transition ${
          isLive
            ? "border-[var(--arvl-outline-color)] bg-[#152348] text-[#7ea6ff] group-hover:border-transparent group-hover:bg-[#3568FF] group-hover:text-white"
            : "border-[var(--arvl-outline-color)] bg-[#111b36] text-slate-400 group-hover:border-transparent group-hover:bg-[#3568FF] group-hover:text-white"
        }`}
        aria-hidden="true"
      >
        <PlaySignalIcon className="size-4 translate-x-0.5" />
      </span>
    </button>
  );
}

export interface HighlightLeagueGroup {
  key: string;
  leagueName: string;
  sportName: string;
  items: SportplusHighlightItem[];
}

export function HighlightLeagueAccordion({
  group,
  collapsed,
  onToggleCollapse,
  onSelectHighlight,
}: {
  group: HighlightLeagueGroup;
  collapsed: boolean;
  onToggleCollapse: (groupKey: string) => void;
  onSelectHighlight: (item: SportplusHighlightItem) => void;
}) {
  return (
    <div className="overflow-hidden rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0c1326]/95 shadow-[0_10px_28px_rgba(0,0,0,0.35)]">
      <button
        type="button"
        onClick={() => onToggleCollapse(group.key)}
        aria-expanded={!collapsed}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left transition hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3568FF] sm:px-4"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-amber-400/25 bg-amber-500/12 text-amber-300">
            <SportCategoryIcon sport={group.sportName} className="size-4" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[14px] font-bold leading-snug text-white sm:text-[15px]">
              {group.leagueName}
            </h3>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
              <span className="truncate">{group.sportName}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0 tabular-nums">
                {group.items.length}{" "}
                {group.items.length === 1 ? "final" : "finals"}
              </span>
            </div>
          </div>
        </div>

        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-transform duration-200 ${
            collapsed ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        >
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m18 15-6-6-6 6" />
          </svg>
        </span>
      </button>

      {!collapsed && (
        <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {group.items.map((item) => {
            const hasScore =
              item.home_score !== null && item.away_score !== null;
            return (
              <button
                key={item.id}
                type="button"
                data-tv-focusable="true"
                onClick={() => onSelectHighlight(item)}
                aria-label={`Watch highlights for ${item.home.name} vs ${item.away.name}`}
                className="group flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition hover:bg-white/[0.035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 sm:gap-4 sm:px-4"
              >
                <div className="flex w-[62px] shrink-0 flex-col justify-center border-r border-white/[0.08] pr-2.5 sm:w-[70px]">
                  <span className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                    FINAL
                  </span>
                  <span className="mt-1 truncate text-[10px] text-slate-400">
                    {item.status_detail || "Recap"}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TeamCrest team={item.home} size="sm" />
                      <span
                        className={`truncate text-[14px] font-semibold ${
                          item.home_winner
                            ? "text-white"
                            : item.away_winner
                              ? "text-slate-400"
                              : "text-slate-100"
                        }`}
                      >
                        {item.home.name}
                      </span>
                    </div>
                    {hasScore && (
                      <span
                        className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
                          item.home_winner
                            ? "text-amber-300"
                            : item.away_winner
                              ? "text-slate-500"
                              : "text-white"
                        }`}
                      >
                        {item.home_score}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TeamCrest team={item.away} size="sm" />
                      <span
                        className={`truncate text-[14px] font-semibold ${
                          item.away_winner
                            ? "text-white"
                            : item.home_winner
                              ? "text-slate-400"
                              : "text-slate-100"
                        }`}
                      >
                        {item.away.name}
                      </span>
                    </div>
                    {hasScore && (
                      <span
                        className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
                          item.away_winner
                            ? "text-amber-300"
                            : item.home_winner
                              ? "text-slate-500"
                              : "text-white"
                        }`}
                      >
                        {item.away_score}
                      </span>
                    )}
                  </div>
                </div>

                <span
                  className="flex size-11 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-amber-400/25 bg-amber-500/12 text-amber-300 transition group-hover:border-transparent group-hover:bg-amber-400 group-hover:text-slate-950"
                  aria-hidden="true"
                >
                  <PlaySignalIcon className="size-4 translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

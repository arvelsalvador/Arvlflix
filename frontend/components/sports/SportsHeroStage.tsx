"use client";

import { useRef, useState } from "react";
import type { SportplusFixture } from "@/lib/sportplus";
import { TeamCrest } from "./MatchupCards";
import { PlaySignalIcon, SportCategoryIcon } from "./SportIcons";
import {
  formatBannerStart,
  formatCompactCountdown,
  getFixtureDisplayTitle,
  getTeamAccentHex,
  hexToRgba,
  isHeadToHeadFixture,
} from "./sportsUtils";

interface SportsHeroStageProps {
  spotlightFixtures: SportplusFixture[];
  nowMs: number;
  lowEndMode: boolean;
  onSelectFixture: (fixture: SportplusFixture) => void;
}

export default function SportsHeroStage({
  spotlightFixtures,
  nowMs,
  lowEndMode,
  onSelectFixture,
}: SportsHeroStageProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  if (spotlightFixtures.length === 0) return null;

  const safeActive = Math.min(activeIndex, spotlightFixtures.length - 1);

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el || spotlightFixtures.length <= 1) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    if (!firstCard) return;
    const step = firstCard.offsetWidth + 14;
    if (step <= 0) return;
    const idx = Math.round(el.scrollLeft / step);
    const clamped = Math.max(0, Math.min(spotlightFixtures.length - 1, idx));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
    }
  };

  const scrollToSlide = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    const target = el.children[index] as HTMLElement | undefined;
    if (!target) return;
    setActiveIndex(index);
    el.scrollTo({
      left: target.offsetLeft,
      behavior: "smooth",
    });
  };

  return (
    <section
      aria-label="Featured live sports carousel"
      className="mb-6 sm:mb-7"
    >
      {/* Horizontal Swipable Peeking Carousel */}
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1 scroll-smooth"
      >
        {spotlightFixtures.map((fixture) => {
          const isLive = fixture.is_live;
          const headToHead = isHeadToHeadFixture(fixture);
          const sportLabel = fixture.sport_name || "Sports";
          const tourneyLabel = fixture.tournament_name || sportLabel;
          const displayTitle = getFixtureDisplayTitle(fixture);
          const homeHex = getTeamAccentHex(
            fixture.home.name,
            fixture.home.color,
            fixture.home_color
          );
          const awayHex = getTeamAccentHex(
            fixture.away.name,
            fixture.away.color,
            fixture.away_color
          );
          const hasScores =
            fixture.home_score !== null &&
            fixture.home_score !== undefined &&
            fixture.away_score !== null &&
            fixture.away_score !== undefined;

          const startMs = Date.parse(fixture.start);
          const msRemaining = Number.isNaN(startMs) ? 0 : startMs - nowMs;

          return (
            <article
              key={fixture.id}
              className="relative flex w-[86%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[24px] border border-white/[0.1] bg-[#0e172c] p-4 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.75)] sm:w-[70%] sm:p-5 md:w-[54%] lg:w-[46%] xl:w-[40%]"
            >
              {/* Soft Team-Tinted Stadium Aura */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: lowEndMode
                    ? "linear-gradient(135deg, #0f1b33 0%, #0b1326 100%)"
                    : `radial-gradient(ellipse 75% 85% at 22% 28%, ${hexToRgba(homeHex, 0.34)}, transparent 65%), radial-gradient(ellipse 70% 85% at 82% 30%, ${hexToRgba(awayHex, 0.22)}, transparent 65%), linear-gradient(180deg, rgba(14,23,44,0.35) 0%, rgba(10,16,32,0.92) 100%)`,
                }}
                aria-hidden="true"
              />

              {/* Subtle Concentric Stadium Arc Lines */}
              {!lowEndMode && (
                <svg
                  className="pointer-events-none absolute inset-0 size-full opacity-[0.07]"
                  viewBox="0 0 400 260"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="200"
                    cy="155"
                    r="110"
                    stroke="white"
                    strokeWidth="1"
                  />
                  <circle
                    cx="200"
                    cy="155"
                    r="175"
                    stroke="white"
                    strokeWidth="1"
                  />
                  <circle
                    cx="200"
                    cy="155"
                    r="240"
                    stroke="white"
                    strokeWidth="1"
                  />
                </svg>
              )}

              {/* Top Pills: LIVE + Sport */}
              <div className="relative z-10 flex items-center gap-2">
                {isLive ? (
                  <span className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#f43f5e] px-2.5 py-1 text-[11px] font-bold leading-none text-white shadow-[0_4px_14px_rgba(244,63,94,0.45)]">
                    <span className="size-1.5 animate-pulse motion-reduce:animate-none rounded-full bg-white" />
                    Live
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-white/15 bg-black/35 px-3 py-1 font-mono text-[11px] font-semibold text-slate-200 uppercase tabular-nums">
                    {msRemaining > 0
                      ? formatCompactCountdown(msRemaining)
                      : formatBannerStart(fixture.start)}
                  </span>
                )}

                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 text-xs font-medium text-slate-100 backdrop-blur-sm">
                  <SportCategoryIcon
                    sport={sportLabel}
                    className="size-3.5 text-slate-200"
                  />
                  <span>{sportLabel}</span>
                </span>
              </div>

              {/* Center Matchup Circles */}
              <div className="relative z-10 my-5 sm:my-6">
                {headToHead ? (
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
                    <div className="flex min-w-0 flex-col items-center text-center">
                      <TeamCrest
                        team={fixture.home}
                        fallbackColor={fixture.home_color}
                        size="lg"
                      />
                      <p className="mt-2.5 w-full truncate text-[13px] font-semibold text-white sm:text-[15px]">
                        {fixture.home.name}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-center justify-center">
                      {hasScores ? (
                        <span className="rounded-full border border-white/15 bg-[#162442]/90 px-3 py-1 font-mono text-sm font-extrabold text-white tabular-nums">
                          {fixture.home_score} - {fixture.away_score}
                        </span>
                      ) : (
                        <span className="flex size-9 items-center justify-center rounded-full border border-white/10 bg-[#1a2946]/80 text-xs font-semibold text-slate-300">
                          vs
                        </span>
                      )}
                    </div>

                    <div className="flex min-w-0 flex-col items-center text-center">
                      <TeamCrest
                        team={fixture.away}
                        fallbackColor={fixture.away_color}
                        size="lg"
                      />
                      <p className="mt-2.5 w-full truncate text-[13px] font-semibold text-white sm:text-[15px]">
                        {fixture.away.name}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3.5 py-2">
                    <TeamCrest
                      team={fixture.home}
                      fallbackColor={fixture.home_color}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h2 className="line-clamp-2 text-lg font-bold leading-snug text-white sm:text-xl">
                        {displayTitle}
                      </h2>
                      <p className="mt-1 text-xs text-slate-300/80">
                        {isLive
                          ? "Live broadcast feed"
                          : formatBannerStart(fixture.start)}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Tournament Name + Watch Live CTA */}
              <div className="relative z-10 flex items-end justify-between gap-3">
                <p className="line-clamp-2 min-w-0 flex-1 text-xs leading-relaxed text-slate-300/85 sm:text-[13px]">
                  {tourneyLabel}
                </p>

                <button
                  type="button"
                  data-tv-focusable="true"
                  onClick={() => onSelectFixture(fixture)}
                  className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-[#5582ff] to-[#3964f6] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_22px_rgba(63,108,248,0.48)] transition hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-5 sm:text-sm"
                >
                  <PlaySignalIcon className="size-3.5" />
                  <span>{isLive ? "Watch live" : "Match info"}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Centered Pagination Dots */}
      {spotlightFixtures.length > 1 && (
        <div
          className="mt-3.5 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Featured matches slides"
        >
          {spotlightFixtures.map((item, idx) => {
            const isActive = idx === safeActive;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Featured match ${idx + 1}: ${getFixtureDisplayTitle(item)}`}
                onClick={() => scrollToSlide(idx)}
                className={`h-1.5 cursor-pointer rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#537cff] ${
                  isActive
                    ? "w-6 bg-[#4f7cff]"
                    : "w-1.5 bg-white/20 hover:bg-white/40"
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

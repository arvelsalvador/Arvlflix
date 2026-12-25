"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ResolutionBadge from "@/components/ResolutionBadge";
import { useContinueWatching } from "@/lib/continueWatching";
import {
  extractYearFromDate,
  parseResolutionTier,
  resolveSportsResolution,
} from "@/lib/mediaQuality";
import type { AnimeShow } from "@/types/anime";
import type { HomeFeedResponse, Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { SportplusFixture, SportplusMatchesResponse } from "@/lib/sportplus";
import { useMobileLang } from "../model/mobileI18n";
import {
  animeToMobileItem,
  getMobileWatchHref,
  getPosterFallbackGradient,
  movieToMobileItem,
  seriesToMobileItem,
  type MobileCatalogItem,
} from "../model/mobileTypes";
import FeaturedHeroCard from "./FeaturedHeroCard";
import HorizontalCarousel from "./HorizontalCarousel";
import { ChevronRightIcon, CloseIcon, PlayIcon } from "./MobileIcons";
import MobileShell from "./MobileShell";
import PosterCard from "./PosterCard";
import { SportsCardBackdrop, TeamCircleLogo } from "./SportsMatchCardVisuals";

function CarouselSkeleton() {
  return (
    <div className="apk-no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="w-[116px] shrink-0">
          <div className="aspect-[2/3] w-full rounded-[var(--apk-radius-md)] bg-[#111B42] animate-pulse" />
          <div className="mt-2 h-3.5 w-24 rounded bg-[#152254] animate-pulse" />
        </div>
      ))}
    </div>
  );
}

function SectionRow({
  title,
  seeAllHref,
  seeAllLabel,
  items,
  loading,
}: {
  title: string;
  seeAllHref: string;
  seeAllLabel: string;
  items: MobileCatalogItem[];
  loading: boolean;
}) {
  return (
    <section className="mt-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-[family-name:var(--font-poppins)] text-[21px] font-extrabold tracking-[-0.02em] text-white">
          {title}
        </h2>
        <Link
          href={seeAllHref}
          className="apk-see-all-pill inline-flex min-h-[34px] items-center gap-1 px-3.5 text-[12.5px] font-bold active:opacity-75 transition-opacity"
        >
          <span>{seeAllLabel}</span>
          <ChevronRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      {loading ? (
        <CarouselSkeleton />
      ) : items.length === 0 ? null : (
        <HorizontalCarousel ariaLabel={title}>
          {items.map((item) => (
            <PosterCard
              key={`${item.kind}-${item.id}`}
              item={item}
              variant="carousel"
            />
          ))}
        </HorizontalCarousel>
      )}
    </section>
  );
}

export default function MobileHomeView() {
  const { t } = useMobileLang();
  const { items: continueItems, remove: removeContinue } = useContinueWatching();

  const [movies, setMovies] = useState<MobileCatalogItem[]>([]);
  const [series, setSeries] = useState<MobileCatalogItem[]>([]);
  const [anime, setAnime] = useState<MobileCatalogItem[]>([]);
  const [sportsMatches, setSportsMatches] = useState<SportplusFixture[]>([]);

  const [moviesLoading, setMoviesLoading] = useState(true);
  const [seriesLoading, setSeriesLoading] = useState(true);
  const [animeLoading, setAnimeLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadMovies() {
      setMoviesLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/movies");
        if (!res.ok) throw new Error("Could not load movies");
        const data = (await res.json()) as HomeFeedResponse | Movie[];
        if (!active) return;

        const rawList: Movie[] = Array.isArray(data)
          ? data
          : [
              ...(data.topTen ?? []),
              ...(data.trending ?? []),
              ...(data.newReleases ?? []),
            ];
        const seen = new Set<number>();
        const deduped: MobileCatalogItem[] = [];
        for (const m of rawList) {
          if (!m || seen.has(m.id)) continue;
          seen.add(m.id);
          deduped.push(movieToMobileItem(m));
        }
        setMovies(deduped);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load catalog");
        }
      } finally {
        if (active) setMoviesLoading(false);
      }
    }

    async function loadSeries() {
      setSeriesLoading(true);
      try {
        const res = await fetch("/api/series?limit=14&page=1");
        if (!res.ok) return;
        const data = (await res.json()) as SeriesShow[];
        if (!active || !Array.isArray(data)) return;
        setSeries(data.map(seriesToMobileItem));
      } catch {
        // Non-blocking
      } finally {
        if (active) setSeriesLoading(false);
      }
    }

    async function loadAnime() {
      setAnimeLoading(true);
      try {
        const res = await fetch("/api/anime?limit=14&page=1");
        if (!res.ok) return;
        const data = (await res.json()) as AnimeShow[];
        if (!active || !Array.isArray(data)) return;
        setAnime(data.map(animeToMobileItem));
      } catch {
        // Non-blocking
      } finally {
        if (active) setAnimeLoading(false);
      }
    }

    async function loadSports() {
      try {
        const res = await fetch("/api/sports/sportplus/matches?lang=en");
        if (!res.ok) return;
        const data = (await res.json()) as SportplusMatchesResponse;
        if (!active || !Array.isArray(data?.items)) return;
        const sorted = [...data.items].sort((a, b) => {
          if (a.is_live !== b.is_live) return a.is_live ? -1 : 1;
          return (a.start || "").localeCompare(b.start || "");
        });
        setSportsMatches(sorted.slice(0, 8));
      } catch {
        // Non-blocking
      }
    }

    void Promise.all([loadMovies(), loadSeries(), loadAnime(), loadSports()]);

    return () => {
      active = false;
    };
  }, [reloadTick]);

  const featuredMovies = useMemo(() => movies.slice(0, 5), [movies]);
  const featuredSeries = useMemo(() => series.slice(0, 5), [series]);
  const featuredAnime = useMemo(() => anime.slice(0, 5), [anime]);
  const liveCount = useMemo(
    () => sportsMatches.filter((m) => m.is_live).length,
    [sportsMatches]
  );

  return (
    <MobileShell showCategoryTabs activeTopTab="home" activeBottomTab="home">
      {/* Featured Hero Card with Movies / Series / Anime toggle */}
      <FeaturedHeroCard
        movies={featuredMovies}
        series={featuredSeries}
        anime={featuredAnime}
        loadingMovies={moviesLoading}
        loadingSeries={seriesLoading}
        loadingAnime={animeLoading}
      />

      {error && movies.length === 0 && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-[var(--apk-radius-md)] border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="shrink-0 rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {/* Continue Watching Row (if user has in-progress items) */}
      {continueItems.length > 0 && (
        <section className="mt-6">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="font-[family-name:var(--font-poppins)] text-[19px] font-extrabold tracking-[-0.02em] text-white">
              {t("continueWatching")}
            </h2>
          </div>

          <HorizontalCarousel ariaLabel={t("continueWatching")}>
            {continueItems.map((entry) => {
              const href = getMobileWatchHref(entry.kind, entry.id, {
                autoplay: true,
              });
              return (
                <div
                  key={entry.key}
                  className="relative w-[212px] shrink-0 overflow-hidden rounded-[var(--apk-radius-md)] bg-gradient-to-b from-[#0c153a] to-[#080e26] shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
                >
                  <Link href={href} className="block active:opacity-85">
                    <div
                      className="relative aspect-video w-full overflow-hidden"
                      style={{
                        background: getPosterFallbackGradient(
                          entry.title,
                          entry.id
                        ),
                      }}
                    >
                      {(entry.backdrop || entry.poster) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={entry.backdrop || entry.poster}
                          alt={entry.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#070C24] via-transparent to-transparent" />
                      <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#14B87A] text-[#041810] shadow-md">
                        <PlayIcon className="h-3.5 w-3.5" />
                      </span>
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-[#1C2A57]">
                        <div
                          className="h-full bg-[#14B87A]"
                          style={{
                            width: `${Math.max(8, Math.min(100, entry.progress || 15))}%`,
                          }}
                        />
                      </div>
                    </div>
                    <div className="px-3 py-2.5">
                      <p className="truncate text-[13px] font-bold text-white">
                        {entry.title}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5 min-w-0 text-[11px] font-medium text-[#93A4CE]">
                        <ResolutionBadge
                          quality={parseResolutionTier(entry.quality) ?? "4K"}
                          size="xs"
                        />
                        {entry.year && entry.year > 0 ? (
                          <span className="shrink-0 tabular-nums">{entry.year}</span>
                        ) : null}
                        <span className="truncate">
                          {entry.year && entry.year > 0 ? "· " : ""}
                          {entry.subtitle || entry.kind.toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => removeContinue(entry.key)}
                    aria-label={`${t("remove")} ${entry.title}`}
                    className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#060B22]/85 border-[1.7px] border-[var(--apk-outline-neutral)] text-slate-200 cursor-pointer"
                  >
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </HorizontalCarousel>
        </section>
      )}

      {/* Movies Carousel */}
      <SectionRow
        title={t("movies")}
        seeAllHref="/mobile/movies"
        seeAllLabel={t("seeAll")}
        items={movies.slice(0, 14)}
        loading={moviesLoading}
      />

      {/* Series Carousel */}
      <SectionRow
        title={t("series")}
        seeAllHref="/mobile/series"
        seeAllLabel={t("seeAll")}
        items={series.slice(0, 14)}
        loading={seriesLoading}
      />

      {/* Anime Carousel */}
      <SectionRow
        title={t("anime")}
        seeAllHref="/mobile/anime"
        seeAllLabel={t("seeAll")}
        items={anime.slice(0, 14)}
        loading={animeLoading}
      />

      {/* Live Sports Preview Carousel */}
      {sportsMatches.length > 0 && (
        <section className="mt-6">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="font-[family-name:var(--font-poppins)] text-[21px] font-extrabold tracking-[-0.02em] text-white">
                {t("liveSports")}
              </h2>
              {liveCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 border border-red-500/40 px-2 py-0.5 text-[10px] font-extrabold uppercase text-red-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                  {liveCount} {t("live")}
                </span>
              )}
            </div>
            <Link
              href="/mobile/sports"
              className="apk-see-all-pill inline-flex min-h-[34px] items-center gap-1 px-3.5 text-[12.5px] font-bold active:opacity-75 transition-opacity"
            >
              <span>{t("seeAll")}</span>
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>

          <HorizontalCarousel ariaLabel={t("liveSports")}>
            {sportsMatches.map((match) => (
              <Link
                key={match.id}
                href={`/mobile/sports?match=${match.id}`}
                className="relative flex w-[276px] min-h-[172px] shrink-0 flex-col justify-between overflow-hidden rounded-[var(--apk-radius-lg)] p-4 shadow-[0_10px_26px_rgba(0,0,0,0.5)] active:opacity-85"
              >
                <SportsCardBackdrop match={match} />

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="truncate text-[12px] font-bold text-[#D7E4FF] drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                    {match.tournament_name || match.sport_name || "Sports"}
                  </span>
                  {match.is_live ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-red-600/90 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white shadow-sm">
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      {t("live")}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-[6px] bg-[#0E183E]/90 px-2 py-0.5 text-[10px] font-semibold text-[#D2E0FF]">
                      {t("upcoming")}
                    </span>
                  )}
                </div>

                <div className="relative z-10 my-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TeamCircleLogo
                        team={match.home}
                        fallbackColor={match.home_color}
                        size="md"
                      />
                      <span className="truncate text-[14px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                        {match.home?.name || "Home"}
                      </span>
                    </div>
                    {match.is_live && match.home_score !== null && (
                      <span className="shrink-0 text-[15px] font-extrabold text-[#19CC88]">
                        {match.home_score}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TeamCircleLogo
                        team={match.away}
                        fallbackColor={match.away_color}
                        size="md"
                      />
                      <span className="truncate text-[14px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                        {match.away?.name || "Away"}
                      </span>
                    </div>
                    {match.is_live && match.away_score !== null && (
                      <span className="shrink-0 text-[15px] font-extrabold text-[#19CC88]">
                        {match.away_score}
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11.5px] font-bold">
                  <div className="flex min-w-0 items-center gap-1.5 text-[#B8CAEE]">
                    <ResolutionBadge quality={resolveSportsResolution(match)} size="xs" />
                    {extractYearFromDate(match.start) ? (
                      <span className="shrink-0 tabular-nums">
                        {extractYearFromDate(match.start)}
                      </span>
                    ) : null}
                    <span className="truncate">
                      {extractYearFromDate(match.start) ? "· " : ""}
                      {match.sport_name || t("sports")}
                    </span>
                  </div>
                  <span className="shrink-0 text-[#19CC88]">
                    {match.is_live ? `${t("watchLive")} →` : `${t("upcoming")} →`}
                  </span>
                </div>
              </Link>
            ))}
          </HorizontalCarousel>
        </section>
      )}
    </MobileShell>
  );
}

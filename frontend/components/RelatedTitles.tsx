"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  appendGenreParam,
  buildGenreCatalogHref,
  resolveSeeMoreGenre,
} from "@/lib/genreFilterContext";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeShow } from "@/types/anime";
import { pickBestTorrent } from "@/lib/torrent";
import {
  resolveAnimeResolutionSources,
  resolveMovieResolutionSources,
  resolveSeriesResolutionSources,
  type ResolutionSources,
} from "@/lib/mediaQuality";
import ResolutionBadge from "@/components/ResolutionBadge";

export type RelatedMediaType = "movie" | "series" | "anime";

interface RelatedCardItem {
  id: number;
  imdbCode?: string;
  title: string;
  poster: string;
  year: number;
  genre?: string;
  rating: number;
  seeds?: number;
  resolutionSources: ResolutionSources;
  raw: Movie | SeriesShow | AnimeShow;
}

interface RelatedTitlesProps {
  type: RelatedMediaType;
  currentId: number;
  currentImdbCode?: string | null;
  genres?: string[];
  className?: string;
}

const ROW_SIZE = 6;

const TYPE_CONFIG: Record<
  RelatedMediaType,
  {
    popularUrl: string;
    latestUrl: string;
    moreLabel: string;
    moreHref: string;
    detailPrefix: string;
    cachePrefix: string;
  }
> = {
  movie: {
    popularUrl: "/api/movies?category=popular&limit=14",
    latestUrl: "/api/movies?category=latest&limit=14",
    moreLabel: "More Movies Like This",
    moreHref: "/movies",
    detailPrefix: "/movie",
    cachePrefix: "arvlflix_movie_",
  },
  series: {
    popularUrl: "/api/series?sort=popular&limit=14",
    latestUrl: "/api/series?sort=newest&limit=14",
    moreLabel: "More Series Like This",
    moreHref: "/series",
    detailPrefix: "/series",
    cachePrefix: "arvlflix_series_",
  },
  anime: {
    popularUrl: "/api/anime?filter=bypopularity&limit=14",
    latestUrl: "/api/anime?filter=newest&limit=14",
    moreLabel: "More Anime Like This",
    moreHref: "/anime",
    detailPrefix: "/anime",
    cachePrefix: "arvlflix_anime_",
  },
};

function normalizeItems(
  type: RelatedMediaType,
  data: unknown,
): RelatedCardItem[] {
  if (!Array.isArray(data)) return [];

  if (type === "movie") {
    return (data as Movie[])
      .filter((m) => m && typeof m.id === "number")
      .map((m) => ({
        id: m.id,
        imdbCode: m.imdb_code?.trim().toLowerCase() || undefined,
        title: m.title_english || m.title || "Untitled",
        poster: m.large_cover_image || m.medium_cover_image || "",
        year: m.year ?? 0,
        genre: m.genres?.[0],
        rating: m.rating ?? 0,
        seeds: pickBestTorrent(m.torrents)?.seeds,
        resolutionSources: resolveMovieResolutionSources(m),
        raw: m,
      }));
  }

  if (type === "series") {
    return (data as SeriesShow[])
      .filter((s) => s && typeof s.id === "number")
      .map((s) => ({
        id: s.id,
        imdbCode: s.imdb_id?.trim().toLowerCase() || undefined,
        title: s.name || "Untitled",
        poster: s.poster || "",
        year: s.year ?? 0,
        genre: s.genres?.[0],
        rating: s.rating ?? 0,
        resolutionSources: resolveSeriesResolutionSources(s),
        raw: s,
      }));
  }

  return (data as AnimeShow[])
    .filter((a) => a && typeof a.id === "number")
    .map((a) => ({
      id: a.id,
      title: a.title || "Untitled",
      poster: a.poster || "",
      year: a.year ?? 0,
      genre: a.genres?.[0],
      rating: a.rating ?? 0,
      resolutionSources: resolveAnimeResolutionSources(a),
      raw: a,
    }));
}

function selectUniqueRow(
  items: RelatedCardItem[],
  excludedIds: Set<number>,
  excludedImdbCodes: Set<string>,
  limit: number,
): RelatedCardItem[] {
  const picked: RelatedCardItem[] = [];
  for (const item of items) {
    if (excludedIds.has(item.id)) continue;
    if (item.imdbCode && excludedImdbCodes.has(item.imdbCode)) continue;

    excludedIds.add(item.id);
    if (item.imdbCode) excludedImdbCodes.add(item.imdbCode);
    picked.push(item);

    if (picked.length >= limit) break;
  }
  return picked;
}

function subscribeNoop() {
  return () => {};
}

function getGenreQueryParam(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("genre") || "";
}

export default function RelatedTitles({
  type,
  currentId,
  currentImdbCode,
  genres,
  className = "mt-7 sm:mt-8",
}: RelatedTitlesProps) {
  const config = TYPE_CONFIG[type];
  const activeFilterGenre = useSyncExternalStore(
    subscribeNoop,
    getGenreQueryParam,
    () => ""
  );

  const resolvedGenre = resolveSeeMoreGenre(type, activeFilterGenre, genres);
  const moreHref = buildGenreCatalogHref(
    config.moreHref,
    type,
    activeFilterGenre,
    genres
  );
  const primaryGenre =
    resolvedGenre ||
    genres?.find((g) => g && g.trim().length > 0)?.trim() ||
    "";
  const genreQuery = primaryGenre
    ? `&genre=${encodeURIComponent(primaryGenre)}`
    : "";
  const popularUrl = `${config.popularUrl}${genreQuery}`;
  const latestUrl = `${config.latestUrl}${genreQuery}`;

  const [popularRow, setPopularRow] = useState<RelatedCardItem[]>([]);
  const [latestRow, setLatestRow] = useState<RelatedCardItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const loadRelated = async () => {
      try {
        const [popRes, latestRes] = await Promise.all([
          fetch(popularUrl, { signal: controller.signal }).catch(
            () => null,
          ),
          fetch(latestUrl, { signal: controller.signal }).catch(
            () => null,
          ),
        ]);

        const [popJson, latestJson] = await Promise.all([
          popRes && popRes.ok ? popRes.json().catch(() => []) : [],
          latestRes && latestRes.ok ? latestRes.json().catch(() => []) : [],
        ]);

        if (!active) return;

        const excludedIds = new Set<number>([currentId]);
        const excludedImdbCodes = new Set<string>();
        const normalizedImdb = currentImdbCode?.trim().toLowerCase();
        if (normalizedImdb) {
          excludedImdbCodes.add(normalizedImdb);
        }

        const popular = selectUniqueRow(
          normalizeItems(type, popJson),
          excludedIds,
          excludedImdbCodes,
          ROW_SIZE,
        );
        const latest = selectUniqueRow(
          normalizeItems(type, latestJson),
          excludedIds,
          excludedImdbCodes,
          ROW_SIZE,
        );

        setPopularRow(popular);
        setLatestRow(latest);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadRelated();

    return () => {
      active = false;
      controller.abort();
    };
  }, [type, currentId, currentImdbCode, popularUrl, latestUrl]);

  const handleCardClick = (item: RelatedCardItem) => {
    try {
      window.sessionStorage.setItem(
        `${config.cachePrefix}${item.id}`,
        JSON.stringify(item.raw),
      );
    } catch {
      // ignore storage errors
    }
  };

  if (!loading && popularRow.length === 0 && latestRow.length === 0) {
    return null;
  }

  return (
    <section className={className}>
      <h3 className="mb-3 text-lg sm:text-xl font-bold tracking-tight text-white">
        You may also like
      </h3>

      {loading ? (
        <div className="space-y-6">
          {["Most Popular", "Latest Releases"].map((label) => (
            <div key={label} className="space-y-2.5 sm:space-y-3">
              <h4 className="text-sm font-semibold text-slate-300">{label}</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-5 gap-y-8">
                {Array.from({ length: ROW_SIZE }).map((_, i) => (
                  <div key={i} className="flex flex-col">
                    <div className="relative aspect-[2/3] w-full rounded-[var(--arvl-radius-md)] overflow-hidden arvl-shimmer" />
                    <div className="mt-3 space-y-2">
                      <div className="h-3.5 w-4/5 rounded arvl-shimmer" />
                      <div className="flex items-center justify-between">
                        <div className="h-3 w-10 rounded arvl-shimmer" />
                        <div className="h-3 w-10 rounded arvl-shimmer" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {popularRow.length > 0 && (
            <div className="space-y-2.5 sm:space-y-3">
              <h4 className="text-xs sm:text-sm font-semibold text-slate-300">
                Most Popular
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-2.5 gap-y-5 sm:gap-x-5 sm:gap-y-8">
                {popularRow.map((item) => (
                  <RelatedCard
                    key={item.id}
                    type={type}
                    item={item}
                    href={appendGenreParam(
                      `${config.detailPrefix}/${item.id}`,
                      activeFilterGenre
                    )}
                    onClick={() => handleCardClick(item)}
                  />
                ))}
              </div>
            </div>
          )}

          {latestRow.length > 0 && (
            <div className="space-y-2.5 sm:space-y-3">
              <h4 className="text-xs sm:text-sm font-semibold text-slate-300">
                Latest Releases
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-2.5 gap-y-5 sm:gap-x-5 sm:gap-y-8">
                {latestRow.map((item) => (
                  <RelatedCard
                    key={item.id}
                    type={type}
                    item={item}
                    href={appendGenreParam(
                      `${config.detailPrefix}/${item.id}`,
                      activeFilterGenre
                    )}
                    onClick={() => handleCardClick(item)}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="pt-1 flex justify-center">
            <Link
              href={moreHref}
              className="inline-flex items-center gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0A1330]/80 px-6 py-2.5 text-sm font-semibold text-white/90 transition hover:border-transparent hover:bg-[#3568FF] hover:text-white"
            >
              <span>{config.moreLabel}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

function RelatedCard({
  item,
  href,
  onClick,
}: {
  type?: RelatedMediaType;
  item: RelatedCardItem;
  href: string;
  onClick: () => void;
}) {
  const yearGenre = [
    item.year > 0 ? String(item.year) : null,
    item.genre || null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={href}
      onClick={onClick}
      className="group flex flex-col cursor-pointer select-none focus:outline-none"
    >
      {/* Poster with exact homepage hover animation */}
      <div className="arvl-poster-hover relative aspect-[2/3] w-full rounded-[var(--arvl-radius-md)] overflow-hidden bg-[#0B0F1E] shadow-[0_10px_28px_rgba(0,0,0,0.45)] group-focus-visible:ring-2 group-focus-visible:ring-white/70">
        {item.poster ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={item.poster}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-106"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center px-3 text-center text-xs text-slate-500">
            {item.title}
          </div>
        )}

        <ResolutionBadge
          torrentQuality={item.resolutionSources.torrent}
          embeddedQuality={item.resolutionSources.embedded}
          variant="poster"
          size="sm"
          className="pointer-events-none absolute right-2 top-2 sm:right-2.5 sm:top-2.5 z-10"
        />

        <span
          aria-hidden="true"
          className="arvl-play-disc pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 scale-90 opacity-0 transition-all duration-300 ease-out group-hover:scale-100 group-hover:opacity-100"
        >
          <svg className="h-12 w-12 fill-current" viewBox="0 0 24 24">
            <path d="M6 3.6c0-.78.86-1.26 1.53-.86l14.08 8.4a1 1 0 0 1 0 1.72l-14.08 8.4A1 1 0 0 1 6 20.4V3.6z" />
          </svg>
        </span>

        {/* Subtle specular sheen sweep on hover */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-full"
        />
      </div>

      {/* 3-row left-aligned metadata below poster */}
      <div className="mt-2 sm:mt-2.5 text-left">
        <h5
          title={item.title}
          className="text-xs sm:text-sm font-bold text-white/95 group-hover:text-white leading-snug truncate transition-colors"
        >
          {item.title}
        </h5>

        {yearGenre && (
          <p className="mt-0.5 truncate text-[11px] sm:text-xs font-medium text-slate-400 tabular-nums">
            {yearGenre}
          </p>
        )}

        <div className="mt-1 flex items-center gap-2 text-[11px] sm:text-xs">
          {item.rating > 0 ? (
            <span className="inline-flex items-center gap-1 text-[#F5B942] font-semibold tabular-nums shrink-0">
              <svg
                className="h-3 w-3 fill-current"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
              <span>{item.rating.toFixed(1)}</span>
            </span>
          ) : (
            <span className="text-[10px] font-semibold text-slate-500">N/A</span>
          )}

          {typeof item.seeds === "number" && item.seeds > 0 && (
            <span className="inline-flex items-center gap-1.5 text-slate-400 tabular-nums shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]" />
              {item.seeds} seeds
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

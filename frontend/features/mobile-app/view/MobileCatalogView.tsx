"use client";

import { useCallback, useEffect, useState } from "react";
import type { AnimeShow } from "@/types/anime";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import { useMobileLang } from "../model/mobileI18n";
import {
  animeToMobileItem,
  movieToMobileItem,
  seriesToMobileItem,
  type MobileCatalogItem,
  type MobileMediaKind,
} from "../model/mobileTypes";
import MobileShell from "./MobileShell";
import PosterCard from "./PosterCard";

const MOVIE_SERIES_GENRES = [
  "All",
  "Action",
  "Drama",
  "Comedy",
  "Sci-Fi",
  "Thriller",
  "Horror",
  "Romance",
  "Adventure",
  "Animation",
  "Crime",
  "Fantasy",
] as const;

const ANIME_GENRES = [
  "All",
  "Action",
  "Drama",
  "Comedy",
  "Sci-Fi",
  "Thriller",
  "Horror",
  "Romance",
  "Adventure",
  "Fantasy",
] as const;

type SortKey = "popular" | "latest" | "top_rated" | "decent_rated" | "airing";

interface MobileCatalogViewProps {
  kind: MobileMediaKind;
}

export default function MobileCatalogView({ kind }: MobileCatalogViewProps) {
  const { t } = useMobileLang();

  const [genre, setGenre] = useState<string>("All");
  const [sort, setSort] = useState<SortKey>("popular");
  const [page, setPage] = useState<number>(1);
  const [items, setItems] = useState<MobileCatalogItem[]>([]);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState<number>(0);

  const genres = kind === "anime" ? ANIME_GENRES : MOVIE_SERIES_GENRES;

  const sortOptions: { id: SortKey; label: string }[] =
    kind === "anime"
      ? [
          { id: "popular", label: t("popular") },
          { id: "airing", label: t("airing") },
          { id: "latest", label: t("newest") },
          { id: "top_rated", label: t("topRated") },
        ]
      : kind === "series"
        ? [
            { id: "popular", label: t("popular") },
            { id: "latest", label: t("newest") },
            { id: "top_rated", label: t("topRated") },
            { id: "decent_rated", label: t("decent") },
          ]
        : [
            { id: "popular", label: t("popular") },
            { id: "latest", label: t("latest") },
            { id: "top_rated", label: t("topRated") },
            { id: "decent_rated", label: t("decent") },
          ];

  const buildUrl = useCallback(
    (targetPage: number) => {
      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("limit", "24");
      if (genre !== "All") {
        params.set("genre", genre);
      }

      if (kind === "movie") {
        params.set("category", sort === "popular" ? "popular" : sort);
        return `/api/movies?${params.toString()}`;
      }
      if (kind === "series") {
        const seriesSort =
          sort === "latest"
            ? "newest"
            : sort === "top_rated" || sort === "decent_rated"
              ? sort
              : "popular";
        params.set("sort", seriesSort);
        return `/api/series?${params.toString()}`;
      }
      const animeFilter =
        sort === "latest"
          ? "newest"
          : sort === "airing"
            ? "airing"
            : sort === "top_rated"
              ? "top_rated"
              : "bypopularity";
      params.set("filter", animeFilter);
      return `/api/anime?${params.toString()}`;
    },
    [genre, kind, sort]
  );

  useEffect(() => {
    let active = true;

    async function fetchFirstPage() {
      try {
        const res = await fetch(buildUrl(1));
        if (!res.ok) throw new Error(`Failed to load ${kind} catalog`);
        const headerMore = res.headers.get("X-Has-More") === "true";
        const data = await res.json();
        if (!active) return;

        const mapped: MobileCatalogItem[] = Array.isArray(data)
          ? kind === "movie"
            ? (data as Movie[]).map(movieToMobileItem)
            : kind === "series"
              ? (data as SeriesShow[]).map(seriesToMobileItem)
              : (data as AnimeShow[]).map(animeToMobileItem)
          : [];
        setItems(mapped);
        setHasMore(headerMore && mapped.length > 0);
        setError(null);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load catalog");
          setItems([]);
          setHasMore(false);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchFirstPage();
    return () => {
      active = false;
    };
  }, [buildUrl, kind, retryTick]);

  const handleSelectSort = (nextSort: SortKey) => {
    if (nextSort === sort) return;
    setSort(nextSort);
    setPage(1);
    setError(null);
    setLoading(true);
  };

  const handleSelectGenre = (nextGenre: string) => {
    if (nextGenre === genre) return;
    setGenre(nextGenre);
    setPage(1);
    setError(null);
    setLoading(true);
  };

  const handleRetry = () => {
    setPage(1);
    setError(null);
    setLoading(true);
    setRetryTick((n) => n + 1);
  };

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await fetch(buildUrl(nextPage));
      if (!res.ok) throw new Error("Failed to load more");
      const headerMore = res.headers.get("X-Has-More") === "true";
      const data = await res.json();
      const mapped: MobileCatalogItem[] = Array.isArray(data)
        ? kind === "movie"
          ? (data as Movie[]).map(movieToMobileItem)
          : kind === "series"
            ? (data as SeriesShow[]).map(seriesToMobileItem)
            : (data as AnimeShow[]).map(animeToMobileItem)
        : [];

      setItems((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        const added = mapped.filter((i) => !seen.has(i.id));
        return [...prev, ...added];
      });
      setPage(nextPage);
      setHasMore(headerMore && mapped.length > 0);
    } catch {
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };

  const topTab = kind === "movie" ? "none" : kind;

  return (
    <MobileShell showCategoryTabs activeTopTab={topTab} activeBottomTab="home">
      {kind === "movie" && (
        <div className="mb-3 flex items-center justify-between">
          <h1 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold tracking-[-0.02em] text-white">
            {t("movies")}
          </h1>
        </div>
      )}
      {/* Sort Pills */}
      <div className="apk-no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        {sortOptions.map((opt) => {
          const active = sort === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelectSort(opt.id)}
              aria-pressed={active}
              className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
                active
                  ? "border-[#14B87A] bg-[#14B87A] text-[#041810]"
                  : "border-[#27386E] bg-[#0D1638] text-[#B8C7EC] active:bg-[#162354]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Genre Pills */}
      <div className="apk-no-scrollbar -mx-4 mt-2.5 flex items-center gap-1.5 overflow-x-auto px-4 pb-1">
        {genres.map((g) => {
          const active = genre === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => handleSelectGenre(g)}
              aria-pressed={active}
              className={`min-h-[36px] shrink-0 rounded-[10px] border px-3 text-[12px] font-semibold transition-colors cursor-pointer ${
                active
                  ? "border-[#4B82FF] bg-[#2E6BFF]/25 text-white"
                  : "border-[#1E2C5E] bg-[#0A112D] text-[#92A3CD] active:text-white"
              }`}
            >
              {g === "All" ? t("all") : g}
            </button>
          );
        })}
      </div>

      {/* Grid Results */}
      {error && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={handleRetry}
            className="shrink-0 rounded-xl bg-[#2E6BFF] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {loading ? (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx}>
              <div className="aspect-[2/3] w-full rounded-[14px] bg-[#111B42] animate-pulse" />
              <div className="mt-2 h-3.5 w-4/5 rounded bg-[#162456] animate-pulse" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="apk-card mt-8 rounded-[20px] p-8 text-center">
          <p className="text-sm font-bold text-white">{t("noResults")}</p>
          <button
            type="button"
            onClick={() => {
              setGenre("All");
              setSort("popular");
              setPage(1);
              setError(null);
              setLoading(true);
            }}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#2E6BFF] px-5 text-sm font-bold text-white cursor-pointer"
          >
            {t("all")}
          </button>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {items.map((item) => (
              <PosterCard
                key={`${item.kind}-${item.id}`}
                item={item}
                variant="grid"
                showRating
              />
            ))}
          </div>

          {hasMore && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="flex min-h-[46px] w-full max-w-xs items-center justify-center rounded-[14px] border border-[#2C3E78] bg-[#0E183F] px-6 text-sm font-bold text-white active:bg-[#192862] disabled:opacity-50 cursor-pointer"
              >
                {loadingMore ? t("loading") : t("loadMore")}
              </button>
            </div>
          )}
        </>
      )}
    </MobileShell>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ResolutionBadge from "@/components/ResolutionBadge";
import { pushUrlHistory } from "@/lib/historyNavigation";
import type { AnimeShow } from "@/types/anime";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import {
  animeToMobileItem,
  getMobileWatchHref,
  getPosterFallbackGradient,
  movieToMobileItem,
  seriesToMobileItem,
  type MobileCatalogItem,
  type MobileMediaKind,
} from "../model/mobileTypes";
import {
  BookmarkIcon,
  ChevronDownIcon,
  GridIcon,
  MenuIcon,
  SlidersIcon,
} from "./MobileIcons";
import MobilePagination from "./MobilePagination";
import MobileShell from "./MobileShell";
import PosterCard from "./PosterCard";

const CATALOG_PAGE_SIZE = 15; // 5 rows x 3 columns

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
type ViewMode = "grid" | "list";
type YearFilter = "all" | "2026" | "2025" | "2024" | "2020s";
type RatingFilter = "any" | "7" | "8";

interface MobileCatalogViewProps {
  kind: MobileMediaKind;
}

function CatalogListRow({
  item,
  fromGenre,
}: {
  item: MobileCatalogItem;
  fromGenre?: string;
}) {
  const { isSaved, toggleSaved } = useMobileSaved();
  const [imgFailed, setImgFailed] = useState(false);
  const saved = isSaved(item.id, item.kind);
  const href = getMobileWatchHref(item.kind, item.id, { genre: fromGenre });

  return (
    <div className="flex items-center gap-3 rounded-[var(--apk-radius-md)] bg-gradient-to-b from-[#0c153a] to-[#080e26] p-2.5">
      <Link
        href={href}
        className="flex min-w-0 flex-1 items-center gap-3 active:opacity-85"
      >
        <div
          className="relative h-[86px] w-[58px] shrink-0 overflow-hidden rounded-[var(--apk-radius-sm)]"
          style={{ background: getPosterFallbackGradient(item.title, item.id) }}
        >
          {item.poster && !imgFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.poster}
              alt={item.title}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-lg font-extrabold text-white/30">
              {(item.title[0] || "A").toUpperCase()}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 text-left">
          <p className="truncate text-[14px] font-bold text-white">
            {item.title}
          </p>
          <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#8B9BC4] tabular-nums">
            {[
              item.year > 0 ? String(item.year) : null,
              item.genres[0] || null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="mt-1.5 flex items-center gap-2 text-[11.5px]">
            {item.rating > 0 ? (
              <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#F5B724] tabular-nums">
                <span aria-hidden="true">★</span>
                <span>{item.rating.toFixed(1)}</span>
              </span>
            ) : (
              <span className="text-[10.5px] font-semibold text-[#647499]">N/A</span>
            )}
            {typeof item.seeds === "number" && item.seeds > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[#8B9BC4] tabular-nums shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.7)]" />
                {item.seeds} seeds
              </span>
            )}
            <ResolutionBadge
              quality={
                item.torrentQuality !== undefined ||
                item.embeddedQuality !== undefined
                  ? undefined
                  : item.quality
              }
              torrentQuality={
                item.torrentQuality !== undefined ||
                item.embeddedQuality !== undefined
                  ? item.torrentQuality
                  : undefined
              }
              embeddedQuality={
                item.torrentQuality !== undefined ||
                item.embeddedQuality !== undefined
                  ? item.embeddedQuality
                  : undefined
              }
              size="xs"
            />
          </div>
        </div>
      </Link>

      <button
        type="button"
        onClick={() => toggleSaved(item)}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${item.title}` : `Save ${item.title}`}
        className={`flex h-9 w-9 shrink-0 items-center justify-center transition-colors cursor-pointer ${
          saved ? "apk-card-bookmark-saved" : "apk-card-bookmark"
        }`}
      >
        <BookmarkIcon filled={saved} className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function MobileCatalogView({ kind }: MobileCatalogViewProps) {
  const { t } = useMobileLang();

  const [genre, setGenre] = useState<string>("All");
  const [sort, setSort] = useState<SortKey>("popular");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [sortMenuOpen, setSortMenuOpen] = useState<boolean>(false);
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [yearFilter, setYearFilter] = useState<YearFilter>("all");
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>("any");

  const [page, setPage] = useState<number>(1);
  const [items, setItems] = useState<MobileCatalogItem[]>([]);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState<number>(0);

  const genres = kind === "anime" ? ANIME_GENRES : MOVIE_SERIES_GENRES;

  const sortOptions: { id: SortKey; label: string }[] = useMemo(
    () =>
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
            ],
    [kind, t]
  );

  const catalogBasePath =
    kind === "movie"
      ? "/mobile/movies"
      : kind === "series"
        ? "/mobile/series"
        : "/mobile/anime";

  const buildHistoryUrl = useCallback(
    (nextGenre: string, nextSort: SortKey, nextPage: number) => {
      const params = new URLSearchParams();
      if (nextGenre && nextGenre !== "All") params.set("genre", nextGenre);
      if (nextSort && nextSort !== "popular") params.set("sort", nextSort);
      if (nextPage > 1) params.set("page", String(nextPage));
      const qs = params.toString();
      return qs ? `${catalogBasePath}?${qs}` : catalogBasePath;
    },
    [catalogBasePath]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const validSorts = new Set<string>(sortOptions.map((o) => o.id));
    const syncFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const rawGenre = params.get("genre") || "All";
      const nextGenre = (genres as readonly string[]).includes(rawGenre) ? rawGenre : "All";
      const rawSort = params.get("sort") || "popular";
      const nextSort = validSorts.has(rawSort) ? (rawSort as SortKey) : "popular";
      const rawPage = Number(params.get("page") || "1");
      const nextPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

      setGenre(nextGenre);
      setSort(nextSort);
      setPage(nextPage);
      setError(null);
      setLoading(true);
    };

    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    return () => window.removeEventListener("popstate", syncFromLocation);
  }, [genres, sortOptions]);

  const activeSortLabel =
    sortOptions.find((o) => o.id === sort)?.label ?? t("popular");

  const buildUrl = useCallback(
    (targetPage: number) => {
      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("limit", String(CATALOG_PAGE_SIZE));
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

    async function fetchPage() {
      try {
        const res = await fetch(buildUrl(page));
        if (!res.ok) throw new Error(`Failed to load ${kind} catalog`);
        const headerMore = res.headers.get("X-Has-More") === "true";
        const headerTotalPages = Number(res.headers.get("X-Total-Pages") || "0");
        const data = await res.json();
        if (!active) return;

        const mapped: MobileCatalogItem[] = Array.isArray(data)
          ? kind === "movie"
            ? (data as Movie[]).map(movieToMobileItem)
            : kind === "series"
              ? (data as SeriesShow[]).map(seriesToMobileItem)
              : (data as AnimeShow[]).map(animeToMobileItem)
          : [];
        setItems(mapped.slice(0, CATALOG_PAGE_SIZE));
        setHasMore(headerMore && mapped.length > 0);
        setTotalPages(
          Number.isFinite(headerTotalPages) && headerTotalPages > 0
            ? Math.min(headerTotalPages, 500)
            : null
        );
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

    void fetchPage();
    return () => {
      active = false;
    };
  }, [buildUrl, kind, page, retryTick]);

  const handleSelectSort = (nextSort: SortKey) => {
    setSortMenuOpen(false);
    if (nextSort === sort) return;
    setSort(nextSort);
    setPage(1);
    setError(null);
    setLoading(true);
    pushUrlHistory(buildHistoryUrl(genre, nextSort, 1));
  };

  const handleSelectGenre = (nextGenre: string) => {
    if (nextGenre === genre) return;
    setGenre(nextGenre);
    setPage(1);
    setError(null);
    setLoading(true);
    pushUrlHistory(buildHistoryUrl(nextGenre, sort, 1));
  };

  const handleRetry = () => {
    setError(null);
    setLoading(true);
    setRetryTick((n) => n + 1);
  };

  const handlePageChange = (nextPage: number, scrollTop = false) => {
    if (nextPage < 1 || nextPage === page) return;
    setPage(nextPage);
    setError(null);
    setLoading(true);
    pushUrlHistory(buildHistoryUrl(genre, sort, nextPage));
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (yearFilter === "2026" && item.year !== 2026) return false;
      if (yearFilter === "2025" && item.year !== 2025) return false;
      if (yearFilter === "2024" && item.year !== 2024) return false;
      if (yearFilter === "2020s" && item.year < 2020) return false;
      if (ratingFilter === "7" && item.rating < 7) return false;
      if (ratingFilter === "8" && item.rating < 8) return false;
      return true;
    });
  }, [items, ratingFilter, yearFilter]);

  const activeFilterCount =
    (genre !== "All" ? 1 : 0) +
    (yearFilter !== "all" ? 1 : 0) +
    (ratingFilter !== "any" ? 1 : 0);

  const pageTitle =
    kind === "movie"
      ? t("movies")
      : kind === "series"
        ? t("series")
        : t("anime");

  const estimatedTotal =
    totalPages && totalPages > 1 && yearFilter === "all" && ratingFilter === "any"
      ? (totalPages * CATALOG_PAGE_SIZE).toLocaleString()
      : visibleItems.length.toLocaleString();

  const unitLabel =
    kind === "movie" ? "movies" : kind === "series" ? "series" : "anime";

  const totalCountLabel = `${estimatedTotal} ${unitLabel}`;

  const topTab = kind === "movie" ? "movies" : kind;

  return (
    <MobileShell showCategoryTabs activeTopTab={topTab} activeBottomTab="home">
      {/* Page Title + Count + Grid/List View Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-poppins)] text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-white">
            {pageTitle}
          </h1>
          <p className="mt-0.5 text-[12px] font-medium text-[#8B9BC4]">
            {loading ? t("loading") : `${estimatedTotal} titles`}
          </p>
        </div>

        <div
          role="group"
          aria-label="Layout view"
          className="inline-flex items-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] p-1"
        >
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-pressed={viewMode === "grid"}
            aria-label="Grid view"
            className={`flex h-9 w-10 items-center justify-center rounded-[var(--apk-radius-xs)] transition-colors cursor-pointer ${
              viewMode === "grid"
                ? "bg-[#3568FF] text-white"
                : "text-[var(--apk-btn-text)] active:text-white"
            }`}
          >
            <GridIcon className="h-[17px] w-[17px]" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-pressed={viewMode === "list"}
            aria-label="List view"
            className={`flex h-9 w-10 items-center justify-center rounded-[var(--apk-radius-xs)] transition-colors cursor-pointer ${
              viewMode === "list"
                ? "bg-[#3568FF] text-white"
                : "text-[var(--apk-btn-text)] active:text-white"
            }`}
          >
            <MenuIcon className="h-[17px] w-[17px]" />
          </button>
        </div>
      </div>

      {/* Controls Bar: Emerald Sort Dropdown | Filters + Count | Quick Year Chip */}
      <div className="mt-3.5 flex items-center gap-2">
        {/* Emerald Sort Dropdown Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setSortMenuOpen((v) => !v);
              setFiltersOpen(false);
            }}
            aria-expanded={sortMenuOpen}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#14B87A] px-3.5 text-[13px] font-extrabold text-[#041810] active:bg-[#10A16A] transition-colors cursor-pointer"
          >
            <span>{activeSortLabel}</span>
            <ChevronDownIcon
              className={`h-4 w-4 transition-transform ${
                sortMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {sortMenuOpen && (
            <div className="absolute left-0 top-[46px] z-30 min-w-[156px] overflow-hidden rounded-[var(--apk-radius-md)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0B1333] p-1.5 shadow-2xl">
              {sortOptions.map((opt) => {
                const active = opt.id === sort;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectSort(opt.id)}
                    className={`flex w-full items-center justify-between rounded-[var(--apk-radius-xs)] px-3 py-2 text-left text-[13px] font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#3568FF] text-white"
                        : "text-[#CBD6F2] active:bg-white/10"
                    }`}
                  >
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Filters Toggle Button with Active Count Badge */}
        <button
          type="button"
          onClick={() => {
            setFiltersOpen((v) => !v);
            setSortMenuOpen(false);
          }}
          aria-expanded={filtersOpen}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-[var(--apk-radius-sm)] px-3.5 text-[13px] font-bold transition-colors cursor-pointer ${
            filtersOpen || activeFilterCount > 0
              ? "border-[1.7px] border-transparent bg-[#3568FF] text-white"
              : "apk-neutral-btn"
          }`}
        >
          <SlidersIcon className="h-4 w-4" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1 text-[10.5px] font-extrabold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* Quick 2026 Year Chip */}
        <button
          type="button"
          onClick={() =>
            setYearFilter((prev) => (prev === "2026" ? "all" : "2026"))
          }
          aria-pressed={yearFilter === "2026"}
          className={`inline-flex min-h-[40px] items-center rounded-[var(--apk-radius-sm)] px-3.5 text-[13px] font-bold transition-colors cursor-pointer ${
            yearFilter === "2026"
              ? "border-[1.7px] border-transparent bg-[#3568FF] text-white"
              : "apk-neutral-btn"
          }`}
        >
          {yearFilter === "all" ? "2026" : yearFilter}
        </button>
      </div>

      {/* Expandable Filter Panel */}
      {filtersOpen && (
        <div className="apk-card mt-2.5 space-y-3 rounded-[var(--apk-radius-lg)] p-3.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8E9FC9]">
              Release Year
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: t("all") },
                  { id: "2026", label: "2026" },
                  { id: "2025", label: "2025" },
                  { id: "2024", label: "2024" },
                  { id: "2020s", label: "2020+" },
                ] as const
              ).map((y) => (
                <button
                  key={y.id}
                  type="button"
                  onClick={() => setYearFilter(y.id)}
                  className={`min-h-[34px] rounded-[var(--apk-radius-xs)] px-3 text-xs font-bold cursor-pointer ${
                    yearFilter === y.id
                      ? "border-[1.7px] border-transparent bg-[#3568FF] text-white"
                      : "apk-neutral-btn"
                  }`}
                >
                  {y.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8E9FC9]">
                Min Rating
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "any", label: t("all") },
                    { id: "7", label: "7.0+" },
                    { id: "8", label: "8.0+" },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRatingFilter(r.id)}
                    className={`min-h-[34px] rounded-[var(--apk-radius-xs)] px-3 text-xs font-bold cursor-pointer ${
                      ratingFilter === r.id
                        ? "border-[1.7px] border-transparent bg-[#3568FF] text-white"
                        : "apk-neutral-btn"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setYearFilter("all");
                  setRatingFilter("any");
                  handleSelectGenre("All");
                }}
                className="apk-neutral-btn self-end min-h-[34px] rounded-[var(--apk-radius-xs)] px-3 text-xs font-bold cursor-pointer"
              >
                {t("clear")}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Genre Strip (homepage rounded-[12px] radius) */}
      <div className="apk-no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        {genres.map((g) => {
          const active = genre === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => handleSelectGenre(g)}
              aria-pressed={active}
              className={`min-h-[38px] shrink-0 rounded-[var(--apk-radius-sm)] px-3.5 text-[12.5px] transition-colors cursor-pointer ${
                active
                  ? "border-[1.7px] border-transparent bg-[#3568FF] font-bold text-white"
                  : "apk-neutral-btn font-semibold"
              }`}
            >
              {g === "All" ? t("all") : g}
            </button>
          );
        })}
      </div>

      {/* Error State */}
      {error && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-[var(--apk-radius-md)] border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={handleRetry}
            className="shrink-0 rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {/* Top Pagination */}
      {!error && (
        <div className="mt-3.5">
          <MobilePagination
            page={page}
            totalPages={totalPages}
            hasMore={hasMore}
            totalCountLabel={totalCountLabel}
            loading={loading}
            onPageChange={(nextPage) => handlePageChange(nextPage, false)}
          />
        </div>
      )}

      {/* Results (5 rows x 3 columns = 15 items per page, or List View) */}
      {loading ? (
        <div className="mt-3.5 grid grid-cols-3 gap-2.5">
          {Array.from({ length: CATALOG_PAGE_SIZE }).map((_, idx) => (
            <div key={idx}>
              <div className="aspect-[2/3] w-full rounded-[var(--apk-radius-md)] bg-[#111B42] animate-pulse" />
              <div className="mt-2 h-3.5 w-4/5 rounded bg-[#162456] animate-pulse" />
              <div className="mt-1 h-2.5 w-3/5 rounded bg-[#111B42] animate-pulse" />
            </div>
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="apk-card mt-6 rounded-[var(--apk-radius-lg)] p-8 text-center">
          <p className="text-sm font-bold text-white">{t("noResults")}</p>
          <button
            type="button"
            onClick={() => {
              setYearFilter("all");
              setRatingFilter("any");
              setGenre("All");
              setSort("popular");
              setPage(1);
              setError(null);
              setLoading(true);
            }}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-5 text-sm font-bold text-white cursor-pointer"
          >
            {t("all")}
          </button>
        </div>
      ) : (
        <>
          {viewMode === "grid" ? (
            <div className="mt-3.5 grid grid-cols-3 gap-2.5">
              {visibleItems.map((item) => (
                <PosterCard
                  key={`${item.kind}-${item.id}`}
                  item={item}
                  variant="grid"
                  showRating
                  showQualityBadge
                  showGenreLine
                  fromGenre={genre !== "All" ? genre : undefined}
                />
              ))}
            </div>
          ) : (
            <div className="mt-3.5 space-y-2.5">
              {visibleItems.map((item) => (
                <CatalogListRow
                  key={`${item.kind}-${item.id}`}
                  item={item}
                  fromGenre={genre !== "All" ? genre : undefined}
                />
              ))}
            </div>
          )}

          {/* Bottom Pagination */}
          <div className="mt-5">
            <MobilePagination
              page={page}
              totalPages={totalPages}
              hasMore={hasMore}
              totalCountLabel={totalCountLabel}
              loading={loading}
              onPageChange={(nextPage) => handlePageChange(nextPage, true)}
            />
          </div>
        </>
      )}
    </MobileShell>
  );
}

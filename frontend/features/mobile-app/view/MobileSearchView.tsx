"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AnimeShow } from "@/types/anime";
import type { HomeFeedResponse, Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import { useMobileLang } from "../model/mobileI18n";
import {
  animeToMobileItem,
  movieToMobileItem,
  seriesToMobileItem,
  type MobileCatalogItem,
} from "../model/mobileTypes";
import { CloseIcon, SearchIcon } from "./MobileIcons";
import MobilePagination from "./MobilePagination";
import MobileShell from "./MobileShell";
import PosterCard from "./PosterCard";

type SearchScope = "all" | "movie" | "series" | "anime";

const SEARCH_PAGE_SIZE = 15;

const RECENT_SEARCHES_KEY = "arvlflix_mobile_recent_searches";

function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === "string").slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (!clean) return readRecentSearches();
  const prev = readRecentSearches();
  const next = [
    clean,
    ...prev.filter((s) => s.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, 8);
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export default function MobileSearchView() {
  const { t } = useMobileLang();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const [results, setResults] = useState<MobileCatalogItem[]>([]);
  const [trending, setTrending] = useState<MobileCatalogItem[]>([]);
  const [recent, setRecent] = useState<string[]>(() => readRecentSearches());
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    fetch("/api/movies")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: HomeFeedResponse | Movie[] | null) => {
        if (!active || !data) return;
        const list = Array.isArray(data)
          ? data
          : [...(data.topTen ?? []), ...(data.trending ?? [])];
        const seen = new Set<number>();
        const out: MobileCatalogItem[] = [];
        for (const m of list) {
          if (!m || seen.has(m.id)) continue;
          seen.add(m.id);
          out.push(movieToMobileItem(m));
          if (out.length >= 9) break;
        }
        setTrending(out);
      })
      .catch(() => {
        // Ignore
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setHasSearched(true);
      try {
        const tasks: Promise<MobileCatalogItem[]>[] = [];

        if (scope === "all" || scope === "movie") {
          tasks.push(
            fetch(`/api/search?q=${encodeURIComponent(trimmed)}`)
              .then((r) => (r.ok ? r.json() : []))
              .then((data: unknown) =>
                Array.isArray(data)
                  ? (data as Movie[]).slice(0, 15).map(movieToMobileItem)
                  : []
              )
              .catch(() => [])
          );
        }

        if (scope === "all" || scope === "series") {
          tasks.push(
            fetch(`/api/series?q=${encodeURIComponent(trimmed)}&limit=15`)
              .then((r) => (r.ok ? r.json() : []))
              .then((data: unknown) =>
                Array.isArray(data)
                  ? (data as SeriesShow[]).slice(0, 15).map(seriesToMobileItem)
                  : []
              )
              .catch(() => [])
          );
        }

        if (scope === "all" || scope === "anime") {
          tasks.push(
            fetch(`/api/anime?q=${encodeURIComponent(trimmed)}&limit=15`)
              .then((r) => (r.ok ? r.json() : []))
              .then((data: unknown) =>
                Array.isArray(data)
                  ? (data as AnimeShow[]).slice(0, 15).map(animeToMobileItem)
                  : []
              )
              .catch(() => [])
          );
        }

        const groups = await Promise.all(tasks);
        if (!active) return;

        // Interleave results cleanly when scope is "all"
        const combined: MobileCatalogItem[] = [];
        const maxLen = groups.reduce((m, g) => Math.max(m, g.length), 0);
        for (let i = 0; i < maxLen; i++) {
          for (const group of groups) {
            if (group[i]) combined.push(group[i]);
          }
        }
        setResults(combined);
        setPage(1);
        if (combined.length > 0) {
          setRecent(saveRecentSearch(trimmed));
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, scope]);

  const clearRecent = () => {
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore
    }
    setRecent([]);
  };

  const scopes: { id: SearchScope; label: string }[] = [
    { id: "all", label: t("all") },
    { id: "movie", label: t("movies") },
    { id: "series", label: t("series") },
    { id: "anime", label: t("anime") },
  ];

  const totalPages = Math.max(1, Math.ceil(results.length / SEARCH_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedResults = useMemo(() => {
    const start = (safePage - 1) * SEARCH_PAGE_SIZE;
    return results.slice(start, start + SEARCH_PAGE_SIZE);
  }, [results, safePage]);

  const handlePageChange = (nextPage: number, scrollTop = false) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <MobileShell activeBottomTab="none">
      {/* Search Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) {
            setRecent(saveRecentSearch(query.trim()));
          }
          inputRef.current?.blur();
        }}
        className="relative"
      >
        <label htmlFor="apk-search-input" className="sr-only">
          {t("search")}
        </label>
        <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#7F93C7]" />
        <input
          ref={inputRef}
          id="apk-search-input"
          type="search"
          value={query}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            if (!next.trim()) {
              setResults([]);
              setHasSearched(false);
              setLoading(false);
            }
          }}
          placeholder={t("searchPlaceholder")}
          autoComplete="off"
          enterKeyHint="search"
          className="h-12 w-full rounded-[14px] border border-[#2C3E78] bg-[#0D1638] pl-11 pr-11 text-[15px] font-medium text-white placeholder:text-[#7B8DB8] focus:border-[#4B82FF] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults([]);
              setHasSearched(false);
              setLoading(false);
              inputRef.current?.focus();
            }}
            aria-label={t("clear")}
            className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-[#9EB0DC] active:bg-white/10 cursor-pointer"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        )}
      </form>

      {/* Scope Filter Chips */}
      <div className="apk-no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        {scopes.map((s) => {
          const active = scope === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setScope(s.id)}
              aria-pressed={active}
              className={`min-h-[38px] shrink-0 rounded-full border px-4 text-[13px] font-bold transition-colors cursor-pointer ${
                active
                  ? "border-white bg-[#2E6BFF] text-white"
                  : "border-[#27386E] bg-[#0D1638] text-[#A6B6DF] active:text-white"
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Results or Initial Discovery */}
      {query.trim() ? (
        <section className="mt-4">
          {loading ? (
            <div className="grid grid-cols-3 gap-3">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx}>
                  <div className="aspect-[2/3] w-full rounded-[14px] bg-[#111B42] animate-pulse" />
                  <div className="mt-2 h-3.5 w-4/5 rounded bg-[#162456] animate-pulse" />
                </div>
              ))}
            </div>
          ) : results.length > 0 ? (
            <>
              {results.length > SEARCH_PAGE_SIZE && (
                <div className="mb-3.5">
                  <MobilePagination
                    page={safePage}
                    totalPages={totalPages}
                    hasMore={safePage < totalPages}
                    totalCountLabel={`${results.length.toLocaleString()} results`}
                    onPageChange={(nextPage) => handlePageChange(nextPage, false)}
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                {pagedResults.map((item) => (
                  <PosterCard
                    key={`${item.kind}-${item.id}`}
                    item={item}
                    variant="grid"
                    showRating
                    showKindBadge={scope === "all"}
                  />
                ))}
              </div>

              {results.length > SEARCH_PAGE_SIZE && (
                <div className="mt-5">
                  <MobilePagination
                    page={safePage}
                    totalPages={totalPages}
                    hasMore={safePage < totalPages}
                    totalCountLabel={`${results.length.toLocaleString()} results`}
                    onPageChange={(nextPage) => handlePageChange(nextPage, true)}
                  />
                </div>
              )}
            </>
          ) : hasSearched ? (
            <div className="apk-card mt-4 rounded-[20px] p-8 text-center">
              <p className="text-sm font-bold text-white">{t("noResults")}</p>
              <p className="mt-1 text-xs text-[#8D9EC8]">
                &ldquo;{query.trim()}&rdquo;
              </p>
            </div>
          ) : null}
        </section>
      ) : (
        <>
          {/* Recent Searches */}
          {recent.length > 0 && (
            <section className="mt-5">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-[14px] font-bold text-[#B8C7EC]">
                  {t("recentSearches")}
                </h2>
                <button
                  type="button"
                  onClick={clearRecent}
                  className="text-xs font-semibold text-[#4B82FF] active:opacity-75 cursor-pointer"
                >
                  {t("clear")}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="min-h-[36px] rounded-xl border border-[#243468] bg-[#0D1638] px-3 text-[12.5px] font-semibold text-[#D6E2FF] active:bg-[#19285E] cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Trending Now */}
          {trending.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-3 font-[family-name:var(--font-poppins)] text-[19px] font-extrabold tracking-[-0.02em] text-white">
                {t("trendingNow")}
              </h2>
              <div className="grid grid-cols-3 gap-3">
                {trending.map((item) => (
                  <PosterCard
                    key={`${item.kind}-${item.id}`}
                    item={item}
                    variant="grid"
                    showRating
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </MobileShell>
  );
}

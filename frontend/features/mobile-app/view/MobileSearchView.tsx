"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { replaceUrlHistory } from "@/lib/historyNavigation";
import type { AnimeShow } from "@/types/anime";
import type { HomeFeedResponse, Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import { SEARCH_SUGGESTIONS_CONFIG } from "@/lib/searchSuggestionsConfig";
import { useMobileLang } from "../model/mobileI18n";
import {
  animeToMobileItem,
  getMobileWatchHref,
  movieToMobileItem,
  seriesToMobileItem,
  type MobileCatalogItem,
} from "../model/mobileTypes";
import { CloseIcon, SearchIcon } from "./MobileIcons";
import MobileShell from "./MobileShell";
import PosterCard from "./PosterCard";

type SearchScope = "all" | "movie" | "series" | "anime";

const RECENT_SEARCHES_KEY = "arvlflix_mobile_recent_searches";
const PER_ROW_LIMIT = 12;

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

function dedupeMobileItems(items: MobileCatalogItem[]): MobileCatalogItem[] {
  const seenId = new Set<string>();
  const seenTitleYear = new Set<string>();
  const out: MobileCatalogItem[] = [];
  for (const item of items) {
    if (!item) continue;
    const idKey = `${item.kind}:${item.id}`;
    const normTitle = item.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    const tyKey = normTitle ? `${item.kind}:${normTitle}:${item.year || 0}` : "";
    if (seenId.has(idKey)) continue;
    if (tyKey && seenTitleYear.has(tyKey)) continue;
    seenId.add(idKey);
    if (tyKey) seenTitleYear.add(tyKey);
    out.push(item);
  }
  return out;
}

export default function MobileSearchView() {
  const { t } = useMobileLang();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestSeqRef = useRef(0);

  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("q") || "";
      const s = params.get("scope");
      setQuery(q);
      if (s === "all" || s === "movie" || s === "series" || s === "anime") {
        setScope(s);
      }
    };
    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    return () => window.removeEventListener("popstate", syncFromLocation);
  }, []);
  const [movieResults, setMovieResults] = useState<MobileCatalogItem[]>([]);
  const [seriesResults, setSeriesResults] = useState<MobileCatalogItem[]>([]);
  const [animeResults, setAnimeResults] = useState<MobileCatalogItem[]>([]);
  const [trending, setTrending] = useState<MobileCatalogItem[]>([]);
  const [recent, setRecent] = useState<string[]>(() => readRecentSearches());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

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

  // Reuse the main website's exact search endpoints:
  // Movies -> /api/search?q=...
  // Series -> /api/series?q=...
  // Anime  -> /api/anime?q=...
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < SEARCH_SUGGESTIONS_CONFIG.minQueryLength) {
      setMovieResults([]);
      setSeriesResults([]);
      setAnimeResults([]);
      setHasSearched(false);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const requestSeq = ++requestSeqRef.current;

    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams();
      params.set("q", trimmed);
      if (scope !== "all") params.set("scope", scope);
      replaceUrlHistory(`/mobile/search?${params.toString()}`);

      setLoading(true);
      setError(null);
      setHasSearched(true);

      const qEnc = encodeURIComponent(trimmed);

      const fetchMovies = async (): Promise<{ ok: boolean; items: MobileCatalogItem[] }> => {
        if (scope !== "all" && scope !== "movie") return { ok: true, items: [] };
        try {
          const res = await fetch(`/api/search?q=${qEnc}`, {
            signal: controller.signal,
          });
          if (res.status === 404) return { ok: true, items: [] };
          if (!res.ok) return { ok: false, items: [] };
          const data: unknown = await res.json();
          const items = Array.isArray(data)
            ? dedupeMobileItems((data as Movie[]).map(movieToMobileItem)).slice(0, PER_ROW_LIMIT)
            : [];
          return { ok: true, items };
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") throw err;
          return { ok: false, items: [] };
        }
      };

      const fetchSeries = async (): Promise<{ ok: boolean; items: MobileCatalogItem[] }> => {
        if (scope !== "all" && scope !== "series") return { ok: true, items: [] };
        try {
          const res = await fetch(`/api/series?q=${qEnc}&limit=${PER_ROW_LIMIT}`, {
            signal: controller.signal,
          });
          if (!res.ok) return { ok: false, items: [] };
          const data: unknown = await res.json();
          const items = Array.isArray(data)
            ? dedupeMobileItems((data as SeriesShow[]).map(seriesToMobileItem)).slice(0, PER_ROW_LIMIT)
            : [];
          return { ok: true, items };
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") throw err;
          return { ok: false, items: [] };
        }
      };

      const fetchAnime = async (): Promise<{ ok: boolean; items: MobileCatalogItem[] }> => {
        if (scope !== "all" && scope !== "anime") return { ok: true, items: [] };
        try {
          const res = await fetch(`/api/anime?q=${qEnc}&limit=${PER_ROW_LIMIT}`, {
            signal: controller.signal,
          });
          if (!res.ok) return { ok: false, items: [] };
          const data: unknown = await res.json();
          const items = Array.isArray(data)
            ? dedupeMobileItems((data as AnimeShow[]).map(animeToMobileItem)).slice(0, PER_ROW_LIMIT)
            : [];
          return { ok: true, items };
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") throw err;
          return { ok: false, items: [] };
        }
      };

      try {
        const [mRes, sRes, aRes] = await Promise.all([
          fetchMovies(),
          fetchSeries(),
          fetchAnime(),
        ]);

        if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
          return;
        }

        const requestedOk =
          (scope === "movie" && mRes.ok) ||
          (scope === "series" && sRes.ok) ||
          (scope === "anime" && aRes.ok) ||
          (scope === "all" && (mRes.ok || sRes.ok || aRes.ok));

        if (!requestedOk) {
          setMovieResults([]);
          setSeriesResults([]);
          setAnimeResults([]);
          setError("Could not load search results. Please try again.");
          return;
        }

        setMovieResults(mRes.items);
        setSeriesResults(sRes.items);
        setAnimeResults(aRes.items);

        if (mRes.items.length + sRes.items.length + aRes.items.length > 0) {
          setRecent(saveRecentSearch(trimmed));
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (!controller.signal.aborted && requestSeq === requestSeqRef.current) {
          setMovieResults([]);
          setSeriesResults([]);
          setAnimeResults([]);
          setError("Could not load search results. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted && requestSeq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    }, SEARCH_SUGGESTIONS_CONFIG.debounceMs);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, scope, retryCount]);

  const clearRecent = () => {
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore
    }
    setRecent([]);
  };

  const scopes: { id: SearchScope; label: string }[] = useMemo(
    () => [
      { id: "all", label: t("all") },
      { id: "movie", label: t("movies") },
      { id: "series", label: t("series") },
      { id: "anime", label: t("anime") },
    ],
    [t]
  );

  const sections = useMemo(() => {
    const out: { key: string; label: string; items: MobileCatalogItem[] }[] = [];
    if ((scope === "all" || scope === "movie") && movieResults.length > 0) {
      out.push({ key: "movies", label: t("movies"), items: movieResults });
    }
    if ((scope === "all" || scope === "series") && seriesResults.length > 0) {
      out.push({ key: "series", label: t("series"), items: seriesResults });
    }
    if ((scope === "all" || scope === "anime") && animeResults.length > 0) {
      out.push({ key: "anime", label: t("anime"), items: animeResults });
    }
    return out;
  }, [scope, movieResults, seriesResults, animeResults, t]);

  const totalCount = movieResults.length + seriesResults.length + animeResults.length;
  const trimmedQuery = query.trim();
  const isQueryReady =
    trimmedQuery.length >= SEARCH_SUGGESTIONS_CONFIG.minQueryLength;

  return (
    <MobileShell activeBottomTab="none">
      <h1 className="mb-3.5 font-[family-name:var(--font-poppins)] text-[28px] font-extrabold tracking-[-0.02em] leading-none text-white">
        {t("search")}
      </h1>

      {/* Search Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (trimmedQuery.length >= SEARCH_SUGGESTIONS_CONFIG.minQueryLength) {
            setRecent(saveRecentSearch(trimmedQuery));
            const firstItem = sections[0]?.items[0];
            if (firstItem && sections.length === 1 && sections[0].items.length === 1) {
              router.push(getMobileWatchHref(firstItem.kind, firstItem.id));
              return;
            }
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
            if (next.trim().length < SEARCH_SUGGESTIONS_CONFIG.minQueryLength) {
              setMovieResults([]);
              setSeriesResults([]);
              setAnimeResults([]);
              setHasSearched(false);
              setLoading(false);
              setError(null);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              if (query) {
                setQuery("");
                setMovieResults([]);
                setSeriesResults([]);
                setAnimeResults([]);
                setHasSearched(false);
                setError(null);
              } else {
                inputRef.current?.blur();
              }
            }
          }}
          placeholder={t("searchPlaceholder")}
          autoComplete="off"
          enterKeyHint="search"
          className="h-12 w-full rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#0D1638] pl-11 pr-11 text-[15px] font-medium text-white placeholder:text-[#7B8DB8] focus:border-[#4B82FF] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setMovieResults([]);
              setSeriesResults([]);
              setAnimeResults([]);
              setHasSearched(false);
              setLoading(false);
              setError(null);
              inputRef.current?.focus();
            }}
            aria-label={t("clear")}
            className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[var(--apk-radius-xs)] text-[#9EB0DC] active:bg-white/10 cursor-pointer"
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
              className={`min-h-[38px] shrink-0 rounded-[var(--apk-radius-sm)] border-[1.7px] px-4 text-[13px] font-bold transition-colors cursor-pointer ${
                active
                  ? "border-transparent bg-[#3568FF] text-white"
                  : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)] active:text-white"
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Results or Initial Discovery */}
      {trimmedQuery ? (
        <section className="mt-4">
          {!isQueryReady ? (
            <div className="apk-card mt-2 rounded-[var(--apk-radius-lg)] px-4 py-5 text-center">
              <p className="text-xs font-medium text-[#9EB0DC]">
                Type at least {SEARCH_SUGGESTIONS_CONFIG.minQueryLength} characters to search
              </p>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-3 gap-3" aria-busy="true">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx}>
                  <div className="aspect-[2/3] w-full rounded-[var(--apk-radius-md)] bg-[#111B42] animate-pulse" />
                  <div className="mt-2 h-3.5 w-4/5 rounded bg-[#162456] animate-pulse" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="apk-card mt-4 rounded-[var(--apk-radius-lg)] p-6 text-center">
              <p className="text-sm font-bold text-rose-300">{error}</p>
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="mt-3 rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-4 py-2 text-xs font-bold text-white active:opacity-80 cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : totalCount > 0 ? (
            <div className="space-y-6">
              {sections.map((sec) => (
                <div key={sec.key}>
                  <h2 className="mb-2.5 text-[15px] font-extrabold text-white">
                    {sec.label}{" "}
                    <span className="text-xs font-semibold text-[#8D9EC8]">
                      ({sec.items.length})
                    </span>
                  </h2>
                  {scope === "all" ? (
                    <div className="apk-no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                      {sec.items.map((item) => (
                        <PosterCard
                          key={`${item.kind}-${item.id}`}
                          item={item}
                          variant="carousel"
                          showRating
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-3">
                      {sec.items.map((item) => (
                        <PosterCard
                          key={`${item.kind}-${item.id}`}
                          item={item}
                          variant="grid"
                          showRating
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : hasSearched ? (
            <div className="apk-card mt-4 rounded-[var(--apk-radius-lg)] p-8 text-center">
              <p className="text-sm font-bold text-white">{t("noResults")}</p>
              <p className="mt-1 text-xs text-[#8D9EC8]">
                &ldquo;{trimmedQuery}&rdquo;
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
                    className="apk-neutral-btn min-h-[36px] rounded-[var(--apk-radius-sm)] px-3 text-[12.5px] font-semibold cursor-pointer"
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

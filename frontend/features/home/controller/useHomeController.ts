"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
  startTransition,
} from "react";
import { useRouter } from "next/navigation";
import type { NavTab } from "@/components/Navbar";
import type { AnimeFilter } from "@/features/anime/model/types";
import { useMyList } from "@/lib/myList";
import { useContinueWatching } from "@/lib/continueWatching";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeShow } from "@/types/anime";
import {
  fetchAnimeCatalog,
  fetchHomeFeed,
  fetchMoviesByGenres,
  fetchSeriesCatalog,
  fetchTopSeries,
  searchHomeMovies,
} from "@/features/home/model/homeService";

const HOME_CACHE_TTL_MS = 3 * 60 * 1000;

interface HomeFeedCache {
  topTen: Movie[];
  trending: Movie[];
  newReleases: Movie[];
  fetchedAt: number;
}

interface HomeSeriesCache {
  shows: SeriesShow[];
  fetchedAt: number;
}

let cachedHomeFeed: HomeFeedCache | null = null;
let cachedHomeSeries: HomeSeriesCache | null = null;

export function useHomeController() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const [activeGenres, setActiveGenres] = useState<string[]>([]);

  const [topTen, setTopTen] = useState<Movie[]>(
    () => cachedHomeFeed?.topTen ?? []
  );
  const [topTenSeries, setTopTenSeries] = useState<SeriesShow[]>(
    () => cachedHomeSeries?.shows ?? []
  );
  const [topTenSeriesLoading, setTopTenSeriesLoading] = useState(
    () => !cachedHomeSeries
  );
  const [topTenAnime, setTopTenAnime] = useState<AnimeShow[]>([]);
  const [topTenAnimeLoading, setTopTenAnimeLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAnimeCatalog("", "popular")
      .then((shows) => {
        if (active) setTopTenAnime(shows.slice(0, 10));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setTopTenAnimeLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const [trending, setTrending] = useState<Movie[]>(
    () => cachedHomeFeed?.trending ?? []
  );
  const [newReleases, setNewReleases] = useState<Movie[]>(
    () => cachedHomeFeed?.newReleases ?? []
  );
  const [homeLoading, setHomeLoading] = useState(() => !cachedHomeFeed);
  const [homeError, setHomeError] = useState<string | null>(null);

  const [browseMovies, setBrowseMovies] = useState<Movie[]>([]);
  const [searchSeriesResults, setSearchSeriesResults] = useState<SeriesShow[]>([]);
  const [searchAnimeResults, setSearchAnimeResults] = useState<AnimeShow[]>([]);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [browseError, setBrowseError] = useState<string | null>(null);
  const searchSeqRef = useRef(0);

  const [seriesList, setSeriesList] = useState<SeriesShow[]>([]);
  const [seriesLoading, setSeriesLoading] = useState(false);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [seriesSearchQuery, setSeriesSearchQuery] = useState("");

  const [animeList, setAnimeList] = useState<AnimeShow[]>([]);
  const [animeLoading, setAnimeLoading] = useState(false);
  const [animeError, setAnimeError] = useState<string | null>(null);
  const [animeSearchQuery, setAnimeSearchQuery] = useState("");
  const [animeFilter, setAnimeFilter] = useState<AnimeFilter>("all");

  const { myList, isInMyList, toggleMyList } = useMyList();
  const { items: continueWatchingItems, remove: removeContinueWatchingItem } =
    useContinueWatching();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const now = Date.now();
    const feedFresh =
      cachedHomeFeed !== null &&
      now - cachedHomeFeed.fetchedAt < HOME_CACHE_TTL_MS;
    const seriesFresh =
      cachedHomeSeries !== null &&
      now - cachedHomeSeries.fetchedAt < HOME_CACHE_TTL_MS;

    const loadHomeFeed = async () => {
      if (!cachedHomeFeed) {
        setHomeLoading(true);
      }
      setHomeError(null);
      try {
        const { response, data } = await fetchHomeFeed();
        if (!active) return;
        if (!response.ok) {
          if (!cachedHomeFeed) {
            setHomeError(data.error || "Could not load featured movies.");
          }
          return;
        }
        const nextTopTen = Array.isArray(data.topTen) ? data.topTen : [];
        const nextTrending = Array.isArray(data.trending) ? data.trending : [];
        const nextNewReleases = Array.isArray(data.newReleases)
          ? data.newReleases
          : [];
        cachedHomeFeed = {
          topTen: nextTopTen,
          trending: nextTrending,
          newReleases: nextNewReleases,
          fetchedAt: Date.now(),
        };
        setTopTen(nextTopTen);
        setTrending(nextTrending);
        setNewReleases(nextNewReleases);
      } catch {
        if (active && !cachedHomeFeed) {
          setHomeError("Network error while loading featured movies.");
        }
      } finally {
        if (active) setHomeLoading(false);
      }
    };

    const loadHomeSeries = async () => {
      if (!cachedHomeSeries) {
        setTopTenSeriesLoading(true);
      }
      try {
        const shows = await fetchTopSeries();
        if (active) {
          cachedHomeSeries = { shows, fetchedAt: Date.now() };
          setTopTenSeries(shows);
        }
      } catch {
        // Keep the movie discovery feed available when the optional series feed fails.
      } finally {
        if (active) setTopTenSeriesLoading(false);
      }
    };

    if (!feedFresh) {
      void loadHomeFeed();
    }
    if (!seriesFresh) {
      void loadHomeSeries();
    }
    return () => {
      active = false;
    };
  }, []);

  const resetToHome = useCallback(() => {
    searchSeqRef.current += 1;
    startTransition(() => {
      setActiveTab("home");
      setSubmittedQuery(null);
      setActiveGenres([]);
      setBrowseError(null);
      setBrowseMovies([]);
      setSearchSeriesResults([]);
      setSearchAnimeResults([]);
      setBrowseLoading(false);
    });
  }, []);

  const loadGenresMovies = useCallback(async (genres: string[]) => {
    searchSeqRef.current += 1;
    if (genres.length === 0) {
      setActiveGenres([]);
      setBrowseError(null);
      setBrowseMovies([]);
      setSearchSeriesResults([]);
      setSearchAnimeResults([]);
      return;
    }

    const seq = searchSeqRef.current;
    setActiveTab("home");
    setSubmittedQuery(null);
    setActiveGenres(genres);
    setBrowseLoading(true);
    setBrowseError(null);
    setBrowseMovies([]);
    setSearchSeriesResults([]);
    setSearchAnimeResults([]);
    try {
      const result = await fetchMoviesByGenres(genres);
      if (seq !== searchSeqRef.current) return;
      setBrowseMovies(result);
    } catch {
      if (seq !== searchSeqRef.current) return;
      setBrowseError(`Network error while loading ${genres.join(" + ")} movies.`);
    } finally {
      if (seq === searchSeqRef.current) setBrowseLoading(false);
    }
  }, []);

  const loadSeriesCatalog = useCallback(async (searchTerm = "") => {
    setSeriesSearchQuery(searchTerm);
    setSeriesLoading(true);
    setSeriesError(null);
    try {
      setSeriesList(await fetchSeriesCatalog(searchTerm));
    } catch (error) {
      setSeriesError(
        error instanceof Error ? error.message : "Network error while loading TV series."
      );
    } finally {
      setSeriesLoading(false);
    }
  }, []);

  const loadAnimeCatalog = useCallback(
    async (searchTerm = "", filter: AnimeFilter = "all") => {
      setAnimeSearchQuery(searchTerm);
      setAnimeFilter(filter);
      setAnimeLoading(true);
      setAnimeError(null);
      try {
        setAnimeList(await fetchAnimeCatalog(searchTerm, filter));
      } catch (error) {
        setAnimeError(
          error instanceof Error ? error.message : "Network error while loading anime."
        );
      } finally {
        setAnimeLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") as NavTab | null;
    const genreParam = params.get("genre");
    const focusSearch = params.get("focusSearch");

    const timer = window.setTimeout(() => {
      if (genreParam) {
        void loadGenresMovies([genreParam]);
      } else if (tabParam === "movies") {
        router.replace("/movies");
      } else if (tabParam === "series") {
        router.replace("/series");
      } else if (tabParam === "anime") {
        router.replace("/anime");
      } else if (tabParam === "sports") {
        router.replace("/sports");
      }
      if (focusSearch === "1") searchInputRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadGenresMovies, router]);

  const handleSelectTab = useCallback(
    (tab: NavTab) => {
      if (tab === "movies" || tab === "series" || tab === "anime" || tab === "sports") {
        router.push(`/${tab}`);
        return;
      }
      startTransition(() => {
        setActiveTab(tab);
        setSubmittedQuery(null);
        setActiveGenres([]);
        setBrowseError(null);
      });
    },
    [router]
  );

  const handleSearch = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      const trimmed = query.trim();
      if (!trimmed) {
        resetToHome();
        return;
      }

      const seq = ++searchSeqRef.current;
      setActiveTab("home");
      setActiveGenres([]);
      setSubmittedQuery(trimmed);
      setBrowseLoading(true);
      setBrowseError(null);
      setBrowseMovies([]);
      setSearchSeriesResults([]);
      setSearchAnimeResults([]);
      try {
        const [moviesRes, seriesRes, animeRes] = await Promise.allSettled([
          searchHomeMovies(trimmed),
          fetchSeriesCatalog(trimmed),
          fetchAnimeCatalog(trimmed, "all"),
        ]);
        if (seq !== searchSeqRef.current) return;

        const nextMovies =
          moviesRes.status === "fulfilled" ? moviesRes.value : [];
        const nextSeries =
          seriesRes.status === "fulfilled" ? seriesRes.value : [];
        const nextAnime =
          animeRes.status === "fulfilled" ? animeRes.value : [];

        setBrowseMovies(nextMovies);
        setSearchSeriesResults(nextSeries);
        setSearchAnimeResults(nextAnime);

        const allFailed =
          moviesRes.status === "rejected" &&
          seriesRes.status === "rejected" &&
          animeRes.status === "rejected";
        if (allFailed) {
          const reason = moviesRes.reason;
          setBrowseError(
            reason instanceof Error
              ? reason.message
              : "Network error while searching. Please try again."
          );
        }
      } catch (error) {
        if (seq !== searchSeqRef.current) return;
        setBrowseError(
          error instanceof Error
            ? error.message
            : "Network error while searching. Please try again."
        );
      } finally {
        if (seq === searchSeqRef.current) setBrowseLoading(false);
      }
    },
    [query, resetToHome]
  );

  const handleSearchIconClick = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => searchInputRef.current?.focus(), 150);
  }, []);

  const handleOpenMovie = useCallback(
    (movie: Movie) => {
      try {
        const key = `arvlflix_movie_${movie.id}`;
        const existingRaw = window.sessionStorage.getItem(key);
        let shouldWrite = true;
        if (existingRaw && !(movie.torrents && movie.torrents.length > 0)) {
          const existing = JSON.parse(existingRaw) as Movie;
          if (existing?.torrents && existing.torrents.length > 0) {
            shouldWrite = false;
          }
        }
        if (shouldWrite) window.sessionStorage.setItem(key, JSON.stringify(movie));
      } catch {
        // Session storage is an optional cache; navigation should still work.
      }
      router.push(`/movie/${movie.id}`);
    },
    [router]
  );

  const handleOpenSeries = useCallback(
    (show: SeriesShow) => {
      try {
        window.sessionStorage.setItem(`arvlflix_series_${show.id}`, JSON.stringify(show));
      } catch {
        // Session storage is an optional cache; navigation should still work.
      }
      router.push(`/series/${show.id}`);
    },
    [router]
  );

  const handleOpenAnime = useCallback(
    (show: AnimeShow) => {
      try {
        window.sessionStorage.setItem(`arvlflix_anime_${show.id}`, JSON.stringify(show));
      } catch {
        // Session storage is an optional cache; navigation should still work.
      }
      router.push(`/anime/${show.id}`);
    },
    [router]
  );

  const showingSearchOrGenre = Boolean(submittedQuery || activeGenres.length > 0);

  return {
    activeTab,
    query,
    submittedQuery,
    activeGenres,
    topTen,
    topTenSeries,
    topTenSeriesLoading,
    topTenAnime,
    topTenAnimeLoading,
    trending,
    newReleases,
    homeLoading,
    homeError,
    browseMovies,
    searchSeriesResults,
    searchAnimeResults,
    browseLoading,
    browseError,
    seriesList,
    seriesLoading,
    seriesError,
    seriesSearchQuery,
    animeList,
    animeLoading,
    animeError,
    animeSearchQuery,
    animeFilter,
    myList,
    isInMyList,
    toggleMyList,
    continueWatchingItems,
    removeContinueWatchingItem,
    searchInputRef,
    showingSearchOrGenre,
    setQuery,
    resetToHome,
    loadSeriesCatalog,
    loadAnimeCatalog,
    handleSelectTab,
    handleSearch,
    handleSearchIconClick,
    handleOpenMovie,
    handleOpenSeries,
    handleOpenAnime,
  };
}

export type HomeController = ReturnType<typeof useHomeController>;

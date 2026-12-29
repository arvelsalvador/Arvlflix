"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { NavTab } from "@/components/Navbar";
import { appendGenreParam } from "@/lib/genreFilterContext";
import { pushUrlHistory } from "@/lib/historyNavigation";
import { useMyList } from "@/lib/myList";
import type { SearchSuggestion } from "@/lib/searchSuggestions";
import type { Movie } from "@/types/movie";
import {
  DEFAULT_MOVIE_GENRE,
  MOVIE_DETAIL_ROUTE_PREFIX,
  MOVIE_SORT,
  NAV_TAB_ROUTES,
} from "@/features/movies/model/constants";
import {
  buildMoviesRouteUrl,
  getEmptyMoviesMessage,
  parseMoviesUrlParams,
  sortAndFilterMovies,
} from "@/features/movies/model/movieHelpers";
import {
  fetchMoviesCatalog,
  prefetchMovieDetail,
} from "@/features/movies/model/movieService";
import { cacheMoviePreservingTorrents } from "@/features/movies/model/movieStorage";
import type { MovieGenre, MovieSort } from "@/features/movies/model/types";

export function useMoviesController() {
  const router = useRouter();
  const { myList, isInMyList, toggleMyList } = useMyList();

  const [activeGenre, setActiveGenre] = useState<MovieGenre>(DEFAULT_MOVIE_GENRE);
  const [activeSort, setActiveSort] = useState<MovieSort>(MOVIE_SORT.ALL);
  const [searchInput, setSearchInput] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalPages, setTotalPages] = useState<number | undefined>(undefined);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadMovies = useCallback(
    async (
      genre: string,
      query: string,
      page = 1,
      sort: MovieSort = MOVIE_SORT.ALL
    ) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError(null);
      const result = await fetchMoviesCatalog({ genre, query, page, sort });
      if (seq !== requestSeqRef.current) return;
      setMovies(result.movies);
      setHasMore(result.hasMore);
      setTotalPages(result.totalPages);
      setError(result.error);
      setLoading(false);
    },
    []
  );

  const syncUrl = useCallback((genre: string, page: number) => {
    const nextUrl = buildMoviesRouteUrl(genre, page);
    pushUrlHistory(nextUrl);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadFromLocation = async () => {
      const seq = ++requestSeqRef.current;
      const search =
        typeof window !== "undefined" ? window.location.search : "";
      const { genre, sort, page } = parseMoviesUrlParams(search);
      await Promise.resolve();
      if (cancelled || seq !== requestSeqRef.current) return;
      setActiveGenre(genre);
      setActiveSort(sort);
      setCurrentPage(page);
      setSubmittedQuery("");
      setSearchInput("");
      setLoading(true);
      setError(null);

      const result = await fetchMoviesCatalog({
        genre,
        query: "",
        page,
        sort,
      });
      if (cancelled || seq !== requestSeqRef.current) return;
      setMovies(result.movies);
      setHasMore(result.hasMore);
      setTotalPages(result.totalPages);
      setError(result.error);
      setLoading(false);
    };

    void loadFromLocation();
    const onPopState = () => {
      void loadFromLocation();
    };
    window.addEventListener("popstate", onPopState);

    return () => {
      cancelled = true;
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const handleSelectGenre = useCallback(
    (genre: MovieGenre) => {
      setActiveGenre(genre);
      setSubmittedQuery("");
      setActiveSort(MOVIE_SORT.ALL);
      setSearchInput("");
      setCurrentPage(1);
      syncUrl(genre, 1);
      void loadMovies(genre, "", 1, MOVIE_SORT.ALL);
    },
    [loadMovies, syncUrl]
  );

  const handleSortChange = useCallback(
    (sort: MovieSort) => {
      setActiveSort(sort);
      setCurrentPage(1);
      if (sort !== MOVIE_SORT.FAVORITES && !submittedQuery) {
        void loadMovies(activeGenre, "", 1, sort);
      }
    },
    [activeGenre, loadMovies, submittedQuery]
  );

  const submitSearch = useCallback(() => {
    const trimmed = searchInput.trim();
    setSubmittedQuery(trimmed);
    setActiveSort(MOVIE_SORT.ALL);
    setCurrentPage(1);
    if (!trimmed) {
      syncUrl(activeGenre, 1);
      void loadMovies(activeGenre, "", 1);
      return;
    }
    syncUrl(DEFAULT_MOVIE_GENRE, 1);
    void loadMovies(DEFAULT_MOVIE_GENRE, trimmed, 1);
  }, [activeGenre, loadMovies, searchInput, syncUrl]);

  const handleSearchSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      submitSearch();
    },
    [submitSearch]
  );

  const handleClearSearch = useCallback(() => {
    setSearchInput("");
    setSubmittedQuery("");
    setCurrentPage(1);
    syncUrl(activeGenre, 1);
    void loadMovies(activeGenre, "", 1);
  }, [activeGenre, loadMovies, syncUrl]);

  const handlePageChange = useCallback(
    (page: number) => {
      setCurrentPage(page);
      if (!submittedQuery) {
        syncUrl(activeGenre, page);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
      void loadMovies(
        submittedQuery ? DEFAULT_MOVIE_GENRE : activeGenre,
        submittedQuery,
        page,
        activeSort
      );
    },
    [activeGenre, activeSort, loadMovies, submittedQuery, syncUrl]
  );

  const handleSelectTab = useCallback(
    (tab: NavTab) => {
      router.push(NAV_TAB_ROUTES[tab]);
    },
    [router]
  );

  const handleOpenMovie = useCallback(
    (movie: Movie) => {
      cacheMoviePreservingTorrents(movie);
      router.push(
        appendGenreParam(`${MOVIE_DETAIL_ROUTE_PREFIX}${movie.id}`, activeGenre)
      );
    },
    [activeGenre, router]
  );

  const handleSuggestionSelect = useCallback(
    (suggestion: SearchSuggestion) => {
      router.push(suggestion.href);
    },
    [router]
  );

  const handlePrefetchMovie = useCallback((movie: Movie) => {
    prefetchMovieDetail(movie);
  }, []);

  const handleBackHome = useCallback(() => {
    router.push(NAV_TAB_ROUTES.home);
  }, [router]);

  const handleClearFilters = useCallback(() => {
    setActiveGenre(DEFAULT_MOVIE_GENRE);
    setActiveSort(MOVIE_SORT.ALL);
    setSearchInput("");
    setSubmittedQuery("");
    setCurrentPage(1);
    syncUrl(DEFAULT_MOVIE_GENRE, 1);
    void loadMovies(DEFAULT_MOVIE_GENRE, "", 1, MOVIE_SORT.ALL);
  }, [loadMovies, syncUrl]);

  const hasActiveFilters =
    activeGenre !== DEFAULT_MOVIE_GENRE ||
    activeSort !== MOVIE_SORT.ALL ||
    Boolean(submittedQuery);

  const visibleMovies = useMemo(
    () => sortAndFilterMovies(movies, activeSort, myList),
    [movies, activeSort, myList]
  );

  const emptyMessage = useMemo(
    () => getEmptyMoviesMessage(submittedQuery, activeGenre),
    [submittedQuery, activeGenre]
  );

  return {
    activeGenre,
    activeSort,
    searchInput,
    submittedQuery,
    currentPage,
    hasMore,
    totalPages,
    moviesCount: movies.length,
    visibleMovies,
    myListCount: myList.length,
    loading,
    error,
    emptyMessage,
    isInMyList,
    toggleMyList,
    setSearchInput,
    handleSelectGenre,
    handleSortChange,
    hasActiveFilters,
    handleClearFilters,
    handleSearchSubmit,
    submitSearch,
    handleClearSearch,
    handlePageChange,
    handleSelectTab,
    handleOpenMovie,
    handleSuggestionSelect,
    handlePrefetchMovie,
    handleBackHome,
  };
}

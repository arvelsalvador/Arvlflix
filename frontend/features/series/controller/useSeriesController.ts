"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { NavTab } from "@/components/Navbar";
import { appendGenreParam } from "@/lib/genreFilterContext";
import { pushUrlHistory } from "@/lib/historyNavigation";
import { useMyList } from "@/lib/myList";
import type { SearchSuggestion } from "@/lib/searchSuggestions";
import type { SeriesShow } from "@/types/series";
import {
  DEFAULT_SERIES_GENRE,
  NAV_TAB_ROUTES,
  SERIES_DETAIL_ROUTE_PREFIX,
  SERIES_SORT,
} from "@/features/series/model/constants";
import {
  buildSeriesRouteUrl,
  parseSeriesUrlParams,
  sortSeriesShows,
} from "@/features/series/model/seriesHelpers";
import { fetchSeriesCatalog } from "@/features/series/model/seriesService";
import { cacheSeriesShow } from "@/features/series/model/seriesStorage";
import type { SeriesGenre, SeriesSort } from "@/features/series/model/types";

export function useSeriesController() {
  const router = useRouter();
  const { myList } = useMyList();

  const [activeSort, setActiveSort] = useState<SeriesSort>(SERIES_SORT.ALL);
  const [activeGenre, setActiveGenre] =
    useState<SeriesGenre>(DEFAULT_SERIES_GENRE);
  const [searchInput, setSearchInput] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalPages, setTotalPages] = useState<number | undefined>(undefined);
  const [shows, setShows] = useState<SeriesShow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadSeries = useCallback(
    async (
      genre: string,
      query: string,
      page = 1,
      sort: SeriesSort = SERIES_SORT.ALL
    ) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError(null);
      const result = await fetchSeriesCatalog({ genre, query, page, sort });
      if (seq !== requestSeqRef.current) return;
      setShows(result.items);
      setHasMore(result.hasMore);
      setTotalPages(result.totalPages);
      setError(result.error);
      setLoading(false);
    },
    []
  );

  const syncUrl = useCallback((genre: string, page: number) => {
    pushUrlHistory(buildSeriesRouteUrl(genre, page));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadFromLocation = async () => {
      const seq = ++requestSeqRef.current;
      const search =
        typeof window !== "undefined" ? window.location.search : "";
      const { genre, page } = parseSeriesUrlParams(search);
      await Promise.resolve();
      if (cancelled || seq !== requestSeqRef.current) return;
      setActiveGenre(genre);
      setCurrentPage(page);
      setSubmittedQuery("");
      setSearchInput("");
      setLoading(true);
      setError(null);

      const result = await fetchSeriesCatalog({
        genre,
        query: "",
        page,
        sort: SERIES_SORT.ALL,
      });
      if (cancelled || seq !== requestSeqRef.current) return;
      setShows(result.items);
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
    (genre: SeriesGenre) => {
      setActiveGenre(genre);
      setSubmittedQuery("");
      setSearchInput("");
      setCurrentPage(1);
      syncUrl(genre, 1);
      void loadSeries(genre, "", 1, activeSort);
    },
    [activeSort, loadSeries, syncUrl]
  );

  const handleSortChange = useCallback(
    (sort: SeriesSort) => {
      setActiveSort(sort);
      setCurrentPage(1);
      syncUrl(activeGenre, 1);
      if (!submittedQuery) {
        void loadSeries(activeGenre, "", 1, sort);
      }
    },
    [activeGenre, loadSeries, submittedQuery, syncUrl]
  );

  const submitSearch = useCallback(() => {
    const trimmed = searchInput.trim();
    setSubmittedQuery(trimmed);
    setCurrentPage(1);
    if (!trimmed) {
      syncUrl(activeGenre, 1);
      void loadSeries(activeGenre, "", 1, activeSort);
      return;
    }
    syncUrl(DEFAULT_SERIES_GENRE, 1);
    void loadSeries(DEFAULT_SERIES_GENRE, trimmed, 1);
  }, [activeGenre, activeSort, loadSeries, searchInput, syncUrl]);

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
    void loadSeries(activeGenre, "", 1, activeSort);
  }, [activeGenre, activeSort, loadSeries, syncUrl]);

  const handleSearchSeries = useCallback(
    (query: string) => {
      setSearchInput(query);
      setSubmittedQuery(query);
      setCurrentPage(1);
      if (!query) {
        syncUrl(activeGenre, 1);
        void loadSeries(activeGenre, "", 1, activeSort);
        return;
      }
      syncUrl(DEFAULT_SERIES_GENRE, 1);
      void loadSeries(DEFAULT_SERIES_GENRE, query, 1);
    },
    [activeGenre, activeSort, loadSeries, syncUrl]
  );

  const handlePageChange = useCallback(
    (page: number) => {
      setCurrentPage(page);
      if (!submittedQuery) {
        syncUrl(activeGenre, page);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
      void loadSeries(
        submittedQuery ? DEFAULT_SERIES_GENRE : activeGenre,
        submittedQuery,
        page,
        activeSort
      );
    },
    [activeGenre, activeSort, loadSeries, submittedQuery, syncUrl]
  );

  const handleSelectTab = useCallback(
    (tab: NavTab) => {
      router.push(NAV_TAB_ROUTES[tab]);
    },
    [router]
  );

  const handleOpenSeries = useCallback(
    (show: SeriesShow) => {
      cacheSeriesShow(show);
      router.push(
        appendGenreParam(`${SERIES_DETAIL_ROUTE_PREFIX}${show.id}`, activeGenre)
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

  const handleBackHome = useCallback(() => {
    router.push(NAV_TAB_ROUTES.home);
  }, [router]);

  const handleClearFilters = useCallback(() => {
    setActiveGenre(DEFAULT_SERIES_GENRE);
    setActiveSort(SERIES_SORT.ALL);
    setSearchInput("");
    setSubmittedQuery("");
    setCurrentPage(1);
    syncUrl(DEFAULT_SERIES_GENRE, 1);
    void loadSeries(DEFAULT_SERIES_GENRE, "", 1, SERIES_SORT.ALL);
  }, [loadSeries, syncUrl]);

  const hasActiveFilters =
    activeGenre !== DEFAULT_SERIES_GENRE ||
    activeSort !== SERIES_SORT.ALL ||
    Boolean(submittedQuery);

  const visibleShows = useMemo(
    () => sortSeriesShows(shows, activeSort),
    [shows, activeSort]
  );

  return {
    activeGenre,
    activeSort,
    searchInput,
    submittedQuery,
    currentPage,
    hasMore,
    totalPages,
    showsCount: shows.length,
    visibleShows,
    myListCount: myList.length,
    loading,
    error,
    setSearchInput,
    handleSelectGenre,
    handleSortChange,
    hasActiveFilters,
    handleClearFilters,
    handleSearchSubmit,
    submitSearch,
    handleClearSearch,
    handleSearchSeries,
    handlePageChange,
    handleSelectTab,
    handleOpenSeries,
    handleSuggestionSelect,
    handleBackHome,
  };
}

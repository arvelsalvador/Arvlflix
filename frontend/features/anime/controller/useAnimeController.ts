"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { NavTab } from "@/components/Navbar";
import { appendGenreParam } from "@/lib/genreFilterContext";
import { pushUrlHistory } from "@/lib/historyNavigation";
import { useMyList } from "@/lib/myList";
import type { SearchSuggestion } from "@/lib/searchSuggestions";
import type { AnimeShow } from "@/types/anime";
import {
  ANIME_DETAIL_ROUTE_PREFIX,
  ANIME_FILTER,
  DEFAULT_ANIME_GENRE,
  NAV_TAB_ROUTES,
} from "@/features/anime/model/constants";
import {
  buildAnimeRouteUrl,
  parseAnimeUrlParams,
  sortAnimeShows,
} from "@/features/anime/model/animeHelpers";
import { fetchAnimeCatalog } from "@/features/anime/model/animeService";
import { cacheAnimeShow } from "@/features/anime/model/animeStorage";
import type { AnimeFilter, AnimeGenre } from "@/features/anime/model/types";

export function useAnimeController() {
  const router = useRouter();
  const { myList } = useMyList();

  const [activeGenre, setActiveGenre] = useState<AnimeGenre>(DEFAULT_ANIME_GENRE);
  const [activeFilter, setActiveFilter] = useState<AnimeFilter>(ANIME_FILTER.ALL);
  const [searchInput, setSearchInput] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalPages, setTotalPages] = useState<number | undefined>(undefined);
  const [shows, setShows] = useState<AnimeShow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadAnime = useCallback(
    async (
      genre: string,
      filter: AnimeFilter,
      query: string,
      page = 1
    ) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError(null);
      const result = await fetchAnimeCatalog({ genre, filter, query, page });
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
    pushUrlHistory(buildAnimeRouteUrl(genre, page));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadFromLocation = async () => {
      const seq = ++requestSeqRef.current;
      const search =
        typeof window !== "undefined" ? window.location.search : "";
      const { genre, page } = parseAnimeUrlParams(search);
      await Promise.resolve();
      if (cancelled || seq !== requestSeqRef.current) return;
      setActiveGenre(genre);
      setCurrentPage(page);
      setSubmittedQuery("");
      setSearchInput("");
      setLoading(true);
      setError(null);

      const result = await fetchAnimeCatalog({
        genre,
        filter: ANIME_FILTER.ALL,
        query: "",
        page,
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
    (genre: AnimeGenre) => {
      setActiveGenre(genre);
      setSubmittedQuery("");
      setSearchInput("");
      setCurrentPage(1);
      syncUrl(genre, 1);
      void loadAnime(genre, activeFilter, "", 1);
    },
    [activeFilter, loadAnime, syncUrl]
  );

  const handleSelectFilter = useCallback(
    (filter: AnimeFilter) => {
      setActiveFilter(filter);
      setCurrentPage(1);
      if (!submittedQuery) {
        syncUrl(activeGenre, 1);
        void loadAnime(activeGenre, filter, "", 1);
      }
    },
    [activeGenre, loadAnime, submittedQuery, syncUrl]
  );

  const submitSearch = useCallback(() => {
    const trimmed = searchInput.trim();
    setSubmittedQuery(trimmed);
    setCurrentPage(1);
    if (!trimmed) {
      syncUrl(activeGenre, 1);
      void loadAnime(activeGenre, activeFilter, "", 1);
      return;
    }
    syncUrl(DEFAULT_ANIME_GENRE, 1);
    void loadAnime(DEFAULT_ANIME_GENRE, activeFilter, trimmed, 1);
  }, [activeFilter, activeGenre, loadAnime, searchInput, syncUrl]);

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
    void loadAnime(activeGenre, activeFilter, "", 1);
  }, [activeFilter, activeGenre, loadAnime, syncUrl]);

  const handleSearchAnime = useCallback(
    (query: string) => {
      setSearchInput(query);
      setSubmittedQuery(query);
      setCurrentPage(1);
      if (!query) {
        syncUrl(activeGenre, 1);
        void loadAnime(activeGenre, activeFilter, "", 1);
        return;
      }
      syncUrl(DEFAULT_ANIME_GENRE, 1);
      void loadAnime(DEFAULT_ANIME_GENRE, activeFilter, query, 1);
    },
    [activeFilter, activeGenre, loadAnime, syncUrl]
  );

  const handlePageChange = useCallback(
    (page: number) => {
      setCurrentPage(page);
      if (!submittedQuery) {
        syncUrl(activeGenre, page);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
      void loadAnime(
        submittedQuery ? DEFAULT_ANIME_GENRE : activeGenre,
        activeFilter,
        submittedQuery,
        page
      );
    },
    [activeFilter, activeGenre, loadAnime, submittedQuery, syncUrl]
  );

  const handleSelectTab = useCallback(
    (tab: NavTab) => {
      router.push(NAV_TAB_ROUTES[tab]);
    },
    [router]
  );

  const handleOpenAnime = useCallback(
    (show: AnimeShow) => {
      cacheAnimeShow(show);
      router.push(
        appendGenreParam(`${ANIME_DETAIL_ROUTE_PREFIX}${show.id}`, activeGenre)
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
    setActiveGenre(DEFAULT_ANIME_GENRE);
    setActiveFilter(ANIME_FILTER.ALL);
    setSearchInput("");
    setSubmittedQuery("");
    setCurrentPage(1);
    syncUrl(DEFAULT_ANIME_GENRE, 1);
    void loadAnime(DEFAULT_ANIME_GENRE, ANIME_FILTER.ALL, "", 1);
  }, [loadAnime, syncUrl]);

  const hasActiveFilters =
    activeGenre !== DEFAULT_ANIME_GENRE ||
    activeFilter !== ANIME_FILTER.ALL ||
    Boolean(submittedQuery);

  const visibleShows = useMemo(
    () => sortAnimeShows(shows, activeFilter),
    [shows, activeFilter]
  );

  return {
    activeGenre,
    activeFilter,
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
    handleSelectFilter,
    hasActiveFilters,
    handleClearFilters,
    handleSearchSubmit,
    submitSearch,
    handleClearSearch,
    handleSearchAnime,
    handlePageChange,
    handleSelectTab,
    handleOpenAnime,
    handleSuggestionSelect,
    handleBackHome,
  };
}

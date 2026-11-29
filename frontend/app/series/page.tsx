"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar, { type NavTab } from "@/components/Navbar";
import SeriesGrid from "@/components/SeriesGrid";
import { useMyList } from "@/lib/myList";
import type { SeriesShow } from "@/types/series";

const SERIES_GENRES = [
  "All",
  "Action",
  "Drama",
  "Comedy",
  "Sci-Fi",
  "Thriller",
  "Crime",
  "Horror",
  "Romance",
  "Fantasy",
  "Adventure",
  "Mystery",
] as const;

export default function SeriesPage() {
  const router = useRouter();
  const { myList } = useMyList();

  const [activeGenre, setActiveGenre] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [shows, setShows] = useState<SeriesShow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSeries = useCallback(async (genre: string, query: string) => {
    setLoading(true);
    setError(null);
    try {
      const url = query
        ? `/api/series?q=${encodeURIComponent(query)}&limit=36`
        : genre !== "All"
          ? `/api/series?genre=${encodeURIComponent(genre)}&limit=36`
          : "/api/series?limit=36";

      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) {
        setError(data?.error || "Failed to load TV series.");
        setShows([]);
        return;
      }
      setShows(data);
    } catch {
      setError("Network error while loading TV series.");
      setShows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const genreParam = params?.get("genre")?.trim();
    const initialGenre =
      genreParam &&
      SERIES_GENRES.some((g) => g.toLowerCase() === genreParam.toLowerCase())
        ? SERIES_GENRES.find(
            (g) => g.toLowerCase() === genreParam.toLowerCase()
          )!
        : "All";

    setActiveGenre(initialGenre);
    void loadSeries(initialGenre, "");
  }, [loadSeries]);

  const handleSelectGenre = (genre: string) => {
    setActiveGenre(genre);
    setSearchQuery("");
    const nextUrl =
      genre === "All" ? "/series" : `/series?genre=${encodeURIComponent(genre)}`;
    window.history.replaceState(null, "", nextUrl);
    void loadSeries(genre, "");
  };

  const handleSearchSeries = (query: string) => {
    setSearchQuery(query);
    if (!query) {
      void loadSeries(activeGenre, "");
      return;
    }
    void loadSeries("All", query);
  };

  const handleSelectTab = (tab: NavTab) => {
    if (tab === "home") router.push("/");
    else if (tab === "movies") router.push("/movies");
    else if (tab === "series") router.push("/series");
    else if (tab === "anime") router.push("/anime");
    else if (tab === "mylist") router.push("/?tab=mylist");
  };

  const handleOpenSeries = useCallback(
    (show: SeriesShow) => {
      try {
        window.sessionStorage.setItem(
          `arvlflix_series_${show.id}`,
          JSON.stringify(show)
        );
      } catch {
        // ignore storage errors
      }
      router.push(`/series/${show.id}`);
    },
    [router]
  );

  return (
    <div className="min-h-screen bg-transparent text-white flex flex-col">
      <Navbar
        activeTab="series"
        myListCount={myList.length}
        onSelectTab={handleSelectTab}
      />

      <main className="relative z-20 flex-1 pt-6 sm:pt-8">
        {/* Series Genre Filter Bar */}
        <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pb-5">
          <div className="mb-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#2F6BFF]/15 border border-[#4F8BFF]/30 text-[11px] font-semibold uppercase tracking-wider text-[#8FB4FF] mb-2">
              TV Series Catalog
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Explore TV Series by Genre
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Series genres"
            className="flex flex-wrap items-center gap-2"
          >
            {SERIES_GENRES.map((genre) => {
              const active = !searchQuery && activeGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectGenre(genre)}
                  className={`h-[42px] px-[18px] rounded-full text-sm leading-none transition cursor-pointer ${
                    active
                      ? "bg-[#2F6BFF] text-white font-semibold"
                      : "bg-[#151A2C]/90 border border-white/[0.08] text-slate-300 font-medium hover:text-white hover:bg-[#1C2238] hover:border-white/20"
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </section>

        <SeriesGrid
          shows={shows}
          loading={loading}
          error={error}
          searchQuery={searchQuery}
          activeGenre={activeGenre === "All" ? undefined : activeGenre}
          onSearchSeries={handleSearchSeries}
          onOpenSeries={handleOpenSeries}
          onBackHome={() => router.push("/")}
        />
      </main>
    </div>
  );
}

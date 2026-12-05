import { NextResponse } from "next/server";
import {
  fetchYtsFeaturedMovies,
  fetchYtsMovies,
  type YtsQueryParams,
} from "@/lib/yts";
import {
  fetchCinemetaMoviePool,
  fetchCinemetaMoviesByGenre,
  fetchCinemetaMoviesByYear,
  fetchCinemetaTopMovies,
} from "@/lib/cinemeta";
import type { Movie } from "@/types/movie";

async function safeFetchYtsMovies(params: YtsQueryParams): Promise<Movie[]> {
  try {
    return await fetchYtsMovies(params);
  } catch {
    return [];
  }
}

function dedupeById(movies: Movie[]): Movie[] {
  const seen = new Set<number>();
  return movies.filter((movie) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });
}

function jsonPaginated(movies: Movie[], hasMore: boolean, totalPages?: number) {
  const headers: Record<string, string> = {
    "X-Has-More": hasMore ? "true" : "false",
  };
  if (typeof totalPages === "number" && Number.isFinite(totalPages) && totalPages >= 1) {
    headers["X-Total-Pages"] = String(Math.floor(totalPages));
  }
  return NextResponse.json(movies, { headers });
}

function slicePage(items: Movie[], page: number, limit: number) {
  const start = (page - 1) * limit;
  const end = start + limit;
  return {
    pageItems: items.slice(start, end),
    hasMore: items.length > end,
    totalPages: Math.max(1, Math.ceil(items.length / limit)),
  };
}

function filterAndSortPool(
  pool: Movie[],
  category: "top_rated" | "decent_rated" | "latest"
): Movie[] {
  if (category === "top_rated") {
    return pool
      .filter((movie) => movie.rating >= 7.5 && movie.rating <= 10)
      .sort((a, b) => b.rating - a.rating || b.year - a.year || a.id - b.id);
  }
  if (category === "decent_rated") {
    return pool
      .filter((movie) => movie.rating > 0 && movie.rating < 7.5)
      .sort((a, b) => b.rating - a.rating || b.year - a.year || a.id - b.id);
  }
  return pool
    .filter((movie) => movie.year > 0)
    .sort((a, b) => b.year - a.year || b.rating - a.rating || a.id - b.id);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category")?.trim().toLowerCase();
  const genre = searchParams.get("genre")?.trim();
  const limitParam = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 50
      ? limitParam
      : 20;
  const pageParam = Number(searchParams.get("page"));
  const page =
    Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  try {
    // Rating-filtered catalogs (with or without genre): YTS primary, Cinemeta fallback
    if (category === "top_rated" || category === "decent_rated") {
      const ytsPrimary = await safeFetchYtsMovies({
        genre: genre || undefined,
        sort_by: "rating",
        order_by: "desc",
        minimum_rating: category === "top_rated" ? 7.5 : undefined,
        limit: Math.min(50, limit + 10),
        page,
      });
      const orderedPrimary = filterAndSortPool(dedupeById(ytsPrimary), category);
      if (orderedPrimary.length > 0) {
        return jsonPaginated(
          orderedPrimary.slice(0, limit),
          orderedPrimary.length >= limit
        );
      }

      const pool = await fetchCinemetaMoviePool(genre || undefined);
      const ordered = filterAndSortPool(pool, category);
      const { pageItems, hasMore, totalPages } = slicePage(ordered, page, limit);
      return jsonPaginated(pageItems, hasMore, totalPages);
    }

    if (genre) {
      if (category === "latest") {
        const ytsFeaturedGenre = await fetchYtsFeaturedMovies(page, genre);
        if (ytsFeaturedGenre.movies.length > 0) {
          return jsonPaginated(
            ytsFeaturedGenre.movies.slice(0, limit),
            ytsFeaturedGenre.hasMore
          );
        }
        const ytsLatestGenre = await safeFetchYtsMovies({
          genre,
          sort_by: "date_added",
          order_by: "desc",
          limit,
          page,
        });
        if (ytsLatestGenre.length > 0) {
          const deduped = dedupeById(ytsLatestGenre);
          return jsonPaginated(deduped.slice(0, limit), deduped.length >= limit);
        }
        const pool = await fetchCinemetaMoviePool(genre);
        const ordered = filterAndSortPool(pool, "latest");
        const { pageItems, hasMore, totalPages } = slicePage(ordered, page, limit);
        return jsonPaginated(pageItems, hasMore, totalPages);
      }

      const ytsFeaturedGenre = await fetchYtsFeaturedMovies(page, genre);
      if (ytsFeaturedGenre.movies.length > 0) {
        return jsonPaginated(
          ytsFeaturedGenre.movies.slice(0, limit),
          ytsFeaturedGenre.hasMore
        );
      }

      const ytsGenre = await safeFetchYtsMovies({
        genre,
        sort_by: "download_count",
        order_by: "desc",
        limit,
        page,
      });
      if (ytsGenre.length > 0) {
        const deduped = dedupeById(ytsGenre);
        return jsonPaginated(deduped.slice(0, limit), deduped.length >= limit);
      }

      const skip = (page - 1) * limit;
      const cinemetaGenre = await fetchCinemetaMoviesByGenre(
        genre,
        Math.min(50, limit + 10),
        skip
      );
      const unique = dedupeById(cinemetaGenre);
      return jsonPaginated(unique.slice(0, limit), unique.length > limit);
    }

    if (category === "popular") {
      const targetLimit = Math.max(limit, 24);
      const ytsPopular = await safeFetchYtsMovies({
        sort_by: "like_count",
        order_by: "desc",
        minimum_rating: 6,
        limit: targetLimit,
        page,
      });
      if (ytsPopular.length > 0) {
        const deduped = dedupeById(ytsPopular);
        return jsonPaginated(
          deduped.slice(0, targetLimit),
          deduped.length >= targetLimit
        );
      }

      const skip = (page - 1) * targetLimit;
      const cinemetaPopular = await fetchCinemetaTopMovies(
        Math.min(50, targetLimit + 10),
        skip
      );
      const unique = dedupeById(cinemetaPopular);
      return jsonPaginated(
        unique.slice(0, targetLimit),
        unique.length > targetLimit
      );
    }

    if (category === "latest") {
      const ytsFeatured = await fetchYtsFeaturedMovies(page);
      if (ytsFeatured.movies.length > 0) {
        return jsonPaginated(
          ytsFeatured.movies.slice(0, limit),
          ytsFeatured.hasMore
        );
      }

      const ytsLatest = await safeFetchYtsMovies({
        sort_by: "date_added",
        order_by: "desc",
        limit,
        page,
      });
      if (ytsLatest.length > 0) {
        const deduped = dedupeById(ytsLatest);
        return jsonPaginated(deduped.slice(0, limit), deduped.length >= limit);
      }

      const currentYear = new Date().getFullYear();
      const years = Array.from({ length: 6 }, (_, index) => currentYear - index);
      const yearlyCatalogs = await Promise.all(
        years.map((year) => fetchCinemetaMoviesByYear(year, limit * page + limit))
      );
      const latest = filterAndSortPool(dedupeById(yearlyCatalogs.flat()), "latest");
      const { pageItems, hasMore, totalPages } = slicePage(latest, page, limit);
      return jsonPaginated(pageItems, hasMore, totalPages);
    }

    if (category === "all") {
      const ytsFeatured = await fetchYtsFeaturedMovies(page);
      if (ytsFeatured.movies.length > 0) {
        return jsonPaginated(
          ytsFeatured.movies.slice(0, limit),
          ytsFeatured.hasMore
        );
      }

      const ytsAll = await safeFetchYtsMovies({
        sort_by: "date_added",
        order_by: "desc",
        limit,
        page,
      });
      if (ytsAll.length > 0) {
        const deduped = dedupeById(ytsAll);
        return jsonPaginated(deduped.slice(0, limit), deduped.length >= limit);
      }

      const currentYear = new Date().getFullYear();
      const [popular, recentYears] = await Promise.all([
        fetchCinemetaTopMovies(limit * page + limit),
        Promise.all(
          Array.from({ length: 5 }, (_, index) =>
            fetchCinemetaMoviesByYear(currentYear - index, limit * page + limit)
          )
        ),
      ]);
      const recent = dedupeById(recentYears.flat()).sort(
        (a, b) => b.year - a.year || b.rating - a.rating
      );
      const popularUnique = dedupeById(popular);
      const mixed: Movie[] = [];
      const seen = new Set<number>();
      for (let index = 0; index < Math.max(recent.length, popularUnique.length); index++) {
        for (const movie of [popularUnique[index], recent[index]]) {
          if (movie && !seen.has(movie.id)) {
            seen.add(movie.id);
            mixed.push(movie);
          }
        }
      }
      const { pageItems, hasMore, totalPages } = slicePage(mixed, page, limit);
      return jsonPaginated(pageItems, hasMore, totalPages);
    }

    // Default / category=home:
    // Use YTS's curated `featured` catalog across Top 10, Trending, and New Releases
    // so only famous/mainstream movies appear on the homepage (while all other movies
    // remain searchable via /api/search).
    const [featuredPage1, featuredPage2, featuredPage3] = await Promise.all([
      fetchYtsFeaturedMovies(1),
      fetchYtsFeaturedMovies(2),
      fetchYtsFeaturedMovies(3),
    ]);

    const featuredCombined = dedupeById([
      ...featuredPage1.movies,
      ...featuredPage2.movies,
      ...featuredPage3.movies,
    ]);

    if (featuredCombined.length > 0) {
      // Top 10 today: strictly the latest famous movies from YTS Featured
      // (newest release year first, preserving YTS Featured order within the same year)
      const latestFeaturedFirst = [...featuredCombined].sort(
        (a, b) => (b.year || 0) - (a.year || 0)
      );
      const topTen = latestFeaturedFirst.slice(0, 10);
      const usedIds = new Set(topTen.map((m) => m.id));

      // Trending this week: next 6 distinct curated famous movies
      const remainingFeatured = featuredCombined.filter((m) => !usedIds.has(m.id));
      const trending = remainingFeatured.slice(0, 6);
      trending.forEach((m) => usedIds.add(m.id));

      // New releases: next 18 distinct curated famous movies
      const newReleases = latestFeaturedFirst
        .filter((m) => !usedIds.has(m.id))
        .slice(0, 18);

      return NextResponse.json({ topTen, trending, newReleases });
    }

    // Fallback to YTS popular downloads/likes if Featured HTML is unreachable
    const [topTenFallback, trendingFallback, newFallback] = await Promise.all([
      safeFetchYtsMovies({
        sort_by: "like_count",
        order_by: "desc",
        minimum_rating: 6,
        limit: 12,
      }),
      safeFetchYtsMovies({
        sort_by: "download_count",
        order_by: "desc",
        minimum_rating: 6,
        limit: 18,
      }),
      safeFetchYtsMovies({
        sort_by: "date_added",
        order_by: "desc",
        minimum_rating: 6,
        limit: 36,
      }),
    ]);

    if (
      topTenFallback.length > 0 ||
      trendingFallback.length > 0 ||
      newFallback.length > 0
    ) {
      const topTen = dedupeById(topTenFallback).slice(0, 10);
      const usedIds = new Set(topTen.map((m) => m.id));
      const trending = dedupeById(trendingFallback)
        .filter((m) => !usedIds.has(m.id))
        .slice(0, 6);
      trending.forEach((m) => usedIds.add(m.id));
      const newReleases = dedupeById(newFallback)
        .filter((m) => !usedIds.has(m.id))
        .slice(0, 18);

      return NextResponse.json({ topTen, trending, newReleases });
    }

    // Fallback to Cinemeta only if YTS is completely unreachable
    const currentYear = new Date().getFullYear();
    const [topRaw, yearRaw] = await Promise.all([
      fetchCinemetaTopMovies(50),
      fetchCinemetaMoviesByYear(currentYear, 50),
    ]);

    const topUnique = dedupeById(topRaw);
    const topTen = topUnique.slice(0, 10);
    const usedIds = new Set(topTen.map((m) => m.id));

    const remainingTop = topUnique.filter((m) => !usedIds.has(m.id));
    const ratedRemaining = remainingTop.filter((m) => m.rating > 0);
    const unratedRemaining = remainingTop.filter((m) => m.rating <= 0);
    const trending = [...ratedRemaining, ...unratedRemaining].slice(0, 6);
    trending.forEach((m) => usedIds.add(m.id));

    const currentYearPool = dedupeById([
      ...yearRaw.filter((m) => m.year === currentYear),
      ...topUnique.filter((m) => m.year === currentYear),
    ]).filter((m) => !usedIds.has(m.id));

    let newReleases = currentYearPool.slice(0, 18);

    if (newReleases.length < 18) {
      const prevYearRaw = await fetchCinemetaMoviesByYear(currentYear - 1, 30);
      const alreadyNew = new Set(newReleases.map((m) => m.id));
      const prevYearFiltered = dedupeById(prevYearRaw).filter(
        (m) =>
          m.year === currentYear - 1 &&
          !usedIds.has(m.id) &&
          !alreadyNew.has(m.id)
      );
      newReleases = [...newReleases, ...prevYearFiltered].slice(0, 18);
    }

    return NextResponse.json({ topTen, trending, newReleases });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load movies";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

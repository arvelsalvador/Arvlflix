import { NextResponse } from "next/server";
import { fetchYtsMovies } from "@/lib/yts";
import {
  fetchCinemetaMoviesByGenre,
  fetchCinemetaMoviesByYear,
  fetchCinemetaTopMovies,
} from "@/lib/cinemeta";
import type { Movie } from "@/types/movie";

function dedupeById(movies: Movie[]): Movie[] {
  const seen = new Set<number>();
  return movies.filter((movie) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });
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
    if (genre) {
      const skip = (page - 1) * limit;
      const cinemetaGenre = await fetchCinemetaMoviesByGenre(genre, limit, skip);
      if (cinemetaGenre.length > 0) {
        return NextResponse.json(dedupeById(cinemetaGenre));
      }
      const ytsFallback = await fetchYtsMovies({
        genre,
        sort_by: "download_count",
        order_by: "desc",
        limit,
        page,
      });
      return NextResponse.json(dedupeById(ytsFallback));
    }

    if (category === "popular") {
      const targetLimit = Math.max(limit, 24);
      const skip = (page - 1) * targetLimit;
      const cinemetaPopular = await fetchCinemetaTopMovies(targetLimit, skip);
      if (cinemetaPopular.length > 0) {
        return NextResponse.json(dedupeById(cinemetaPopular).slice(0, targetLimit));
      }
      const ytsFallback = await fetchYtsMovies({
        sort_by: "like_count",
        order_by: "desc",
        minimum_rating: 6,
        limit: targetLimit,
        page,
      });
      return NextResponse.json(dedupeById(ytsFallback));
    }

    // Default / category=home:
    // Pull real-time IMDb-backed catalogs from Cinemeta so Top 10, Trending, and New Releases
    // are accurate and playable via embed servers (VidSrc V2, VidFast, VidBolt, etc.) using IMDb IDs.
    const currentYear = new Date().getFullYear();
    const [topRaw, yearRaw] = await Promise.all([
      fetchCinemetaTopMovies(50),
      fetchCinemetaMoviesByYear(currentYear, 50),
    ]);

    if (topRaw.length > 0 || yearRaw.length > 0) {
      const topUnique = dedupeById(topRaw);

      // Top 10 today: top 10 most popular movies right now
      const topTen = topUnique.slice(0, 10);
      const usedIds = new Set(topTen.map((m) => m.id));

      // Trending this week: next 5 distinct popular titles (preferring rated titles for the bento)
      const remainingTop = topUnique.filter((m) => !usedIds.has(m.id));
      const ratedRemaining = remainingTop.filter((m) => m.rating > 0);
      const unratedRemaining = remainingTop.filter((m) => m.rating <= 0);
      const trending = [...ratedRemaining, ...unratedRemaining].slice(0, 5);
      trending.forEach((m) => usedIds.add(m.id));

      // New releases: strictly current-year releases (e.g. 2026), distinct from Top 10 & Trending
      const currentYearPool = dedupeById([
        ...yearRaw.filter((m) => m.year === currentYear),
        ...topUnique.filter((m) => m.year === currentYear),
      ]).filter((m) => !usedIds.has(m.id));

      let newReleases = currentYearPool.slice(0, 18);

      // Edge case (e.g. very early January): pad with previous year only if current year has < 18 titles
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
    }

    // Fallback to YTS only if Cinemeta is completely unreachable
    const [topTenRaw, trendingRaw, newReleasesRaw] = await Promise.all([
      fetchYtsMovies({
        sort_by: "seeds",
        order_by: "desc",
        limit: 12,
      }),
      fetchYtsMovies({
        sort_by: "download_count",
        order_by: "desc",
        minimum_rating: 6,
        limit: 18,
      }),
      fetchYtsMovies({
        sort_by: "year",
        order_by: "desc",
        limit: 36,
      }),
    ]);

    const topTen = dedupeById(topTenRaw).slice(0, 10);
    const usedIds = new Set(topTen.map((m) => m.id));

    const trendingDistinct = dedupeById(trendingRaw).filter(
      (m) => !usedIds.has(m.id)
    );
    const trending = (
      trendingDistinct.length >= 5 ? trendingDistinct : dedupeById(trendingRaw)
    ).slice(0, 5);
    trending.forEach((m) => usedIds.add(m.id));

    const newReleases = dedupeById(newReleasesRaw)
      .filter((m) => !usedIds.has(m.id))
      .slice(0, 18);

    return NextResponse.json({ topTen, trending, newReleases });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load movies";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

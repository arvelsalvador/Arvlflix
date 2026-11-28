import { NextResponse } from "next/server";
import { fetchYtsMovies } from "@/lib/yts";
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

  try {
    if (genre) {
      const movies = await fetchYtsMovies({
        genre,
        sort_by: "download_count",
        order_by: "desc",
        limit,
      });
      return NextResponse.json(dedupeById(movies));
    }

    if (category === "popular") {
      const movies = await fetchYtsMovies({
        sort_by: "like_count",
        order_by: "desc",
        minimum_rating: 6,
        limit: Math.max(limit, 24),
      });
      return NextResponse.json(dedupeById(movies));
    }

    // Default / category=home: fetch Top 10 today, Trending this week, and New releases in parallel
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
        sort_by: "date_added",
        order_by: "desc",
        limit: 22,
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
      .slice(0, 10);

    return NextResponse.json({ topTen, trending, newReleases });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load movies";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

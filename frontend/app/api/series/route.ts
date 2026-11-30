import { NextResponse } from "next/server";
import { fetchPopularSeries, searchSeries } from "@/lib/series";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const genre = searchParams.get("genre")?.trim();
  const sortParam = searchParams.get("sort");
  const sort =
    sortParam === "popular" || sortParam === "newest" || sortParam === "favorites"
      ? sortParam
      : "all";
  const limitParam = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 50
      ? limitParam
      : 24;
  const pageParam = Number(searchParams.get("page"));
  const page =
    Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  try {
    if (query) {
      const shows = await searchSeries(query);
      const offset = (page - 1) * limit;
      return NextResponse.json(shows.slice(offset, offset + limit));
    }

    const shows = await fetchPopularSeries(limit, genre || undefined, page, sort);
    return NextResponse.json(shows);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load TV series.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

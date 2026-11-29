import { NextResponse } from "next/server";
import { fetchPopularSeries, searchSeries } from "@/lib/series";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const genre = searchParams.get("genre")?.trim();
  const limitParam = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 50
      ? limitParam
      : 24;

  try {
    if (query) {
      const shows = await searchSeries(query);
      return NextResponse.json(shows.slice(0, limit));
    }

    const shows = await fetchPopularSeries(limit, genre || undefined);
    return NextResponse.json(shows);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load TV series.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

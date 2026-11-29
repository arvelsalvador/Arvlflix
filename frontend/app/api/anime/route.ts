import { NextResponse } from "next/server";
import { fetchPopularAnime, searchAnime } from "@/lib/anime";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const genre = searchParams.get("genre")?.trim();
  const filterParam = searchParams.get("filter")?.trim();
  const limitParam = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 25
      ? limitParam
      : 25;

  const filter =
    filterParam === "airing" || filterParam === "favorite"
      ? filterParam
      : "bypopularity";

  try {
    const anime = query
      ? await searchAnime(query, limit)
      : await fetchPopularAnime(limit, filter, genre || undefined);
    return NextResponse.json(anime);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load anime catalog.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

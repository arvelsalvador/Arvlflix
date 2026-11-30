import { NextResponse } from "next/server";
import { fetchPopularAnime, searchAnime } from "@/lib/anime";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const genre = searchParams.get("genre")?.trim();
  const filterParam = searchParams.get("filter")?.trim();
  const limitParam = Number(searchParams.get("limit"));
  const limit =
    Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 50
      ? limitParam
      : 25;
  const pageParam = Number(searchParams.get("page"));
  const page =
    Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  const filter =
    filterParam === "airing" || filterParam === "favorite" || filterParam === "newest"
      ? filterParam
      : "bypopularity";

  try {
    const anime = query
      ? await searchAnime(query, limit, page)
      : await fetchPopularAnime(limit, filter, genre || undefined, page);
    return NextResponse.json(anime);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load anime catalog.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

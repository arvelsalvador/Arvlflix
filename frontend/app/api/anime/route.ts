import { NextResponse } from "next/server";
import {
  fetchPopularAnimePage,
  searchAnimePage,
  type AnimeApiFilter,
} from "@/lib/anime";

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

  const filter: AnimeApiFilter =
    filterParam === "airing" ||
    filterParam === "favorite" ||
    filterParam === "newest" ||
    filterParam === "top_rated" ||
    filterParam === "decent_rated"
      ? filterParam
      : "bypopularity";

  try {
    const { items, hasMore, totalPages } = query
      ? await searchAnimePage(query, limit, page)
      : await fetchPopularAnimePage(limit, filter, genre || undefined, page);

    const headers: Record<string, string> = {
      "X-Has-More": hasMore ? "true" : "false",
      "Cache-Control": query
        ? "public, s-maxage=180, stale-while-revalidate=300"
        : "public, s-maxage=300, stale-while-revalidate=600",
    };
    if (typeof totalPages === "number" && totalPages >= 1) {
      headers["X-Total-Pages"] = String(totalPages);
    }

    return NextResponse.json(items, { headers });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load anime catalog.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

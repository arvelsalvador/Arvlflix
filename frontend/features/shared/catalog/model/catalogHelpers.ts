import { DEFAULT_CATALOG_GENRE } from "./catalogConstants";
import type { CatalogUrlState } from "./catalogTypes";

export function parseCatalogUrlParams<TGenre extends string>(
  search: string,
  allowedGenres: readonly TGenre[],
  defaultGenre: TGenre
): CatalogUrlState<TGenre> {
  const params = new URLSearchParams(search);
  const genreParam = params.get("genre")?.trim();
  const pageParam = Number(params.get("page"));

  const page =
    Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  const matchedGenre = genreParam
    ? allowedGenres.find((g) => g.toLowerCase() === genreParam.toLowerCase())
    : undefined;

  return {
    genre: matchedGenre ?? defaultGenre,
    page,
  };
}

export function buildCatalogRouteUrl(
  basePath: string,
  genre: string,
  page: number
): string {
  const params = new URLSearchParams();
  if (genre !== DEFAULT_CATALOG_GENRE) params.set("genre", genre);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function interleaveById<T extends { id: number }>(
  primary: readonly T[],
  secondary: readonly T[]
): T[] {
  const result: T[] = [];
  const seen = new Set<number>();
  const maxLen = Math.max(primary.length, secondary.length);

  for (let i = 0; i < maxLen; i++) {
    for (const item of [primary[i], secondary[i]]) {
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        result.push(item);
      }
    }
  }

  return result;
}

export function extractApiError(data: unknown, fallback: string): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof (data as { error?: unknown }).error === "string"
  ) {
    return (data as { error: string }).error;
  }
  return fallback;
}

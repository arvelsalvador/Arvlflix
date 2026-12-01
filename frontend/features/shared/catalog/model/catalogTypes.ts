export type CatalogSort = "all" | "newest" | "popular" | "favorites";

export interface CatalogUrlState<TGenre extends string> {
  genre: TGenre;
  page: number;
}

export interface CatalogFetchResult<TItem> {
  items: TItem[];
  hasMore: boolean;
  error: string | null;
}

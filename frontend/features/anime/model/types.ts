import type { AnimeShow } from "@/types/anime";
import type {
  CatalogFetchResult,
  CatalogSort,
  CatalogUrlState,
} from "@/features/shared/catalog/model/catalogTypes";
import type { ANIME_GENRES } from "./constants";

export type AnimeGenre = (typeof ANIME_GENRES)[number];

export type AnimeFilter = CatalogSort;

export type AnimeUrlState = CatalogUrlState<AnimeGenre>;

export interface AnimeCatalogQuery {
  genre: string;
  filter: AnimeFilter;
  query: string;
  page: number;
}

export type AnimeCatalogResult = CatalogFetchResult<AnimeShow>;

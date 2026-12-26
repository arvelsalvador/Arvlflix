export interface SeriesTorrent {
  id: number;
  title: string;
  magnet_url: string;
  hash: string;
  season: number;
  episode: number;
  seeds: number;
  peers: number;
  size_bytes: number;
  quality: string;
  fileIdx?: number;
}

export interface SeriesEpisode {
  id: number;
  name: string;
  season: number;
  number: number;
  airdate?: string;
  runtime?: number | null;
  rating?: number | null;
  summary?: string;
  image?: string;
  torrents: SeriesTorrent[];
}

export interface SeriesCastMember {
  name: string;
  character?: string;
  image?: string;
}

export interface SeriesShow {
  id: number;
  name: string;
  premiered?: string;
  year: number;
  status?: string;
  rating: number;
  runtime?: number | null;
  language?: string;
  genres: string[];
  summary: string;
  imdb_id?: string | null;
  network?: string;
  poster: string;
  backdrop: string;
  cast?: SeriesCastMember[];
  quality?: string;
  torrent_quality?: string;
  embedded_quality?: string;
}

export interface SeriesDetailResponse {
  show: SeriesShow;
  episodes: SeriesEpisode[];
  seasons: number[];
}

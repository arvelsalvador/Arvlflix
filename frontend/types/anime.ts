export interface AnimeTorrent {
  id: string;
  title: string;
  infoHash: string;
  magnet_url: string;
  torrent_url?: string;
  quality: string;
  seeds: number;
  leechers: number;
  size: string;
  episode: number | null;
  isBatch: boolean;
  isMp4Preferred: boolean;
  pubDate?: string;
}

export interface AnimeEpisode {
  number: number;
  title: string;
  image?: string;
  aired?: string;
  score?: number | null;
  filler?: boolean;
  recap?: boolean;
  torrents: AnimeTorrent[];
}

export interface AnimeShow {
  id: number;
  title: string;
  title_english?: string;
  title_japanese?: string;
  type: string;
  episodes_count: number | null;
  status?: string;
  year: number;
  rating: number;
  scored_by?: number;
  duration?: string;
  genres: string[];
  studios: string[];
  synopsis: string;
  poster: string;
  backdrop: string;
  trailer_youtube_id?: string | null;
  url?: string;
  quality?: string;
  torrent_quality?: string;
  embedded_quality?: string;
}

export interface AnimeSeasonOption {
  id: number;
  seasonNumber: number;
  title: string;
  episodesCount: number | null;
  year: number;
  isCurrent: boolean;
}

export interface AnimeDetailResponse {
  anime: AnimeShow;
  episodes: AnimeEpisode[];
  allTorrents: AnimeTorrent[];
  seasons?: AnimeSeasonOption[];
}

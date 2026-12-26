export interface CastMember {
  name: string;
  character_name?: string;
  url_small_image?: string;
  imdb_code?: string;
}

export interface Torrent {
  hash: string;
  quality?: string;
  type?: string;
  size?: string;
  seeds?: number;
  peers?: number;
  url: string;
  title?: string;
  date_uploaded?: string;
}

export interface Movie {
  id: number;
  imdb_code?: string;
  title?: string;
  title_english: string;
  title_long?: string;
  year: number;
  rating: number;
  runtime?: number;
  genres?: string[];
  summary?: string;
  description_intro?: string;
  description_full?: string;
  language?: string;
  mpa_rating?: string;
  like_count?: number;
  download_count?: number;
  yt_trailer_code?: string;
  date_uploaded?: string;
  background_image?: string;
  background_image_original?: string;
  medium_cover_image?: string;
  large_cover_image: string;
  large_screenshot_image1?: string;
  large_screenshot_image2?: string;
  large_screenshot_image3?: string;
  cast?: CastMember[];
  torrents?: Torrent[];
  quality?: string;
  torrent_quality?: string;
  embedded_quality?: string;
}

export interface StreamStats {
  progress: number;
  downloadSpeed: number;
  numPeers: number;
}

export interface HomeFeedResponse {
  topTen: Movie[];
  trending: Movie[];
  newReleases: Movie[];
}

export interface MovieDetailResponse {
  movie: Movie;
  suggestions: Movie[];
}

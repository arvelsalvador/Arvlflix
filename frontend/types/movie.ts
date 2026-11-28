export interface Torrent {
  hash: string;
  quality?: string;
  size?: string;
  seeds?: number;
  peers?: number;
  url: string;
}

export interface Movie {
  id: number;
  title_english: string;
  year: number;
  rating: number;
  large_cover_image: string;
  torrents?: Torrent[];
}

export interface StreamStats {
  progress: number;
  downloadSpeed: number;
  numPeers: number;
}

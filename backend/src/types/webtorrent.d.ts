declare module 'webtorrent' {
  import type { EventEmitter } from 'node:events';
  import type { Readable } from 'node:stream';

  export interface TorrentFile {
    name: string;
    path: string;
    length: number;
    offset: number;
    type?: string;
    select(): void;
    deselect(): void;
    createReadStream(opts?: { start?: number; end?: number }): Readable;
  }

  export interface Torrent extends EventEmitter {
    infoHash: string;
    ready: boolean;
    done: boolean;
    destroyed?: boolean;
    files: TorrentFile[];
    pieceLength?: number;
    progress: number;
    downloadSpeed: number;
    uploadSpeed: number;
    numPeers: number;
    downloaded: number;
    length: number;
    pieces?: unknown[];
    select(start: number, end: number, priority?: number): void;
    deselect(start: number, end: number, priority?: number): void;
    critical(start: number, end: number): void;
  }

  export interface WebTorrentOptions {
    maxConns?: number;
    [key: string]: unknown;
  }

  export interface AddTorrentOptions {
    announce?: string[];
    [key: string]: unknown;
  }

  export default class WebTorrent extends EventEmitter {
    torrents: Torrent[];
    constructor(opts?: WebTorrentOptions);
    add(torrentId: string | Buffer, opts?: AddTorrentOptions): Torrent;
    get(torrentId: string): Promise<Torrent | null>;
    remove(torrentId: string | Torrent, opts?: { destroyStore?: boolean }, cb?: (err?: Error) => void): Promise<void> | void;
    destroy(cb?: (err?: Error) => void): void;
  }
}

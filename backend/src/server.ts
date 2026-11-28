// backend/server.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import WebTorrent, { type Torrent, type TorrentFile } from 'webtorrent';

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const STREAM_CACHE_DIR = path.join(os.tmpdir(), 'arvlflix-streams');
const IDLE_CLEANUP_MS = 15 * 60 * 1000; // Remove idle streams after 15 minutes of inactivity
const IDLE_CHECK_INTERVAL_MS = 60 * 1000;

// Clear any leftover temp files from a previous unexpected exit
function clearStreamCacheDir(): void {
  try {
    fs.rmSync(STREAM_CACHE_DIR, { recursive: true, force: true });
  } catch (err) {
    console.warn('Could not fully clear stream cache dir:', err);
  }
}

clearStreamCacheDir();
fs.mkdirSync(STREAM_CACHE_DIR, { recursive: true });

const client = new WebTorrent({
  maxConns: 150,
  dht: true,
  lsd: true,
  utp: true,
});

const lastActivityByHash = new Map<string, number>();
const selectedFileByHash = new Map<string, TorrentFile>();

function touchTorrentActivity(infoHash: string): void {
  lastActivityByHash.set(infoHash, Date.now());
}

function removeTorrentAndFiles(torrent: Torrent): void {
  if (!torrent || torrent.destroyed) return;
  lastActivityByHash.delete(torrent.infoHash);
  selectedFileByHash.delete(torrent.infoHash);
  try {
    const maybePromise = client.remove(torrent, { destroyStore: true }, (err) => {
      if (err) {
        console.warn(`Cleanup warning for ${torrent.infoHash}:`, err.message);
      }
    });
    if (maybePromise && typeof maybePromise.catch === 'function') {
      maybePromise.catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (!/No torrent with id/i.test(msg)) {
          console.warn(`Cleanup async warning for ${torrent.infoHash}:`, msg);
        }
      });
    }
  } catch (err) {
    console.warn('Cleanup sync warning:', err instanceof Error ? err.message : err);
  }
}

// Periodically clean up torrents if the browser tab was closed
const idleTimer = setInterval(() => {
  const now = Date.now();
  for (const active of [...client.torrents]) {
    const lastActive = lastActivityByHash.get(active.infoHash) ?? now;
    if (now - lastActive > IDLE_CLEANUP_MS) {
      console.log(`Cleaning up idle torrent: ${active.infoHash}`);
      removeTorrentAndFiles(active);
    }
  }
}, IDLE_CHECK_INTERVAL_MS);
idleTimer.unref();

const VIDEO_EXTENSIONS = /\.(mp4|mkv|webm|mov|avi|m4v)$/i;
const SUBTITLE_EXTENSIONS = /\.(srt|vtt)$/i;
const MAX_SUBTITLE_BYTES = 5 * 1024 * 1024; // 5 MB safety cap for subtitle files
const MAX_CHUNK_SIZE = 2 * 1024 * 1024; // 2 MB chunks for faster startup & snappier seeking
const LOOKAHEAD_BYTES = 12 * 1024 * 1024; // Pre-buffer 12 MB sequentially ahead of the playhead

interface TorrentSubtitleInfo {
  id: string;
  lang: string;
  langLabel: string;
  label: string;
  url: string;
  source: 'torrent';
  releaseName: string;
}

function inferSubtitleLanguage(filePath: string): { lang: string; langLabel: string } {
  const lower = filePath.toLowerCase();
  const patterns: [RegExp, string, string][] = [
    [/\b(eng|english)\b|\.en\.(srt|vtt)$/i, 'en', 'English'],
    [/\b(spa|spanish|espanol|español)\b|\.es\.(srt|vtt)$/i, 'es', 'Spanish'],
    [/\b(fre|fra|french|francais|français)\b|\.fr\.(srt|vtt)$/i, 'fr', 'French'],
    [/\b(ger|deu|german|deutsch)\b|\.de\.(srt|vtt)$/i, 'de', 'German'],
    [/\b(ita|italian|italiano)\b|\.it\.(srt|vtt)$/i, 'it', 'Italian'],
    [/\b(por|pob|portuguese|brazilian)\b|\.pt\.(srt|vtt)$/i, 'pt', 'Portuguese'],
    [/\b(fil|tgl|tagalog|filipino)\b|\.tl\.(srt|vtt)$/i, 'tl', 'Filipino / Tagalog'],
    [/\b(ind|indonesian)\b|\.id\.(srt|vtt)$/i, 'id', 'Indonesian'],
    [/\b(jpn|japanese)\b|\.ja\.(srt|vtt)$/i, 'ja', 'Japanese'],
    [/\b(kor|korean)\b|\.ko\.(srt|vtt)$/i, 'ko', 'Korean'],
    [/\b(chi|zho|chinese)\b|\.zh\.(srt|vtt)$/i, 'zh', 'Chinese'],
    [/\b(ara|arabic)\b|\.ar\.(srt|vtt)$/i, 'ar', 'Arabic'],
    [/\b(hin|hindi)\b|\.hi\.(srt|vtt)$/i, 'hi', 'Hindi'],
    [/\b(rus|russian)\b|\.ru\.(srt|vtt)$/i, 'ru', 'Russian'],
    [/\b(dut|nld|dutch)\b|\.nl\.(srt|vtt)$/i, 'nl', 'Dutch'],
    [/\b(tur|turkish)\b|\.tr\.(srt|vtt)$/i, 'tr', 'Turkish'],
    [/\b(vie|vietnamese)\b|\.vi\.(srt|vtt)$/i, 'vi', 'Vietnamese'],
    [/\b(tha|thai)\b|\.th\.(srt|vtt)$/i, 'th', 'Thai'],
  ];

  for (const [regex, lang, langLabel] of patterns) {
    if (regex.test(lower)) return { lang, langLabel };
  }
  return { lang: 'en', langLabel: 'English' };
}

function listTorrentSubtitles(torrent: Torrent): TorrentSubtitleInfo[] {
  if (!torrent?.files?.length) return [];

  const subs: TorrentSubtitleInfo[] = [];
  torrent.files.forEach((file, index) => {
    if (!SUBTITLE_EXTENSIONS.test(file.name)) return;
    if (file.length <= 0 || file.length > MAX_SUBTITLE_BYTES) return;
    const { lang, langLabel } = inferSubtitleLanguage(file.path || file.name);
    subs.push({
      id: `torrent_${torrent.infoHash}_${index}`,
      lang,
      langLabel,
      label: `${langLabel} (Torrent)`,
      url: `/api/torrent-subtitles/${torrent.infoHash}/${index}`,
      source: 'torrent',
      releaseName: path.basename(file.name),
    });
  });

  // Sort English first so it becomes the default synced track
  subs.sort((a, b) => {
    if (a.lang === 'en' && b.lang !== 'en') return -1;
    if (b.lang === 'en' && a.lang !== 'en') return 1;
    return a.langLabel.localeCompare(b.langLabel);
  });

  return subs;
}

function convertSrtToVtt(input: string): string {
  const normalized = input
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  if (!normalized) return 'WEBVTT\n\n';
  if (/^WEBVTT/i.test(normalized)) return normalized;

  const converted = normalized
    .replace(
      /(\d{1,2}:\d{2}:\d{2}),(\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}),(\d{1,3})/g,
      '$1.$2 --> $3.$4'
    )
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/<\/?font[^>]*>/gi, '');

  return `WEBVTT\n\n${converted}\n`;
}

function readTorrentFileBuffer(
  torrent: Torrent,
  file: TorrentFile,
  timeoutMs = 12_000
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (torrent.pieceLength) {
      const startPiece = Math.floor(file.offset / torrent.pieceLength);
      const endPiece = Math.floor((file.offset + Math.max(1, file.length) - 1) / torrent.pieceLength);
      torrent.select(startPiece, endPiece, 2);
      torrent.critical(startPiece, endPiece);
    } else {
      file.select();
    }

    const chunks: Buffer[] = [];
    const stream = file.createReadStream();
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      stream.destroy();
      reject(new Error('Timed out reading subtitle file from torrent'));
    }, timeoutMs);

    stream.on('data', (chunk: Buffer | Uint8Array) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });

    stream.on('end', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(Buffer.concat(chunks));
    });

    stream.on('error', (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

function getVideoContentType(file: TorrentFile): string {
  if (file.type && file.type.startsWith('video/')) return file.type;
  const ext = path.extname(file.name).toLowerCase();
  switch (ext) {
    case '.mp4':
    case '.m4v':
      return 'video/mp4';
    case '.mkv':
      return 'video/x-matroska';
    case '.webm':
      return 'video/webm';
    case '.mov':
      return 'video/quicktime';
    case '.avi':
      return 'video/x-msvideo';
    default:
      return 'video/mp4';
  }
}

const DEFAULT_TRACKERS: string[] = [
  'http://nyaa.tracker.wf:7777/announce',
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://exodus.desync.com:6969/announce',
  'udp://open.demonii.com:1337/announce',
  'udp://explodie.org:6969/announce',
  'udp://tracker.tiny-vps.com:6969/announce',
  'udp://p4p.arenabg.com:1337/announce',
  'udp://tracker.dler.org:6969/announce',
  'http://tracker.opentrackr.org:1337/announce',
  'http://tracker.openbittorrent.com:80/announce',
  'wss://tracker.openwebtorrent.com',
  'wss://tracker.webtorrent.dev',
  'wss://tracker.btorrent.xyz',
];

client.on('error', (err: Error) => {
  console.error('WebTorrent client error:', err.message);
});

app.use(cors());
app.use(express.json());

/**
 * Extract an episode number from a video filename inside a batch torrent.
 */
function extractEpisodeFromFilename(filename: string): number | null {
  const base = path.basename(filename);
  const patterns = [
    /S\d{1,2}E(\d{1,4})/i,
    /\b(?:EP|Episode)\.?\s*(\d{1,4})\b/i,
    /\s-\s(\d{1,4})(?:\s*v\d)?(?:\s*[\[\(.]|\s|$)/,
    /\bE(\d{2,4})\b/,
  ];
  for (const regex of patterns) {
    const match = regex.exec(base);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > 0 && num < 3000) return num;
    }
  }
  return null;
}

/**
 * Pick the target video file in a torrent:
 * - If episodeNumber is provided and the torrent has multiple video files (batch),
 *   pick the matching episode file.
 * - Otherwise fall back to the largest video file.
 */
function getVideoFile(torrent: Torrent, episodeNumber?: number): TorrentFile | null {
  if (!torrent?.files?.length) return null;

  const videoFiles = torrent.files.filter((file) => VIDEO_EXTENSIONS.test(file.name));
  const candidates = videoFiles.length > 0 ? videoFiles : torrent.files;

  if (typeof episodeNumber === 'number' && episodeNumber > 0 && candidates.length > 1) {
    const exactMatch = candidates.find(
      (file) => extractEpisodeFromFilename(file.name) === episodeNumber
    );
    if (exactMatch) return exactMatch;

    // Fallback: sort video files alphabetically and pick by 1-based index if within range
    const sorted = [...candidates].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (episodeNumber <= sorted.length) {
      return sorted[episodeNumber - 1];
    }
  }

  return candidates.reduce((largest, file) =>
    file.length > largest.length ? file : largest
  );
}

/**
 * Download a .torrent file directly into a Buffer so WebTorrent gets full metadata instantly.
 * Verifies the payload starts with a bencoded dictionary ('d') so HTML error pages fall back cleanly to magnetLink.
 */
async function fetchTorrentBuffer(torrentUrl: string): Promise<Buffer | null> {
  if (!/^https?:\/\//i.test(torrentUrl)) return null;
  try {
    const res = await fetch(torrentUrl, {
      headers: { 'User-Agent': 'ArvlFlix/1.0' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength < 50) return null;
    const buf = Buffer.from(arrayBuf);
    // Valid .torrent files are bencoded dictionaries starting with ASCII 'd' (0x64)
    if (buf[0] !== 0x64) return null;
    return buf;
  } catch {
    return null;
  }
}

/**
 * Configure strict sequential streaming:
 * 1) Deselect ALL files so WebTorrent never wastes bandwidth on random middle pieces.
 * 2) During initial startup, mark ONLY the tight opening (~1.5 MB) and closing (~768 KB, MP4 moov atom)
 *    as critical so the browser gets the very first playable frames as fast as possible.
 *    Once playback requests bytes, the streaming route expands the rolling 12 MB lookahead.
 */
function prioritizeVideoForStreaming(torrent: Torrent, videoFile: TorrentFile): void {
  // Deselect every file first (including videoFile) to prevent random rarest-first downloading
  for (const file of torrent.files) {
    file.deselect();
  }

  const pieceLength = torrent.pieceLength;
  if (!pieceLength) {
    videoFile.select();
    return;
  }

  const startPiece = Math.floor(videoFile.offset / pieceLength);
  const endPiece = Math.floor((videoFile.offset + videoFile.length - 1) / pieceLength);

  // Tight opening ~1.5 MB (header + opening seconds) + tail ~768 KB (MP4 moov atom)
  const criticalHeadEnd = Math.min(
    endPiece,
    startPiece + Math.max(1, Math.ceil((1.5 * 1024 * 1024) / pieceLength))
  );
  const tailStart = Math.max(
    startPiece,
    endPiece - Math.max(1, Math.ceil((768 * 1024) / pieceLength))
  );

  torrent.select(startPiece, criticalHeadEnd, 2);
  torrent.critical(startPiece, criticalHeadEnd);
  if (tailStart > criticalHeadEnd) {
    torrent.select(tailStart, endPiece, 2);
    torrent.critical(tailStart, endPiece);
  }
}

/**
 * Wait for a torrent's metadata to be ready (with a timeout).
 */
function waitForTorrentReady(torrent: Torrent, timeoutMs = 45000): Promise<Torrent> {
  if (torrent.ready && torrent.files.length > 0) {
    return Promise.resolve(torrent);
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for torrent metadata'));
    }, timeoutMs);

    const onReady = () => {
      cleanup();
      resolve(torrent);
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    const cleanup = () => {
      clearTimeout(timer);
      torrent.off('ready', onReady);
      torrent.off('error', onError);
    };

    torrent.once('ready', onReady);
    torrent.once('error', onError);
  });
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', activeTorrents: client.torrents.length });
});

// Live download stats for a torrent
app.get('/api/status/:infoHash', async (req: Request<{ infoHash: string }>, res: Response) => {
  const torrent = await client.get(req.params.infoHash);
  if (!torrent) {
    return res.status(404).json({ error: 'Torrent not found' });
  }

  touchTorrentActivity(torrent.infoHash);

  return res.json({
    infoHash: torrent.infoHash,
    progress: torrent.progress,
    downloadSpeed: torrent.downloadSpeed,
    uploadSpeed: torrent.uploadSpeed,
    numPeers: torrent.numPeers,
    downloaded: torrent.downloaded,
    length: torrent.length,
    done: torrent.done,
  });
});

interface StreamRequestBody {
  magnetLink?: unknown;
  torrentUrl?: unknown;
  episodeNumber?: unknown;
}

/**
 * Shared helper to prepare/pre-warm a torrent and prioritize its opening bytes.
 */
async function prepareTorrentStream(
  magnetLink?: string,
  torrentUrl?: string,
  episodeNumber?: number
): Promise<{ torrent: Torrent; file: TorrentFile }> {
  let addedHere = false;
  let torrent: Torrent | null = null;

  try {
    if (magnetLink) {
      torrent = await client.get(magnetLink);
    }

    // Stop & delete temp files of other active torrents so all bandwidth and disk space stay clean
    for (const active of [...client.torrents]) {
      if (active !== torrent) {
        removeTorrentAndFiles(active);
      }
    }

    if (!torrent) {
      addedHere = true;
      fs.mkdirSync(STREAM_CACHE_DIR, { recursive: true });

      // Prefer downloading the .torrent file directly for instant metadata (<1s)
      const torrentBuffer = torrentUrl ? await fetchTorrentBuffer(torrentUrl) : null;
      const source: string | Buffer = torrentBuffer ?? (magnetLink as string);
      torrent = client.add(source, {
        announce: DEFAULT_TRACKERS,
        path: STREAM_CACHE_DIR,
      });
    }

    await waitForTorrentReady(torrent, 22000);
    touchTorrentActivity(torrent.infoHash);

    const file = getVideoFile(torrent, episodeNumber);
    if (!file) {
      throw new Error('No playable file found in torrent');
    }

    selectedFileByHash.set(torrent.infoHash, file);
    prioritizeVideoForStreaming(torrent, file);
    return { torrent, file };
  } catch (err) {
    if (addedHere && torrent && !torrent.ready) {
      removeTorrentAndFiles(torrent);
    }
    throw err;
  }
}

// API: Pre-warm a torrent in the background when the user opens a watch page
// Connects peers & pre-fetches the opening ~1.5 MB + MP4 header so clicking Play is near-instant
app.post('/api/prefetch', async (req: Request<unknown, unknown, StreamRequestBody>, res: Response) => {
  const { magnetLink, torrentUrl, episodeNumber } = req.body ?? {};
  const parsedEpisode =
    typeof episodeNumber === 'number' && Number.isInteger(episodeNumber) && episodeNumber > 0
      ? episodeNumber
      : undefined;

  if (
    (!magnetLink || typeof magnetLink !== 'string') &&
    (!torrentUrl || typeof torrentUrl !== 'string')
  ) {
    return res.status(400).json({ error: 'No magnet link or torrent URL provided' });
  }

  try {
    const { torrent, file } = await prepareTorrentStream(
      typeof magnetLink === 'string' ? magnetLink : undefined,
      typeof torrentUrl === 'string' ? torrentUrl : undefined,
      parsedEpisode
    );
    console.log(`Pre-warmed: ${file.name} (${torrent.numPeers} peers)`);
    return res.json({
      ok: true,
      infoHash: torrent.infoHash,
      numPeers: torrent.numPeers,
      progress: torrent.progress,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Prefetch failed';
    return res.status(200).json({ ok: false, message });
  }
});

// API: Add a torrent (.torrent URL or magnet link) and get the HTTP stream URL
app.post('/api/stream', async (req: Request<unknown, unknown, StreamRequestBody>, res: Response) => {
  const { magnetLink, torrentUrl, episodeNumber } = req.body ?? {};
  const parsedEpisode =
    typeof episodeNumber === 'number' && Number.isInteger(episodeNumber) && episodeNumber > 0
      ? episodeNumber
      : undefined;

  if (
    (!magnetLink || typeof magnetLink !== 'string') &&
    (!torrentUrl || typeof torrentUrl !== 'string')
  ) {
    return res.status(400).json({ error: 'No magnet link or torrent URL provided' });
  }

  try {
    const { torrent, file } = await prepareTorrentStream(
      typeof magnetLink === 'string' ? magnetLink : undefined,
      typeof torrentUrl === 'string' ? torrentUrl : undefined,
      parsedEpisode
    );

    console.log(`Torrent ready: ${file.name} (${torrent.numPeers} peers)`);

    const streamUrl = `http://localhost:${PORT}/api/video/${torrent.infoHash}`;

    return res.json({
      streamUrl,
      infoHash: torrent.infoHash,
      fileName: file.name,
      fileSize: file.length,
      mimeType: getVideoContentType(file),
      subtitles: listTorrentSubtitles(torrent),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to prepare torrent stream';
    const isNotFound = /No playable file/i.test(message);
    const isTimeout = /timed out/i.test(message);
    console.error('Error preparing stream:', message);
    return res.status(isNotFound ? 404 : isTimeout ? 504 : 500).json({
      error: isTimeout
        ? 'Timed out finding active peers for this stream.'
        : message,
      code: isTimeout ? 'PEER_TIMEOUT' : 'STREAM_ERROR',
    });
  }
});

// API: Serve a bundled .srt / .vtt subtitle file from an active torrent as WebVTT
app.get(
  '/api/torrent-subtitles/:infoHash/:fileIndex',
  async (req: Request<{ infoHash: string; fileIndex: string }>, res: Response) => {
    const { infoHash, fileIndex } = req.params;
    const idx = Number.parseInt(fileIndex, 10);
    const torrent = await client.get(infoHash);

    if (!torrent) {
      return res.status(404).json({ error: 'Torrent not found.' });
    }

    const file = Number.isInteger(idx) && idx >= 0 ? torrent.files[idx] : undefined;
    if (!file || !SUBTITLE_EXTENSIONS.test(file.name) || file.length > MAX_SUBTITLE_BYTES) {
      return res.status(404).json({ error: 'Subtitle file not found in torrent.' });
    }

    touchTorrentActivity(torrent.infoHash);

    try {
      const buf = await readTorrentFileBuffer(torrent, file);
      let rawText: string;
      try {
        rawText = new TextDecoder('utf-8', { fatal: true }).decode(buf);
      } catch {
        rawText = new TextDecoder('windows-1252').decode(buf);
      }
      const vtt = convertSrtToVtt(rawText);
      res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.status(200).send(vtt);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load subtitle';
      return res.status(504).json({ error: message });
    }
  }
);

// API: Stream video bytes with capped HTTP Range chunks for fast startup & seeking
app.get('/api/video/:infoHash', async (req: Request<{ infoHash: string }>, res: Response) => {
  const { infoHash } = req.params;
  const torrent = await client.get(infoHash);

  if (!torrent) {
    return res.status(404).json({ error: 'Torrent not found. Call POST /api/stream first.' });
  }

  touchTorrentActivity(torrent.infoHash);

  const file = selectedFileByHash.get(torrent.infoHash) ?? getVideoFile(torrent);
  if (!file) {
    return res.status(404).json({ error: 'No playable file found in torrent' });
  }

  const fileSize = file.length;
  const contentType = getVideoContentType(file);
  const range = req.headers.range;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }

    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const requestedEnd = match[2]
      ? Math.min(Number.parseInt(match[2], 10), fileSize - 1)
      : Math.min(start + MAX_CHUNK_SIZE - 1, fileSize - 1);

    if (
      Number.isNaN(start) ||
      Number.isNaN(requestedEnd) ||
      start > requestedEnd ||
      start >= fileSize
    ) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }

    // Prioritize the exact pieces needed for this seek/buffer window + sequential lookahead
    if (torrent.pieceLength) {
      const fileEndPiece = Math.floor((file.offset + fileSize - 1) / torrent.pieceLength);
      const pStart = Math.floor((file.offset + start) / torrent.pieceLength);
      const pEnd = Math.floor((file.offset + requestedEnd) / torrent.pieceLength);
      const lookaheadEnd = Math.min(
        fileEndPiece,
        pEnd + Math.ceil(LOOKAHEAD_BYTES / torrent.pieceLength)
      );
      torrent.select(pStart, lookaheadEnd, 1);
      torrent.critical(pStart, pEnd);
    }

    const chunkSize = requestedEnd - start + 1;

    res.writeHead(206, {
      'Access-Control-Allow-Origin': '*',
      'Content-Range': `bytes ${start}-${requestedEnd}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });

    const stream = file.createReadStream({ start, end: requestedEnd });
    stream.on('error', (err: Error) => {
      if (req.destroyed || res.destroyed || err.message === 'Writable stream closed') return;
      console.error('Stream error:', err.message);
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    req.on('close', () => stream.destroy());
    stream.pipe(res);
  } else {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Accept-Ranges': 'bytes',
      'Content-Length': fileSize,
      'Content-Type': contentType,
    });

    const stream = file.createReadStream();
    stream.on('error', (err: Error) => {
      if (req.destroyed || res.destroyed || err.message === 'Writable stream closed') return;
      console.error('Stream error:', err.message);
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    req.on('close', () => stream.destroy());
    stream.pipe(res);
  }
});

const server = app.listen(PORT, () => {
  console.log(`ArvlFlix Backend running on http://localhost:${PORT}`);
});

function shutdown(): void {
  console.log('Shutting down ArvlFlix backend & cleaning temp stream cache...');
  clearInterval(idleTimer);
  server.close(() => {
    for (const active of [...client.torrents]) {
      removeTorrentAndFiles(active);
    }
    client.destroy(() => {
      clearStreamCacheDir();
      process.exit(0);
    });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Keep the streaming backend alive if a single peer/tracker rejects unexpectedly
process.on('unhandledRejection', (reason: unknown) => {
  console.error('Unhandled rejection in backend:', reason);
});
process.on('uncaughtException', (err: Error) => {
  console.error('Uncaught exception in backend:', err.message);
});

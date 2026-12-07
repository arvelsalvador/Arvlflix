// backend/server.ts
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Transform } from 'node:stream';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import WebTorrent, { type Torrent, type TorrentFile } from 'webtorrent';
import {
  ALLOWED_CORS_ORIGINS,
  isSafePublicHttpUrlResolved,
  resolveAllowedCorsOrigin,
} from './netSafety.js';
import {
  SharedTranscodeManager,
  createLiveFileReadStream,
  type SharedTranscodeJob,
} from './sharedTranscode.js';
import {
  ActiveFileRegistry,
  PieceWindowRegistry,
  computeDirectorySizeBytesAsync,
  createRateLimiter,
  isPieceInRanges,
  planIdleEvictions,
  type PieceRange,
} from './streamConcurrency.js';
import { reportsRouter } from './reports/router.js';
import { hlsProxyRouter } from './sports/hlsProxy.js';
import { sportsRouter } from './sports/router.js';
import { startSportsScheduler } from './sports/scheduler.js';

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 3001;
const STREAM_CACHE_DIR = path.join(os.tmpdir(), 'arvlflix-streams');
const DEFAULT_IDLE_CLEANUP_MS = 45 * 60 * 1000; // Remove idle streams after 45 minutes of inactivity
const IDLE_CLEANUP_MS = Math.max(
  60 * 1000,
  Number(process.env.IDLE_CLEANUP_MS) || DEFAULT_IDLE_CLEANUP_MS
);
const IDLE_CHECK_INTERVAL_MS = 60 * 1000;
const DEFAULT_MAX_ACTIVE_TORRENTS = 24;
const MAX_ACTIVE_TORRENTS = Math.max(
  1,
  Number(process.env.MAX_ACTIVE_TORRENTS) || DEFAULT_MAX_ACTIVE_TORRENTS
);
const DEFAULT_MAX_CONCURRENT_VIEWERS = 200;
const MAX_CONCURRENT_VIEWERS = Math.max(
  0,
  process.env.MAX_CONCURRENT_VIEWERS !== undefined
    ? Number(process.env.MAX_CONCURRENT_VIEWERS)
    : DEFAULT_MAX_CONCURRENT_VIEWERS
);
const DEFAULT_MAX_CACHE_GB = 40;
const MAX_CACHE_BYTES =
  Math.max(1, Number(process.env.MAX_CACHE_GB) || DEFAULT_MAX_CACHE_GB) * 1024 * 1024 * 1024;
const DEFAULT_MAX_CONCURRENT_FFMPEG = Math.max(2, Math.min(8, os.cpus().length || 2));
const MAX_CONCURRENT_FFMPEG = Math.max(
  1,
  Number(process.env.MAX_CONCURRENT_FFMPEG) || DEFAULT_MAX_CONCURRENT_FFMPEG
);
const WEBTORRENT_MAX_CONNS = Math.max(
  100,
  Number(process.env.WEBTORRENT_MAX_CONNS) || 600
);
const DEFAULT_WEBTORRENT_UPLOAD_LIMIT = 512 * 1024; // 512 KB/s total so seeding never steals HTTP viewer upload bandwidth
const WEBTORRENT_UPLOAD_LIMIT =
  process.env.WEBTORRENT_UPLOAD_LIMIT !== undefined
    ? Number(process.env.WEBTORRENT_UPLOAD_LIMIT)
    : DEFAULT_WEBTORRENT_UPLOAD_LIMIT;
const WEBTORRENT_DOWNLOAD_LIMIT =
  process.env.WEBTORRENT_DOWNLOAD_LIMIT !== undefined
    ? Number(process.env.WEBTORRENT_DOWNLOAD_LIMIT)
    : -1;
const PREFETCH_DISABLE_VIEWERS = Math.max(
  1,
  Number(process.env.PREFETCH_DISABLE_VIEWERS) || 8
);
const MAX_PREFETCH_TORRENTS = Math.max(
  1,
  Number(process.env.MAX_PREFETCH_TORRENTS) || 2
);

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
  maxConns: WEBTORRENT_MAX_CONNS,
  downloadLimit: WEBTORRENT_DOWNLOAD_LIMIT,
  uploadLimit: WEBTORRENT_UPLOAD_LIMIT,
  dht: true,
  lsd: true,
  // Disable uTP so Node immediately opens fast kernel TCP sockets instead of
  // spending 4x UDP connect timeouts (~45s) per peer before falling back to TCP.
  utp: false,
  webSeeds: true,
});

const lastActivityByHash = new Map<string, number>();
const activeFiles = new ActiveFileRegistry();
const pieceWindows = new PieceWindowRegistry();
const transcodeManager = new SharedTranscodeManager({
  cacheDir: STREAM_CACHE_DIR,
  maxConcurrent: MAX_CONCURRENT_FFMPEG,
});
const streamRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: Math.max(1, Number(process.env.STREAM_RATE_LIMIT_PER_MIN) || 20),
});
const prefetchRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: Math.max(1, Number(process.env.PREFETCH_RATE_LIMIT_PER_MIN) || 10),
});
const boostedUntilByHash = new Map<string, number>();
const prefetchedOnlyHashes = new Set<string>();
const INTERNAL_RAW_TOKEN = crypto.randomBytes(24).toString('hex');
let nextViewerLeaseSeq = 1;

function buildInternalRawVideoUrl(infoHash: string, fileIndex: number): string {
  return `http://127.0.0.1:${PORT}/api/video/${infoHash}?fileIndex=${fileIndex}&raw=1&rawToken=${INTERNAL_RAW_TOKEN}`;
}

const CACHE_SIZE_TTL_MS = 20_000;
let cachedStreamCacheBytes = 0;
let cachedStreamCacheAt = 0;
let cacheSizeInFlight: Promise<number> | null = null;

async function getCachedStreamCacheBytes(force = false): Promise<number> {
  const now = Date.now();
  if (!force && cachedStreamCacheAt > 0 && now - cachedStreamCacheAt < CACHE_SIZE_TTL_MS) {
    return cachedStreamCacheBytes;
  }
  if (cacheSizeInFlight) return cacheSizeInFlight;
  cacheSizeInFlight = computeDirectorySizeBytesAsync(STREAM_CACHE_DIR)
    .then((bytes) => {
      cachedStreamCacheBytes = bytes;
      cachedStreamCacheAt = Date.now();
      return bytes;
    })
    .finally(() => {
      cacheSizeInFlight = null;
    });
  return cacheSizeInFlight;
}

interface MediaProbeResult {
  audioCodec: string | null;
  videoCodec: string | null;
  audioStreamIndex: number;
  durationSeconds: number | null;
  needsAudioTranscode: boolean;
  needsVideoTranscode: boolean;
}

interface FfprobeStream {
  index?: number;
  codec_type?: string;
  codec_name?: string;
  channels?: number;
  duration?: string;
  disposition?: {
    default?: number;
    comment?: number;
    hearing_impaired?: number;
    visual_impaired?: number;
  };
  tags?: {
    language?: string;
    title?: string;
    LANGUAGE?: string;
    TITLE?: string;
    DURATION?: string;
    duration?: string;
  };
}

interface FfprobeOutput {
  format?: {
    duration?: string;
  };
  streams?: FfprobeStream[];
}

// Audio & video codecs reliably decoded natively by modern browsers inside <video>
const BROWSER_SAFE_AUDIO_CODECS = new Set(['aac', 'mp3', 'opus', 'vorbis']);
const BROWSER_SAFE_VIDEO_CODECS = new Set(['h264', 'hevc', 'av1', 'vp8', 'vp9']);
// Fallback filename/release-title check when ffprobe cannot run
const UNSUPPORTED_AUDIO_FILENAME_RE =
  /(?:^|[\s._\-[({])(ac-?3|e-?ac-?3|ddp\s*[257]?\.?[01]?|dd\s*[257]\.?[01]|dd\+|dts(?:-?hd|-?ma|-?x)?|truehd|atmos|flac|pcm|mp2|wma)(?:$|[\s._\])}-])/i;

const mediaProbeCache = new Map<string, MediaProbeResult>();
const mediaProbeInFlight = new Map<string, Promise<MediaProbeResult>>();
const mkvRemuxFailedKeys = new Set<string>();
const ENABLE_MKV_MP4_REMUX = process.env.ENABLE_MKV_MP4_REMUX !== 'false';
const MKV_REMUX_START_TIMEOUT_MS = Math.max(
  2_000,
  Number(process.env.MKV_REMUX_START_TIMEOUT_MS) || 10_000
);
const PREFER_MP4_FILES = process.env.PREFER_MP4_FILES !== 'false';
const MKV_EXTENSION_RE = /\.mkv$/i;
const MP4_REMUX_UNSAFE_VIDEO_CODECS = new Set(['vp8', 'vp9']);
const MP4_REMUX_UNSAFE_AUDIO_CODECS = new Set(['vorbis']);

function checkBinaryAvailable(bin: string): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(bin, ['-version'], { timeout: 4000 }, (err) => {
      resolve(!err);
    });
  });
}

const ffmpegAvailablePromise = checkBinaryAvailable('ffmpeg');
const ffprobeAvailablePromise = checkBinaryAvailable('ffprobe');

function clearProbeCacheForHash(infoHash: string): void {
  const prefix = `${infoHash}:`;
  for (const key of mediaProbeCache.keys()) {
    if (key.startsWith(prefix)) mediaProbeCache.delete(key);
  }
  for (const key of mediaProbeInFlight.keys()) {
    if (key.startsWith(prefix)) mediaProbeInFlight.delete(key);
  }
  for (const key of mkvRemuxFailedKeys) {
    if (key.startsWith(prefix)) mkvRemuxFailedKeys.delete(key);
  }
}

function shouldRemuxMkvToMp4(
  infoHash: string,
  file: TorrentFile,
  probe: MediaProbeResult,
  hasFfmpeg: boolean
): boolean {
  if (!ENABLE_MKV_MP4_REMUX || !hasFfmpeg || probe.needsAudioTranscode) {
    return false;
  }
  if (!MKV_EXTENSION_RE.test(file.name)) return false;
  if (mkvRemuxFailedKeys.has(`${infoHash}:${file.path}`)) return false;
  if (probe.videoCodec && MP4_REMUX_UNSAFE_VIDEO_CODECS.has(probe.videoCodec)) return false;
  if (probe.audioCodec && MP4_REMUX_UNSAFE_AUDIO_CODECS.has(probe.audioCodec)) return false;
  return true;
}

function touchTorrentActivity(infoHash: string): void {
  lastActivityByHash.set(infoHash, Date.now());
}

function trackActiveStream(infoHash: string, fileIndex: number, res: Response): () => void {
  const releaseViewer = activeFiles.acquireViewer(infoHash, fileIndex);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    releaseViewer();
    touchTorrentActivity(infoHash);
  };
  res.once('close', release);
  res.once('finish', release);
  return release;
}

function sendServerBusy(res: Response, message = 'Streaming server is at capacity right now.'): Response {
  res.setHeader('Retry-After', '15');
  return res.status(503).json({
    error: message,
    code: 'SERVER_BUSY',
    retryAfterSec: 15,
  });
}

function getClientIp(req: { ip?: string; socket?: { remoteAddress?: string } }): string {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * Evict least-recently-used IDLE torrents when the pool reaches MAX_ACTIVE_TORRENTS
 * or disk usage exceeds MAX_CACHE_BYTES. Never evicts torrents with active viewers.
 */
async function ensureTorrentCapacity(excludeHash?: string, neededSlots = 1): Promise<boolean> {
  const activeList = client.torrents.filter((t) => !t.destroyed);
  const currentCacheBytes = await getCachedStreamCacheBytes();

  const candidates = activeList.map((t) => ({
    infoHash: t.infoHash,
    viewers: Math.max(
      activeFiles.getActiveViewerCount(t.infoHash),
      transcodeManager.getActiveViewersForHash(t.infoHash)
    ),
    lastActivityAt: lastActivityByHash.get(t.infoHash) ?? 0,
    isPrefetchOnly: prefetchedOnlyHashes.has(t.infoHash),
    sizeBytes: t.downloaded || 0,
  }));

  const plan = planIdleEvictions(candidates, {
    excludeHash,
    maxActiveTorrents: MAX_ACTIVE_TORRENTS,
    currentActiveTorrents: activeList.length,
    neededSlots,
    currentCacheBytes,
    maxCacheBytes: MAX_CACHE_BYTES,
  });

  if (plan.evictHashes.length > 0) {
    const byHash = new Map(activeList.map((t) => [t.infoHash, t]));
    for (const hash of plan.evictHashes) {
      const target = byHash.get(hash);
      if (target) {
        console.log(
          `Evicting idle torrent ${target.infoHash} to stay within capacity (${MAX_ACTIVE_TORRENTS} slots / ${Math.round(MAX_CACHE_BYTES / (1024 * 1024 * 1024))} GB cache)`
        );
        removeTorrentAndFiles(target);
      }
    }
  }

  return plan.hasCapacity;
}

function removeTorrentAndFiles(torrent: Torrent): void {
  if (!torrent || torrent.destroyed) return;
  lastActivityByHash.delete(torrent.infoHash);
  activeFiles.clearHash(torrent.infoHash);
  pieceWindows.clearHash(torrent.infoHash);
  transcodeManager.cleanupForHash(torrent.infoHash);
  boostedUntilByHash.delete(torrent.infoHash);
  prefetchedOnlyHashes.delete(torrent.infoHash);
  clearProbeCacheForHash(torrent.infoHash);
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

// Periodically clean up idle torrents & trim disk cache (never evict a torrent with active viewers)
const idleTimer = setInterval(() => {
  const now = Date.now();
  pieceWindows.pruneExpired(now);
  for (const active of [...client.torrents]) {
    const viewers = Math.max(
      activeFiles.getActiveViewerCount(active.infoHash),
      transcodeManager.getActiveViewersForHash(active.infoHash)
    );
    if (viewers > 0) {
      touchTorrentActivity(active.infoHash);
      continue;
    }
    const lastActive = lastActivityByHash.get(active.infoHash) ?? now;
    if (now - lastActive > IDLE_CLEANUP_MS) {
      console.log(`Cleaning up idle torrent: ${active.infoHash}`);
      removeTorrentAndFiles(active);
    }
  }
  void ensureTorrentCapacity(undefined, 0);
}, IDLE_CHECK_INTERVAL_MS);
idleTimer.unref();

const VIDEO_EXTENSIONS = /\.(mp4|mkv|webm|mov|avi|m4v)$/i;
const MP4_LIKE_EXTENSIONS = /\.(mp4|m4v|mov)$/i;
const SUBTITLE_EXTENSIONS = /\.(srt|vtt)$/i;
const MAX_SUBTITLE_BYTES = 5 * 1024 * 1024; // 5 MB safety cap for subtitle files
const CRITICAL_WINDOW_BYTES = 4 * 1024 * 1024; // 4 MB immediate critical window at playhead/seek
const MAX_RANGE_CHUNK_BYTES = 8 * 1024 * 1024; // Cap browser 206 chunks to 8 MB so cloud proxies never time out idle streams
const DEFAULT_LOOKAHEAD_MB = 96; // Default lookahead window in MB (64-128 MB target)
const LOOKAHEAD_BYTES =
  Math.max(32, Number(process.env.LOOKAHEAD_MB) || DEFAULT_LOOKAHEAD_MB) * 1024 * 1024;
const DEFAULT_BOOST_LOOKAHEAD_MB = 192; // Temporary boosted lookahead window in MB
const BOOST_LOOKAHEAD_BYTES =
  Math.max(
    LOOKAHEAD_BYTES / (1024 * 1024),
    Number(process.env.BOOST_LOOKAHEAD_MB) || DEFAULT_BOOST_LOOKAHEAD_MB
  ) *
  1024 *
  1024;
const BOOST_DURATION_MS = Math.max(
  10_000,
  Number(process.env.BOOST_DURATION_MS) || 60 * 1000
);

function getEffectiveLookaheadBytes(infoHash: string): number {
  const boostedUntil = boostedUntilByHash.get(infoHash);
  if (boostedUntil && boostedUntil > Date.now()) {
    return BOOST_LOOKAHEAD_BYTES;
  }
  if (boostedUntil) {
    boostedUntilByHash.delete(infoHash);
  }
  return LOOKAHEAD_BYTES;
}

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

function listTorrentSubtitles(torrent: Torrent, targetVideo?: TorrentFile): TorrentSubtitleInfo[] {
  if (!torrent?.files?.length) return [];

  const targetStem = targetVideo
    ? path.basename(targetVideo.name, path.extname(targetVideo.name)).toLowerCase()
    : '';
  const targetEpTag = targetVideo ? extractSeasonEpisodeTag(targetVideo.path || targetVideo.name) : null;

  const hasMultipleVideos =
    torrent.files.filter((f) => VIDEO_EXTENSIONS.test(f.name)).length > 1;
  const allSubs: Array<TorrentSubtitleInfo & { matchesTarget: boolean }> = [];
  torrent.files.forEach((file, index) => {
    if (!SUBTITLE_EXTENSIONS.test(file.name)) return;
    if (file.length <= 0 || file.length > MAX_SUBTITLE_BYTES) return;
    const subPath = file.path || file.name;
    const subBaseLower = path.basename(file.name, path.extname(file.name)).toLowerCase();
    const subEpTag = extractSeasonEpisodeTag(subPath);

    let matchesTarget = true;
    if (targetEpTag && subEpTag) {
      matchesTarget =
        subEpTag.episode === targetEpTag.episode &&
        (targetEpTag.season === null || subEpTag.season === null || subEpTag.season === targetEpTag.season);
    } else if (targetStem && hasMultipleVideos) {
      matchesTarget = subBaseLower.startsWith(targetStem) || targetStem.startsWith(subBaseLower);
    }

    const { lang, langLabel } = inferSubtitleLanguage(subPath);
    allSubs.push({
      id: `torrent_${torrent.infoHash}_${index}`,
      lang,
      langLabel,
      label: `${langLabel} (Torrent)`,
      url: `/api/torrent-subtitles/${torrent.infoHash}/${index}`,
      source: 'torrent',
      releaseName: path.basename(file.name),
      matchesTarget,
    });
  });

  const matchedOnly = allSubs.filter((s) => s.matchesTarget);
  const subs = (matchedOnly.length > 0 ? matchedOnly : allSubs).map(
    ({ matchesTarget: _m, ...rest }) => rest
  );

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

function resetCriticalOutsideRanges(torrent: Torrent, keepRanges: PieceRange[]): void {
  const crit = torrent._critical;
  if (!Array.isArray(crit)) return;
  for (let i = 0; i < crit.length; i++) {
    if (crit[i] && !isPieceInRanges(i, keepRanges)) {
      crit[i] = false;
    }
  }
}

function selectSequentialLookahead(
  torrent: Torrent,
  file: TorrentFile,
  byteOffset: number,
  leaseId: string,
  criticalBytes = CRITICAL_WINDOW_BYTES
): void {
  if (!torrent.pieceLength) return;
  const pieceLength = torrent.pieceLength;
  const fileSize = file.length;
  const fileStartPiece = Math.floor(file.offset / pieceLength);
  const fileEndPiece = Math.floor((file.offset + fileSize - 1) / pieceLength);

  const clampedStart = Math.max(0, Math.min(byteOffset, fileSize - 1));
  const criticalEndByte = Math.min(clampedStart + criticalBytes - 1, fileSize - 1);
  const pStart = Math.floor((file.offset + clampedStart) / pieceLength);
  const pEnd = Math.min(
    fileEndPiece,
    Math.floor((file.offset + criticalEndByte) / pieceLength)
  );
  const effectiveLookaheadBytes = getEffectiveLookaheadBytes(torrent.infoHash);
  const lookaheadEnd = Math.min(
    fileEndPiece,
    pEnd + Math.ceil(effectiveLookaheadBytes / pieceLength)
  );

  // If the browser or ffprobe is only probing the last ~2 MB (MP4 moov / MKV Cues),
  // prioritize the tail immediately WITHOUT dropping any active viewer's playhead window.
  if (fileSize > 8 * 1024 * 1024 && clampedStart >= fileSize - 2 * 1024 * 1024) {
    torrent.select(pStart, fileEndPiece, 3);
    torrent.critical(pStart, fileEndPiece);
    return;
  }

  const { nextCritical, droppedLookahead } = pieceWindows.upsertLease(torrent.infoHash, leaseId, {
    start: pStart,
    end: lookaheadEnd,
    criticalStart: pStart,
    criticalEnd: pEnd,
  });

  // Drop only exclusive piece ranges no longer needed by ANY active viewer,
  // restoring base priority 0 for pieces inside this file so sequential download keeps flowing.
  for (const dropped of droppedLookahead) {
    torrent.deselect(dropped.start, dropped.end);
    const overlapStart = Math.max(dropped.start, fileStartPiece);
    const overlapEnd = Math.min(dropped.end, fileEndPiece);
    if (overlapStart <= overlapEnd) {
      torrent.select(overlapStart, overlapEnd, 0);
    }
  }

  resetCriticalOutsideRanges(torrent, nextCritical);
  torrent.select(pStart, lookaheadEnd, 2);
  torrent.critical(pStart, pEnd);
}

function releaseViewerPieceLease(torrent: Torrent, file: TorrentFile, leaseId: string): void {
  if (!torrent || torrent.destroyed || !torrent.pieceLength) return;
  const pieceLength = torrent.pieceLength;
  const fileStartPiece = Math.floor(file.offset / pieceLength);
  const fileEndPiece = Math.floor((file.offset + Math.max(1, file.length) - 1) / pieceLength);
  const { nextCritical, droppedLookahead } = pieceWindows.removeLease(torrent.infoHash, leaseId);

  for (const dropped of droppedLookahead) {
    torrent.deselect(dropped.start, dropped.end);
    const overlapStart = Math.max(dropped.start, fileStartPiece);
    const overlapEnd = Math.min(dropped.end, fileEndPiece);
    if (overlapStart <= overlapEnd) {
      torrent.select(overlapStart, overlapEnd, 0);
    }
  }
  resetCriticalOutsideRanges(torrent, nextCritical);
}

/**
 * Wait until the opening piece (and tail piece for MP4 moov atoms) of the video file
 * is verified in the store, bounded by timeoutMs so slow swarms never hang indefinitely.
 */
function waitForOpeningPieces(
  torrent: Torrent,
  file: TorrentFile,
  timeoutMs = 8_000
): Promise<boolean> {
  const pieceLength = torrent.pieceLength;
  if (!pieceLength || !torrent.bitfield) return Promise.resolve(false);

  const startPiece = Math.floor(file.offset / pieceLength);
  const endPiece = Math.floor((file.offset + Math.max(1, file.length) - 1) / pieceLength);
  const needsTail = MP4_LIKE_EXTENSIONS.test(file.name) && endPiece > startPiece;

  const isReady = (): boolean => {
    if (!torrent.bitfield?.get(startPiece)) return false;
    if (needsTail && !torrent.bitfield.get(endPiece)) return false;
    return true;
  };

  if (isReady()) return Promise.resolve(true);

  return new Promise((resolve) => {
    let settled = false;
    let headVerifiedTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (headVerifiedTimer) clearTimeout(headVerifiedTimer);
      torrent.off('verified', onVerified);
      torrent.off('close', onClose);
      resolve(ready);
    };

    const onVerified = () => {
      if (isReady()) {
        finish(true);
        return;
      }
      // For faststart MP4s, once piece 0 is verified don't wait more than 1.5s extra for the tail piece
      if (needsTail && torrent.bitfield?.get(startPiece) && !headVerifiedTimer) {
        headVerifiedTimer = setTimeout(() => finish(true), 1_500);
      }
    };

    const onClose = () => finish(false);
    const timer = setTimeout(() => finish(Boolean(torrent.bitfield?.get(startPiece))), timeoutMs);

    torrent.on('verified', onVerified);
    torrent.once('close', onClose);
  });
}

function pickPreferredAudioStreamIndex(audioStreams: FfprobeStream[]): number {
  if (audioStreams.length <= 1) return 0;

  const scoreStream = (stream: FfprobeStream, idx: number): number => {
    const lang = (stream.tags?.language ?? stream.tags?.LANGUAGE ?? '').trim().toLowerCase();
    const title = (stream.tags?.title ?? stream.tags?.TITLE ?? '').trim().toLowerCase();
    const isCommentary =
      stream.disposition?.comment === 1 ||
      stream.disposition?.visual_impaired === 1 ||
      /\b(commentary|descriptive|director|isolated)\b/i.test(title);

    let score = 0;
    if (/^en(g|glish)?$/i.test(lang) || /\benglish\b/i.test(title)) {
      score += 100;
    } else if (!lang || lang === 'und') {
      score += 35;
    }

    if (stream.disposition?.default === 1) score += 15;
    if (BROWSER_SAFE_AUDIO_CODECS.has((stream.codec_name ?? '').toLowerCase())) score += 10;
    if (isCommentary) score -= 80;
    score -= idx; // Tie-break to earlier track
    return score;
  };

  let bestIdx = 0;
  let bestScore = -Infinity;
  audioStreams.forEach((s, idx) => {
    const sc = scoreStream(s, idx);
    if (sc > bestScore) {
      bestScore = sc;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

function parseTimestampDuration(raw?: string): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const numeric = Number.parseFloat(trimmed);
  if (/^\d+(?:\.\d+)?$/.test(trimmed) && Number.isFinite(numeric) && numeric > 0) {
    return numeric;
  }
  const hms = /^(\d{1,3}):(\d{2}):(\d{2}(?:\.\d+)?)$/.exec(trimmed);
  if (hms) {
    const secs =
      Number.parseInt(hms[1], 10) * 3600 +
      Number.parseInt(hms[2], 10) * 60 +
      Number.parseFloat(hms[3]);
    if (Number.isFinite(secs) && secs > 0) return secs;
  }
  return null;
}

function extractDurationSeconds(parsed: FfprobeOutput, videoStream?: FfprobeStream): number | null {
  return (
    parseTimestampDuration(parsed.format?.duration) ??
    parseTimestampDuration(videoStream?.duration) ??
    parseTimestampDuration(videoStream?.tags?.DURATION ?? videoStream?.tags?.duration)
  );
}

/**
 * Patch the initial ftyp+moov boxes of a fragmented MP4 stream with the real duration
 * read from ffprobe metadata (mvhd, tkhd, mdhd, and 64-bit mvex/mehd) so browsers display
 * the true total episode/movie length instead of only the fragments received so far.
 */
function patchFmp4MoovDuration(buf: Buffer, durationSec: number): Buffer {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return buf;
  let off = 0;
  while (off + 8 <= buf.length) {
    const boxSize = buf.readUInt32BE(off);
    if (boxSize < 8 || off + boxSize > buf.length) return buf;
    const boxType = buf.toString('ascii', off + 4, off + 8);
    if (boxType === 'moov') {
      const moovStart = off;
      const moovEnd = off + boxSize;
      const out = Buffer.from(buf);
      let mvhdTimescale = 0;
      let mvexStart = -1;
      let mvexSize = 0;

      const walk = (start: number, end: number): void => {
        let p = start;
        while (p + 8 <= end) {
          const s = out.readUInt32BE(p);
          if (s < 8 || p + s > end) break;
          const t = out.toString('ascii', p + 4, p + 8);
          if (t === 'mvhd') {
            const ver = out[p + 8];
            mvhdTimescale = ver === 1 ? out.readUInt32BE(p + 28) : out.readUInt32BE(p + 20);
            const ticks = BigInt(Math.round(durationSec * mvhdTimescale));
            if (ver === 1) out.writeBigUInt64BE(ticks, p + 32);
            else if (ticks <= 0xffffffffn) out.writeUInt32BE(Number(ticks), p + 24);
          } else if (t === 'tkhd' && mvhdTimescale > 0) {
            const ver = out[p + 8];
            const ticks = BigInt(Math.round(durationSec * mvhdTimescale));
            if (ver === 1) out.writeBigUInt64BE(ticks, p + 36);
            else if (ticks <= 0xffffffffn) out.writeUInt32BE(Number(ticks), p + 28);
          } else if (t === 'mdhd') {
            const ver = out[p + 8];
            const ts = ver === 1 ? out.readUInt32BE(p + 28) : out.readUInt32BE(p + 20);
            if (ts > 0) {
              const ticks = BigInt(Math.round(durationSec * ts));
              if (ver === 1) out.writeBigUInt64BE(ticks, p + 32);
              else if (ticks <= 0xffffffffn) out.writeUInt32BE(Number(ticks), p + 24);
            }
          } else if (t === 'mvex') {
            mvexStart = p;
            mvexSize = s;
          } else if (t === 'trak' || t === 'mdia') {
            walk(p + 8, p + s);
          }
          p += s;
        }
      };

      walk(moovStart + 8, moovEnd);
      if (!mvhdTimescale || mvexStart < 0) return out;

      const totalTicks = BigInt(Math.round(durationSec * mvhdTimescale));
      const mehd = Buffer.alloc(20);
      mehd.writeUInt32BE(20, 0);
      mehd.write('mehd', 4, 'ascii');
      mehd[8] = 1; // version 1 (64-bit fragment_duration)
      mehd.writeBigUInt64BE(totalTicks, 12);

      const insertAt = mvexStart + 8;
      out.writeUInt32BE(boxSize + 20, moovStart);
      out.writeUInt32BE(mvexSize + 20, mvexStart);
      return Buffer.concat([out.subarray(0, insertAt), mehd, out.subarray(insertAt)]);
    }
    off += boxSize;
  }
  return buf;
}

function createFmp4DurationPatcher(durationSeconds: number): Transform {
  let headerPatched = false;
  let buffered: Buffer = Buffer.alloc(0);

  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      if (headerPatched) {
        callback(null, chunk);
        return;
      }

      buffered = buffered.length > 0 ? Buffer.concat([buffered, chunk]) : chunk;

      // Check whether we have received the complete ftyp + moov boxes (typically ~1.2 KB)
      let off = 0;
      let hasCompleteMoov = false;
      while (off + 8 <= buffered.length) {
        const boxSize = buffered.readUInt32BE(off);
        if (boxSize < 8) {
          headerPatched = true;
          callback(null, buffered);
          buffered = Buffer.alloc(0);
          return;
        }
        if (off + boxSize > buffered.length) {
          // Wait for more bytes unless header exceeds a safe cap
          if (buffered.length > 256 * 1024) {
            headerPatched = true;
            callback(null, buffered);
            buffered = Buffer.alloc(0);
          } else {
            callback();
          }
          return;
        }
        const boxType = buffered.toString('ascii', off + 4, off + 8);
        if (boxType === 'moov') {
          hasCompleteMoov = true;
          break;
        }
        off += boxSize;
      }

      if (hasCompleteMoov) {
        headerPatched = true;
        const patched = patchFmp4MoovDuration(buffered, durationSeconds);
        buffered = Buffer.alloc(0);
        callback(null, patched);
        return;
      }

      if (buffered.length > 256 * 1024) {
        headerPatched = true;
        const out = buffered;
        buffered = Buffer.alloc(0);
        callback(null, out);
        return;
      }

      callback();
    },
    flush(callback) {
      if (!headerPatched && buffered.length > 0) {
        const out = patchFmp4MoovDuration(buffered, durationSeconds);
        buffered = Buffer.alloc(0);
        callback(null, out);
        return;
      }
      callback();
    },
  });
}

async function probeTorrentMedia(
  torrent: Torrent,
  file: TorrentFile,
  fileIndex: number
): Promise<MediaProbeResult> {
  const infoHash = torrent.infoHash;
  const cacheKey = `${infoHash}:${file.path || file.name}`;
  const cached = mediaProbeCache.get(cacheKey);
  if (cached) return cached;

  const existing = mediaProbeInFlight.get(cacheKey);
  if (existing) return existing;

  const combinedName = `${torrent.name ?? ''} ${file.path ?? ''} ${file.name}`;
  const isHevcByName = /\b(x265|h[\s._-]?265|hevc)\b/i.test(combinedName);
  const fallbackResult: MediaProbeResult = {
    audioCodec: null,
    videoCodec: isHevcByName ? 'hevc' : null,
    audioStreamIndex: 0,
    durationSeconds: null,
    needsAudioTranscode: UNSUPPORTED_AUDIO_FILENAME_RE.test(combinedName),
    needsVideoTranscode: /\.avi$/i.test(file.name),
  };

  const probePromise = (async (): Promise<MediaProbeResult> => {
    const hasFfprobe = await ffprobeAvailablePromise;
    if (!hasFfprobe) {
      mediaProbeCache.set(cacheKey, fallbackResult);
      return fallbackResult;
    }

    const rawUrl = buildInternalRawVideoUrl(infoHash, fileIndex);

    return new Promise<MediaProbeResult>((resolve) => {
      execFile(
        'ffprobe',
        [
          '-v',
          'quiet',
          '-print_format',
          'json',
          '-show_format',
          '-show_streams',
          '-probesize',
          '1500000',
          '-analyzeduration',
          '2000000',
          rawUrl,
        ],
        { timeout: 10_000, maxBuffer: 2 * 1024 * 1024 },
        (err, stdout) => {
          if (err || !stdout) {
            // Do NOT cache failed/timed-out probes (e.g. when piece 0 is still arriving),
            // so the subsequent /api/video request will re-probe once opening bytes arrive.
            resolve(fallbackResult);
            return;
          }

          try {
            const parsed = JSON.parse(stdout) as FfprobeOutput;
            const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
            if (streams.length === 0) {
              resolve(fallbackResult);
              return;
            }

            const videoStream = streams.find((s) => s.codec_type === 'video');
            const audioStreams = streams.filter((s) => s.codec_type === 'audio');
            const firstAudioCodec = audioStreams[0]?.codec_name?.toLowerCase() ?? null;
            const audioStreamIndex = pickPreferredAudioStreamIndex(audioStreams);
            const chosenAudio = audioStreams[audioStreamIndex];

            const videoCodec = videoStream?.codec_name?.toLowerCase() ?? fallbackResult.videoCodec;
            const audioCodec = chosenAudio?.codec_name?.toLowerCase() ?? firstAudioCodec;
            const durationSeconds = extractDurationSeconds(parsed, videoStream);
            const needsVideoTranscode = Boolean(
              videoCodec && !BROWSER_SAFE_VIDEO_CODECS.has(videoCodec)
            );
            // Only transcode via FFmpeg when the container's default playable audio track
            // is unsupported by browsers (AC3/EAC3/DTS/TrueHD/FLAC/PCM/etc.) or video itself
            // requires transcoding (e.g. XviD AVI). Browser-native audio (AAC/Opus/MP3/Vorbis)
            // streams directly with full Content-Length, 206 Range seeking, and real duration.
            const defaultTrackIsBrowserSafe = Boolean(
              firstAudioCodec && BROWSER_SAFE_AUDIO_CODECS.has(firstAudioCodec)
            );
            const needsAudioTranscode = Boolean(
              needsVideoTranscode ||
                (!defaultTrackIsBrowserSafe && audioStreams.length > 0)
            );

            const result: MediaProbeResult = {
              audioCodec: needsAudioTranscode ? audioCodec : firstAudioCodec,
              videoCodec,
              audioStreamIndex,
              durationSeconds,
              needsAudioTranscode,
              needsVideoTranscode,
            };
            mediaProbeCache.set(cacheKey, result);
            resolve(result);
          } catch {
            resolve(fallbackResult);
          }
        }
      );
    });
  })().finally(() => {
    mediaProbeInFlight.delete(cacheKey);
  });

  mediaProbeInFlight.set(cacheKey, probePromise);
  return probePromise;
}

const DEFAULT_TRACKERS: string[] = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://exodus.desync.com:6969/announce',
  'udp://open.demonii.com:1337/announce',
  'udp://explodie.org:6969/announce',
  'udp://tracker.openbittorrent.com:6969/announce',
  'udp://open.tracker.cl:1337/announce',
  'udp://opentracker.io:6969/announce',
  'udp://tracker.bittor.pw:1337/announce',
  'udp://tracker-udp.gbitt.info:80/announce',
  'udp://tracker.tiny-vps.com:6969/announce',
  'udp://p4p.arenabg.com:1337/announce',
  'udp://tracker.dler.org:6969/announce',
  'http://nyaa.tracker.wf:7777/announce',
  'http://tracker.opentrackr.org:1337/announce',
  'http://tracker.openbittorrent.com:80/announce',
  'http://tracker.gbitt.info:80/announce',
  'wss://tracker.openwebtorrent.com',
  'wss://tracker.webtorrent.dev',
  'wss://tracker.btorrent.xyz',
];

client.on('error', (err: Error) => {
  console.error('WebTorrent client error:', err.message);
});

function getVideoCorsHeaders(req: Request): Record<string, string> {
  const allowed = resolveAllowedCorsOrigin(req.headers.origin);
  const headers: Record<string, string> = {
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
  };
  if (allowed) {
    headers['Access-Control-Allow-Origin'] = allowed;
    if (allowed !== '*') {
      headers['Vary'] = 'Origin';
    }
  }
  return headers;
}

app.use(
  cors({
    origin(origin, callback) {
      if (ALLOWED_CORS_ORIGINS.length === 0 || !origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.replace(/\/$/, '');
      if (ALLOWED_CORS_ORIGINS.includes(normalized)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    exposedHeaders: ['Content-Length', 'Content-Range', 'Accept-Ranges'],
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(reportsRouter);
app.use(sportsRouter);
app.use(hlsProxyRouter);

interface SeasonEpisodeTag {
  season: number | null;
  episode: number;
}

/**
 * Extract season + episode numbers from a path/filename inside a batch or multi-season torrent.
 */
function extractSeasonEpisodeTag(filePath: string): SeasonEpisodeTag | null {
  const normalized = filePath.replace(/\\/g, '/');
  const base = path.basename(normalized);

  // S01E01 / S1.E01 / S01_E01
  const seMatch = /\bS(\d{1,2})[\s._-]*E(\d{1,4})\b/i.exec(normalized);
  if (seMatch) {
    const s = Number.parseInt(seMatch[1], 10);
    const e = Number.parseInt(seMatch[2], 10);
    if (s > 0 && e > 0 && e < 3000) return { season: s, episode: e };
  }

  // 1x01 / 01x01
  const xMatch = /\b(\d{1,2})x(\d{2,4})\b/i.exec(normalized);
  if (xMatch) {
    const s = Number.parseInt(xMatch[1], 10);
    const e = Number.parseInt(xMatch[2], 10);
    if (s > 0 && e > 0 && e < 3000) return { season: s, episode: e };
  }

  // Folder hints like "Season 1/Episode 01.mkv" or "S01/01 - Pilot.mkv"
  const folderSeasonMatch =
    /\b(?:Season|Sezon|Temporada|Stagione|Saison)[\s._-]*0?(\d{1,2})\b/i.exec(normalized) ||
    /(?:^|\/)S0?(\d{1,2})\//i.exec(normalized);
  const inferredSeason = folderSeasonMatch ? Number.parseInt(folderSeasonMatch[1], 10) : null;

  const epPatterns = [
    /\b(?:EP|Episode|Capitulo|Cap)\.?\s*0?(\d{1,4})\b/i,
    /\s-\s(\d{1,4})(?:\s*v\d)?(?:\s*[\[\(.]|\s|$)/,
    /\bE(\d{2,4})\b/,
    /^0?(\d{1,3})(?:[\s._-]+)(?!\d*p\b)/i,
  ];

  for (const regex of epPatterns) {
    const match = regex.exec(base);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > 0 && num < 3000) {
        return { season: inferredSeason, episode: num };
      }
    }
  }

  return null;
}

interface EpisodeLookupOpts {
  seasonNumber?: number;
  episodeNumber?: number;
  fileIndex?: number;
}

/**
 * Pick the target video file in a torrent:
 * - Honors Torrentio's exact fileIndex when valid and consistent with season/episode
 * - Matches both season + episode in multi-season / batch packs (ignoring tiny "sample" clips)
 * - Falls back to largest playable video file for movies / single-file torrents
 */
function getVideoFile(torrent: Torrent, opts?: EpisodeLookupOpts): TorrentFile | null {
  if (!torrent?.files?.length) return null;

  const { seasonNumber, episodeNumber, fileIndex } = opts ?? {};
  const videoFiles = torrent.files.filter(
    (file) =>
      VIDEO_EXTENSIONS.test(file.name) &&
      !/\b(sample|ncop|nced|op\d*|ed\d*|pv\d*|trailer|creditless)\b/i.test(file.name)
  );
  const allVideoFiles =
    videoFiles.length > 0
      ? videoFiles
      : torrent.files.filter((file) => VIDEO_EXTENSIONS.test(file.name));
  const candidates = allVideoFiles.length > 0 ? allVideoFiles : torrent.files;

  const matchesRequestedEpisode = (file: TorrentFile, strictSeason: boolean): boolean => {
    if (typeof episodeNumber !== 'number' || episodeNumber <= 0) return true;
    const tag = extractSeasonEpisodeTag(file.path || file.name);
    if (!tag || tag.episode !== episodeNumber) return false;
    if (typeof seasonNumber === 'number' && seasonNumber > 0) {
      if (strictSeason) return tag.season === seasonNumber;
      return tag.season === null || tag.season === seasonNumber;
    }
    return true;
  };

  // 1) Exact season + episode match across video files (safest for multi-season packs)
  if (typeof episodeNumber === 'number' && episodeNumber > 0 && candidates.length > 1) {
    if (typeof seasonNumber === 'number' && seasonNumber > 0) {
      const strictMatches = candidates.filter((f) => matchesRequestedEpisode(f, true));
      if (strictMatches.length > 0) {
        if (PREFER_MP4_FILES) {
          const mp4Match = strictMatches.find((f) => MP4_LIKE_EXTENSIONS.test(f.name));
          if (mp4Match) return mp4Match;
        }
        return strictMatches[0];
      }
    }
  }

  // 2) Explicit fileIndex from Torrentio (validated so a mis-indexed pack never plays the wrong episode)
  if (typeof fileIndex === 'number' && Number.isInteger(fileIndex) && fileIndex >= 0) {
    const indexed = torrent.files[fileIndex];
    if (indexed && VIDEO_EXTENSIONS.test(indexed.name)) {
      const tag = extractSeasonEpisodeTag(indexed.path || indexed.name);
      const conflictsSeason =
        tag?.season !== null &&
        tag?.season !== undefined &&
        typeof seasonNumber === 'number' &&
        seasonNumber > 0 &&
        tag.season !== seasonNumber;
      const conflictsEpisode =
        tag !== null &&
        typeof episodeNumber === 'number' &&
        episodeNumber > 0 &&
        tag.episode !== episodeNumber;
      if (!conflictsSeason && !conflictsEpisode) {
        return indexed;
      }
    }
  }

  // 3) Episode match allowing season-implicit filenames (e.g. single-season pack "Episode 01.mkv")
  if (typeof episodeNumber === 'number' && episodeNumber > 0 && candidates.length > 1) {
    const looseMatch = candidates.find((f) => matchesRequestedEpisode(f, false));
    if (looseMatch) return looseMatch;

    const sorted = [...candidates].sort((a, b) =>
      a.path.localeCompare(b.path, undefined, { numeric: true })
    );
    if (episodeNumber <= sorted.length) {
      return sorted[episodeNumber - 1];
    }
  }

  if (PREFER_MP4_FILES) {
    const mp4Candidates = candidates.filter((f) => MP4_LIKE_EXTENSIONS.test(f.name));
    if (mp4Candidates.length > 0) {
      return mp4Candidates.reduce((largest, file) =>
        file.length > largest.length ? file : largest
      );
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
const MAX_TORRENT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB safety cap for .torrent downloads

async function fetchTorrentBuffer(torrentUrl: string, timeoutMs = 6000): Promise<Buffer | null> {
  if (!(await isSafePublicHttpUrlResolved(torrentUrl))) return null;
  try {
    const res = await fetch(torrentUrl, {
      headers: { 'User-Agent': 'ArvlFlix/1.0' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    if (res.url && !(await isSafePublicHttpUrlResolved(res.url))) return null;
    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > MAX_TORRENT_FILE_BYTES) return null;
    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength < 50 || arrayBuf.byteLength > MAX_TORRENT_FILE_BYTES) return null;
    const buf = Buffer.from(arrayBuf);
    // Valid .torrent files are bencoded dictionaries starting with ASCII 'd' (0x64)
    if (buf[0] !== 0x64) return null;
    return buf;
  } catch {
    return null;
  }
}

/**
 * Extract 40-char hex infoHash + tracker URLs from a magnet URI so we can fetch
 * cached .torrent metadata in <1s without losing any magnet trackers.
 */
function parseMagnetInfo(magnetLink?: string): { infoHash: string | null; trackers: string[] } {
  if (!magnetLink || !magnetLink.startsWith('magnet:')) {
    return { infoHash: null, trackers: [] };
  }
  const hashMatch = /xt=urn:btih:([a-f0-9]{40})\b/i.exec(magnetLink);
  const trackers: string[] = [];
  try {
    const queryIndex = magnetLink.indexOf('?');
    if (queryIndex >= 0) {
      const params = new URLSearchParams(magnetLink.slice(queryIndex + 1));
      for (const tr of params.getAll('tr')) {
        if (/^(udp|https?|wss?):\/\//i.test(tr)) trackers.push(tr);
      }
    }
  } catch {
    // ignore malformed magnet params
  }
  return {
    infoHash: hashMatch ? hashMatch[1].toLowerCase() : null,
    trackers,
  };
}

/**
 * Configure high-throughput sequential streaming:
 * 1) Deselect all OTHER files in batch/season-pack torrents so zero bytes are wasted on unplayed episodes.
 * 2) Select the entire target videoFile at base priority 0 (WebTorrent's sequential strategy pipelines
 *    the whole episode continuously across all peers instead of stalling at a 12 MB wall).
 * 3) Elevate the opening ~3 MB + container tail (~512 KB for MP4 moov / MKV Cues) as critical so
 *    ffprobe, duration, seeking, and first frames start as fast as possible.
 */
function prioritizeVideoForStreaming(
  torrent: Torrent,
  videoFile: TorrentFile,
  fileIndex: number,
  isPrefetch = false
): void {
  const protectedIndices = activeFiles.getProtectedFileIndices(torrent.infoHash);
  torrent.files.forEach((file, idx) => {
    if (idx !== fileIndex && !protectedIndices.has(idx)) {
      file.deselect();
    }
  });

  const pieceLength = torrent.pieceLength;
  if (!pieceLength) {
    videoFile.select();
    return;
  }

  const startPiece = Math.floor(videoFile.offset / pieceLength);
  const endPiece = Math.floor((videoFile.offset + Math.max(1, videoFile.length) - 1) / pieceLength);
  const initLeaseId = `init:${fileIndex}`;

  if (isPrefetch) {
    // Prefetch only warms up the opening ~6 MB + container tail so it never hogs bandwidth
    const prefetchHeadEnd = Math.min(
      endPiece,
      startPiece + Math.max(1, Math.ceil((6 * 1024 * 1024) / pieceLength))
    );
    const tailBytes = MP4_LIKE_EXTENSIONS.test(videoFile.name) ? 768 * 1024 : 256 * 1024;
    const tailStart = Math.max(
      startPiece,
      endPiece - Math.max(0, Math.ceil(tailBytes / pieceLength) - 1)
    );
    const { nextCritical } = pieceWindows.upsertLease(
      torrent.infoHash,
      initLeaseId,
      {
        start: startPiece,
        end: prefetchHeadEnd,
        criticalStart: startPiece,
        criticalEnd: prefetchHeadEnd,
      },
      Date.now(),
      30_000
    );
    resetCriticalOutsideRanges(torrent, nextCritical);
    torrent.select(startPiece, prefetchHeadEnd, 1);
    if (tailStart > prefetchHeadEnd) {
      torrent.select(tailStart, endPiece, 1);
    }
    return;
  }

  // Base sequential selection across the whole episode/movie so download speed stays maxed out
  torrent.select(startPiece, endPiece, 0);

  // High-priority opening window (LOOKAHEAD_BYTES) + immediate critical startup (~3 MB)
  const lookaheadEnd = Math.min(
    endPiece,
    startPiece + Math.max(2, Math.ceil(getEffectiveLookaheadBytes(torrent.infoHash) / pieceLength))
  );
  const criticalHeadEnd = Math.min(
    endPiece,
    startPiece + Math.max(1, Math.ceil((3 * 1024 * 1024) / pieceLength))
  );
  const tailBytes = MP4_LIKE_EXTENSIONS.test(videoFile.name) ? 768 * 1024 : 256 * 1024;
  const tailStart = Math.max(
    startPiece,
    endPiece - Math.max(0, Math.ceil(tailBytes / pieceLength) - 1)
  );

  const { nextCritical } = pieceWindows.upsertLease(
    torrent.infoHash,
    initLeaseId,
    {
      start: startPiece,
      end: lookaheadEnd,
      criticalStart: startPiece,
      criticalEnd: criticalHeadEnd,
    },
    Date.now(),
    30_000
  );
  resetCriticalOutsideRanges(torrent, nextCritical);
  torrent.select(startPiece, lookaheadEnd, 2);
  torrent.critical(startPiece, criticalHeadEnd);
  if (tailStart > criticalHeadEnd) {
    torrent.select(tailStart, endPiece, 3);
    torrent.critical(tailStart, endPiece);
  }
}

/**
 * Wait for a torrent's metadata to be ready (with a fail-fast timeout if 0 peers connect).
 */
function waitForTorrentReady(
  torrent: Torrent,
  timeoutMs = 20000,
  noPeersTimeoutMs = 12000
): Promise<Torrent> {
  if (torrent.ready && torrent.files.length > 0) {
    return Promise.resolve(torrent);
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for torrent metadata'));
    }, timeoutMs);

    const noPeersTimer = setTimeout(() => {
      if (torrent.numPeers === 0 && !torrent.ready) {
        cleanup();
        reject(new Error('Timed out finding active peers for this torrent'));
      }
    }, noPeersTimeoutMs);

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
      clearTimeout(noPeersTimer);
      torrent.off('ready', onReady);
      torrent.off('error', onError);
    };

    torrent.once('ready', onReady);
    torrent.once('error', onError);
  });
}

// Health check
app.get('/api/health', async (_req: Request, res: Response) => {
  const activeViewers = activeFiles.getTotalActiveViewers();
  const activeFfmpegJobs = transcodeManager.getActiveRunningCount();
  const cacheBytes = await getCachedStreamCacheBytes();
  const activeTorrents = client.torrents.length;
  const atCapacity =
    activeViewers >= MAX_CONCURRENT_VIEWERS ||
    (activeTorrents >= MAX_ACTIVE_TORRENTS &&
      client.torrents.every((t) => activeFiles.getActiveViewerCount(t.infoHash) > 0));
  res.json({
    status: 'ok',
    activeTorrents,
    maxActiveTorrents: MAX_ACTIVE_TORRENTS,
    activeViewers,
    maxConcurrentViewers: MAX_CONCURRENT_VIEWERS,
    activeFfmpegJobs,
    maxConcurrentFfmpeg: transcodeManager.getMaxConcurrent(),
    cacheBytes,
    maxCacheBytes: MAX_CACHE_BYTES,
    atCapacity,
  });
});

function resolveRequestedFile(
  torrent: Torrent,
  fileIndexParam?: unknown
): { file: TorrentFile | null; fileIndex: number } {
  if (typeof fileIndexParam === 'string' && /^\d+$/.test(fileIndexParam)) {
    const parsed = Number.parseInt(fileIndexParam, 10);
    if (parsed >= 0 && parsed < torrent.files.length) {
      return { file: torrent.files[parsed], fileIndex: parsed };
    }
  }
  const defaultIdx = activeFiles.getDefaultFileIndex(torrent.infoHash);
  if (typeof defaultIdx === 'number' && defaultIdx >= 0 && defaultIdx < torrent.files.length) {
    return { file: torrent.files[defaultIdx], fileIndex: defaultIdx };
  }
  const fallback = getVideoFile(torrent);
  const idx = fallback ? Math.max(0, torrent.files.indexOf(fallback)) : -1;
  return { file: fallback, fileIndex: idx };
}

// Live download stats for a torrent (reports active file progress for multi-episode packs)
app.get('/api/status/:infoHash', async (req: Request<{ infoHash: string }>, res: Response) => {
  const torrent = await client.get(req.params.infoHash);
  if (!torrent) {
    return res.status(404).json({ error: 'Torrent not found' });
  }

  touchTorrentActivity(torrent.infoHash);
  const { file: selectedFile } = resolveRequestedFile(torrent, req.query.fileIndex);
  const fileProgress =
    selectedFile && typeof selectedFile.progress === 'number' && Number.isFinite(selectedFile.progress)
      ? selectedFile.progress
      : torrent.progress;
  const fileDownloaded =
    selectedFile && typeof selectedFile.downloaded === 'number'
      ? selectedFile.downloaded
      : torrent.downloaded;
  const fileLength = selectedFile ? selectedFile.length : torrent.length;

  const isDone = Boolean(selectedFile?.done ?? torrent.done);
  const clampedProgress = Math.min(1, Math.max(0, fileProgress));
  // Never round unverified 99.96%+ up to 100.0% while pieces are still pending
  const reportedProgress = isDone ? 1 : Math.min(0.999, clampedProgress);

  return res.json({
    infoHash: torrent.infoHash,
    progress: reportedProgress,
    downloadSpeed: torrent.downloadSpeed,
    uploadSpeed: torrent.uploadSpeed,
    numPeers: torrent.numPeers,
    downloaded: fileDownloaded,
    length: fileLength,
    done: isDone,
  });
});

// Temporarily boost the lookahead buffer window for an active torrent
app.post('/api/boost-buffer/:infoHash', async (req: Request<{ infoHash: string }>, res: Response) => {
  const torrent = await client.get(req.params.infoHash);
  if (!torrent) {
    return res.status(404).json({ error: 'Torrent not found' });
  }

  touchTorrentActivity(torrent.infoHash);
  const boostedUntil = Date.now() + BOOST_DURATION_MS;
  boostedUntilByHash.set(torrent.infoHash, boostedUntil);

  const { file } = resolveRequestedFile(torrent, req.query.fileIndex);
  if (file && torrent.pieceLength) {
    const primaryStart = pieceWindows.getPrimaryStartPiece(torrent.infoHash);
    const currentByteOffset =
      primaryStart !== null ? Math.max(0, primaryStart * torrent.pieceLength - file.offset) : 0;
    selectSequentialLookahead(torrent, file, currentByteOffset, `boost:${torrent.infoHash}`);
  }

  return res.json({
    ok: true,
    infoHash: torrent.infoHash,
    boostedUntil,
    lookaheadBytes: BOOST_LOOKAHEAD_BYTES,
    durationMs: BOOST_DURATION_MS,
  });
});

interface StreamRequestBody {
  magnetLink?: unknown;
  torrentUrl?: unknown;
  seasonNumber?: unknown;
  episodeNumber?: unknown;
  fileIndex?: unknown;
}

function parsePositiveInt(val: unknown): number | undefined {
  return typeof val === 'number' && Number.isInteger(val) && val > 0 ? val : undefined;
}

function parseNonNegativeInt(val: unknown): number | undefined {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0 ? val : undefined;
}

const prepareInFlight = new Map<
  string,
  Promise<{ torrent: Torrent; file: TorrentFile; fileIndex: number }>
>();

class ServerBusyError extends Error {
  readonly code = 'SERVER_BUSY';
  constructor(message: string) {
    super(message);
    this.name = 'ServerBusyError';
  }
}

/**
 * Shared helper to prepare/pre-warm a torrent and prioritize its opening bytes.
 * Deduplicates concurrent /api/prefetch + /api/stream calls for the same target.
 */
async function prepareTorrentStream(
  magnetLink?: string,
  torrentUrl?: string,
  lookupOpts?: EpisodeLookupOpts,
  options?: { isPrefetch?: boolean }
): Promise<{ torrent: Torrent; file: TorrentFile; fileIndex: number }> {
  const isPrefetch = Boolean(options?.isPrefetch);
  const { infoHash: magnetHash, trackers: magnetTrackers } = parseMagnetInfo(magnetLink);
  const inflightKey = [
    magnetHash || torrentUrl || magnetLink || '',
    lookupOpts?.seasonNumber ?? '',
    lookupOpts?.episodeNumber ?? '',
    lookupOpts?.fileIndex ?? '',
  ].join('|');

  const existingJob = prepareInFlight.get(inflightKey);
  if (existingJob) return existingJob;

  const job = (async (): Promise<{ torrent: Torrent; file: TorrentFile; fileIndex: number }> => {
    let addedHere = false;
    let torrent: Torrent | null = null;

    try {
      if (magnetHash) {
        torrent = await client.get(magnetHash);
      } else if (magnetLink) {
        torrent = await client.get(magnetLink);
      }

      if (!torrent) {
        fs.mkdirSync(STREAM_CACHE_DIR, { recursive: true });

        // Fetch direct .torrent file when available (YTS/Nyaa); otherwise add magnet immediately
        // without blocking on external cache mirrors like itorrents.org.
        const torrentBuffer = torrentUrl ? await fetchTorrentBuffer(torrentUrl) : null;

        // Re-check in case another request added the same torrent while we awaited the fetch
        if (magnetHash) {
          torrent = await client.get(magnetHash);
        } else if (magnetLink) {
          torrent = await client.get(magnetLink);
        }

        if (!torrent) {
          const source: string | Buffer | undefined = torrentBuffer ?? magnetLink;
          if (!source) {
            throw new Error('Failed to fetch .torrent file and no magnet link provided');
          }

          // Evict idle torrents only; never kick actively watched streams.
          const hasSlot = await ensureTorrentCapacity(undefined, 1);
          if (!hasSlot) {
            if (isPrefetch) {
              throw new Error('Server stream slots are busy; skipping background prefetch');
            }
            throw new ServerBusyError(
              'Streaming server is at capacity right now. Please try again in a moment.'
            );
          }

          addedHere = true;
          const mergedTrackers = Array.from(new Set([...magnetTrackers, ...DEFAULT_TRACKERS]));
          torrent = client.add(source, {
            announce: mergedTrackers,
            path: STREAM_CACHE_DIR,
            storeCacheSlots: 64,
            uploads: 2,
            strategy: 'sequential',
          });
        }
      }

      await waitForTorrentReady(torrent, 20000, isPrefetch ? 10000 : 12000);
      touchTorrentActivity(torrent.infoHash);

      const wasPrefetchOnly = !isPrefetch && prefetchedOnlyHashes.has(torrent.infoHash);
      if (!isPrefetch) {
        // Real playback started: promote this torrent and evict idle background prefetches
        // so they don't compete for peer connections or bandwidth.
        prefetchedOnlyHashes.delete(torrent.infoHash);
        for (const prefetchedHash of [...prefetchedOnlyHashes]) {
          if (activeFiles.getActiveViewerCount(prefetchedHash) === 0) {
            const stale = await client.get(prefetchedHash);
            if (stale) removeTorrentAndFiles(stale);
          }
        }
      } else if (addedHere && activeFiles.getActiveViewerCount(torrent.infoHash) === 0) {
        prefetchedOnlyHashes.add(torrent.infoHash);
      }

      const file = getVideoFile(torrent, lookupOpts);
      if (!file) {
        throw new Error('No playable file found in torrent');
      }
      const fileIndex = Math.max(0, torrent.files.indexOf(file));
      const alreadyActiveForFile =
        activeFiles.getActiveViewerCount(torrent.infoHash, fileIndex) > 0;

      activeFiles.markSelected(torrent.infoHash, fileIndex);
      if (!alreadyActiveForFile || wasPrefetchOnly) {
        prioritizeVideoForStreaming(torrent, file, fileIndex, isPrefetch);
      }
      return { torrent, file, fileIndex };
    } catch (err) {
      if (addedHere && torrent && !torrent.ready) {
        removeTorrentAndFiles(torrent);
      }
      throw err;
    }
  })().finally(() => {
    prepareInFlight.delete(inflightKey);
  });

  prepareInFlight.set(inflightKey, job);
  return job;
}

// API: Pre-warm a torrent in the background when the user opens a watch page
// Connects peers & pre-fetches the opening pieces so clicking Play is near-instant
app.post('/api/prefetch', async (req: Request<unknown, unknown, StreamRequestBody>, res: Response) => {
  const rate = prefetchRateLimiter.allow(getClientIp(req));
  if (!rate.allowed) {
    return res.status(200).json({ ok: false, skipped: true, message: 'Prefetch rate limited' });
  }

  // Shed background prefetch load when the server is busy serving real viewers
  if (
    activeFiles.getTotalActiveViewers() >= PREFETCH_DISABLE_VIEWERS ||
    prefetchedOnlyHashes.size >= MAX_PREFETCH_TORRENTS ||
    client.torrents.length >= Math.max(1, Math.floor(MAX_ACTIVE_TORRENTS * 0.6))
  ) {
    return res.status(200).json({ ok: false, skipped: true, message: 'Prefetch paused under load' });
  }

  const { magnetLink, torrentUrl, seasonNumber, episodeNumber, fileIndex } = req.body ?? {};
  const lookupOpts: EpisodeLookupOpts = {
    seasonNumber: parsePositiveInt(seasonNumber),
    episodeNumber: parsePositiveInt(episodeNumber),
    fileIndex: parseNonNegativeInt(fileIndex),
  };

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
      lookupOpts,
      { isPrefetch: true }
    );
    console.log(`Pre-warmed: ${file.name} (${torrent.numPeers} peers)`);
    return res.json({
      ok: true,
      infoHash: torrent.infoHash,
      numPeers: torrent.numPeers,
      progress: file.progress ?? torrent.progress,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Prefetch failed';
    return res.status(200).json({ ok: false, message });
  }
});

// API: Add a torrent (.torrent URL or magnet link) and get the HTTP stream URL
app.post('/api/stream', async (req: Request<unknown, unknown, StreamRequestBody>, res: Response) => {
  const rate = streamRateLimiter.allow(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      error: 'Too many stream requests. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
      retryAfterSec: rate.retryAfterSec,
    });
  }

  if (activeFiles.getTotalActiveViewers() >= MAX_CONCURRENT_VIEWERS) {
    return sendServerBusy(res);
  }

  const { magnetLink, torrentUrl, seasonNumber, episodeNumber, fileIndex } = req.body ?? {};
  const lookupOpts: EpisodeLookupOpts = {
    seasonNumber: parsePositiveInt(seasonNumber),
    episodeNumber: parsePositiveInt(episodeNumber),
    fileIndex: parseNonNegativeInt(fileIndex),
  };

  if (
    (!magnetLink || typeof magnetLink !== 'string') &&
    (!torrentUrl || typeof torrentUrl !== 'string')
  ) {
    return res.status(400).json({ error: 'No magnet link or torrent URL provided' });
  }

  try {
    const { torrent, file, fileIndex: resolvedFileIndex } = await prepareTorrentStream(
      typeof magnetLink === 'string' ? magnetLink : undefined,
      typeof torrentUrl === 'string' ? torrentUrl : undefined,
      lookupOpts
    );

    console.log(`Torrent ready: ${file.name} (${torrent.numPeers} peers)`);

    const combinedName = `${torrent.name ?? ''} ${file.path ?? ''} ${file.name}`;
    const isLikelyBrowserSafeMp4 =
      MP4_LIKE_EXTENSIONS.test(file.name) &&
      !UNSUPPORTED_AUDIO_FILENAME_RE.test(combinedName);

    let probe: MediaProbeResult;
    let audioTranscoded = false;
    let mkvRemuxed = false;

    if (isLikelyBrowserSafeMp4) {
      // Fast path for standard H.264/AAC MP4s (e.g. YTS): wait briefly for piece 0 and
      // return streamUrl immediately without blocking up to 10s on ffprobe.
      await waitForOpeningPieces(torrent, file, 2_000);
      const cachedProbe = mediaProbeCache.get(`${torrent.infoHash}:${file.path || file.name}`);
      if (cachedProbe) {
        probe = cachedProbe;
        const hasFfmpeg = await ffmpegAvailablePromise;
        audioTranscoded = Boolean(probe.needsAudioTranscode && hasFfmpeg);
      } else {
        void probeTorrentMedia(torrent, file, resolvedFileIndex);
        probe = {
          audioCodec: 'aac',
          videoCodec: 'h264',
          audioStreamIndex: 0,
          durationSeconds: null,
          needsAudioTranscode: false,
          needsVideoTranscode: false,
        };
      }
    } else {
      // Wait briefly for opening bytes so ffprobe reliably detects AC3/EAC3/DTS audio
      // and <video> begins playing immediately without cold-start stalling.
      await waitForOpeningPieces(torrent, file, 4_000);
      probe = await probeTorrentMedia(torrent, file, resolvedFileIndex);
      const hasFfmpeg = await ffmpegAvailablePromise;
      audioTranscoded = Boolean(probe.needsAudioTranscode && hasFfmpeg);
      mkvRemuxed = shouldRemuxMkvToMp4(torrent.infoHash, file, probe, hasFfmpeg);
    }

    if (audioTranscoded) {
      const useWebmContainer = probe.videoCodec === 'vp8' || probe.videoCodec === 'vp9';
      const transcodeMode = useWebmContainer ? 'transcode-webm' : 'transcode-mp4';
      const transcodeKey = `${torrent.infoHash}:${resolvedFileIndex}:${transcodeMode}`;
      if (!transcodeManager.hasCapacityForKey(transcodeKey)) {
        return sendServerBusy(res, 'Transcoding server is at capacity right now.');
      }
    }

    console.log(
      `Media probe: ${file.name} [video=${probe.videoCodec ?? 'unknown'}, audio=${probe.audioCodec ?? 'unknown'}#${probe.audioStreamIndex}${audioTranscoded ? ' -> transcoding audio to stereo AAC' : mkvRemuxed ? ' -> remuxing MKV to MP4 (-c copy)' : ''}]`
    );

    const streamUrl = `/api/video/${torrent.infoHash}?fileIndex=${resolvedFileIndex}`;

    return res.json({
      streamUrl,
      infoHash: torrent.infoHash,
      fileIndex: resolvedFileIndex,
      fileName: file.name,
      fileSize: file.length,
      mimeType: audioTranscoded || mkvRemuxed ? 'video/mp4' : getVideoContentType(file),
      audioCodec: probe.audioCodec,
      audioTranscoded,
      subtitles: listTorrentSubtitles(torrent, file),
    });
  } catch (err: unknown) {
    if (err instanceof ServerBusyError) {
      return sendServerBusy(res, err.message);
    }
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

function serveSharedTranscodeJob(
  req: Request,
  res: Response,
  job: SharedTranscodeJob,
  infoHash: string,
  fileIndex: number
): void {
  const etag = `"${infoHash}-${fileIndex}-${job.mode}"`;

  if (job.state === 'ready') {
    let stat: fs.Stats;
    try {
      stat = fs.statSync(job.filePath);
    } catch {
      res.status(503).json({ error: 'Cached stream unavailable, please retry.', code: 'SERVER_BUSY' });
      return;
    }

    const totalSize = stat.size;
    const baseHeaders: Record<string, string | number> = {
      ...getVideoCorsHeaders(req),
      'Accept-Ranges': 'bytes',
      'Content-Type': job.contentType,
      'Cache-Control': 'public, max-age=3600',
      ETag: etag,
    };

    if (req.method === 'HEAD') {
      res.writeHead(200, { ...baseHeaders, 'Content-Length': totalSize });
      res.end();
      return;
    }

    trackActiveStream(infoHash, fileIndex, res);
    const releaseJobViewer = transcodeManager.attachViewer(job);
    res.once('close', releaseJobViewer);
    res.once('finish', releaseJobViewer);

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2])) {
        res.setHeader('Content-Range', `bytes */${totalSize}`);
        res.status(416).end();
        return;
      }

      let start: number;
      let requestedEnd: number;
      if (!match[1] && match[2]) {
        const suffixLength = Number.parseInt(match[2], 10);
        if (Number.isNaN(suffixLength) || suffixLength <= 0) {
          res.setHeader('Content-Range', `bytes */${totalSize}`);
          res.status(416).end();
          return;
        }
        start = Math.max(0, totalSize - suffixLength);
        requestedEnd = totalSize - 1;
      } else {
        start = Number.parseInt(match[1], 10);
        requestedEnd = match[2]
          ? Math.min(Number.parseInt(match[2], 10), totalSize - 1)
          : totalSize - 1;
        requestedEnd = Math.min(requestedEnd, start + MAX_RANGE_CHUNK_BYTES - 1, totalSize - 1);
      }

      if (
        Number.isNaN(start) ||
        Number.isNaN(requestedEnd) ||
        start > requestedEnd ||
        start >= totalSize
      ) {
        res.setHeader('Content-Range', `bytes */${totalSize}`);
        res.status(416).end();
        return;
      }

      res.writeHead(206, {
        ...baseHeaders,
        'Content-Range': `bytes ${start}-${requestedEnd}/${totalSize}`,
        'Content-Length': requestedEnd - start + 1,
      });

      const fileStream = fs.createReadStream(job.filePath, { start, end: requestedEnd });
      fileStream.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      const destroyStream = () => fileStream.destroy();
      req.on('close', destroyStream);
      res.on('close', destroyStream);
      fileStream.pipe(res);
      return;
    }

    res.writeHead(200, { ...baseHeaders, 'Content-Length': totalSize });
    const fileStream = fs.createReadStream(job.filePath);
    fileStream.on('error', () => {
      if (!res.writableEnded) res.end();
    });
    const destroyStream = () => fileStream.destroy();
    req.on('close', destroyStream);
    res.on('close', destroyStream);
    fileStream.pipe(res);
    return;
  }

  // Job is currently running: stream from byte 0 via shared live-tail reader
  if (req.method === 'HEAD') {
    res.writeHead(200, {
      ...getVideoCorsHeaders(req),
      'Accept-Ranges': 'none',
      'Content-Type': job.contentType,
      'Cache-Control': 'no-store',
    });
    res.end();
    return;
  }

  trackActiveStream(infoHash, fileIndex, res);
  const releaseJobViewer = transcodeManager.attachViewer(job);
  res.once('close', releaseJobViewer);
  res.once('finish', releaseJobViewer);

  res.writeHead(200, {
    ...getVideoCorsHeaders(req),
    'Accept-Ranges': 'none',
    'Content-Type': job.contentType,
    'Cache-Control': 'no-store',
  });

  const liveStream = createLiveFileReadStream(job);
  liveStream.on('error', () => {
    if (!res.writableEnded) res.end();
  });
  const destroyLive = () => liveStream.destroy();
  req.on('close', destroyLive);
  res.on('close', destroyLive);
  liveStream.pipe(res);
}

// API: Stream video bytes (continuous HTTP 206 Range stream for browser-safe audio, or shared FFmpeg cache)
app.get('/api/video/:infoHash', async (req: Request<{ infoHash: string }>, res: Response) => {
  const { infoHash } = req.params;
  const torrent = await client.get(infoHash);

  if (!torrent) {
    return res.status(404).json({ error: 'Torrent not found. Call POST /api/stream first.' });
  }

  touchTorrentActivity(torrent.infoHash);

  const { file, fileIndex } = resolveRequestedFile(torrent, req.query.fileIndex);
  if (!file || fileIndex < 0) {
    return res.status(404).json({ error: 'No playable file found in torrent' });
  }

  const isRawRequest =
    req.query.raw === '1' &&
    typeof req.query.rawToken === 'string' &&
    req.query.rawToken === INTERNAL_RAW_TOKEN;

  if (!isRawRequest && req.method !== 'HEAD') {
    if (activeFiles.getTotalActiveViewers() >= MAX_CONCURRENT_VIEWERS) {
      return sendServerBusy(res);
    }
  }

  if (!isRawRequest) {
    const cacheKey = `${torrent.infoHash}:${file.path || file.name}`;
    const combinedName = `${torrent.name ?? ''} ${file.path ?? ''} ${file.name}`;
    const isLikelyBrowserSafeMp4 =
      MP4_LIKE_EXTENSIONS.test(file.name) &&
      !UNSUPPORTED_AUDIO_FILENAME_RE.test(combinedName);
    const cachedProbe = mediaProbeCache.get(cacheKey);

    let probe: MediaProbeResult;
    let hasFfmpeg = false;
    if (cachedProbe) {
      probe = cachedProbe;
      hasFfmpeg = await ffmpegAvailablePromise;
    } else if (isLikelyBrowserSafeMp4) {
      // Stream standard H.264/AAC MP4 immediately without blocking on ffprobe
      void probeTorrentMedia(torrent, file, fileIndex);
      probe = {
        audioCodec: 'aac',
        videoCodec: 'h264',
        audioStreamIndex: 0,
        durationSeconds: null,
        needsAudioTranscode: false,
        needsVideoTranscode: false,
      };
    } else {
      // Ensure piece 0 has arrived before probing if it wasn't already cached during /api/stream
      await waitForOpeningPieces(torrent, file, 4_000);
      [probe, hasFfmpeg] = await Promise.all([
        probeTorrentMedia(torrent, file, fileIndex),
        ffmpegAvailablePromise,
      ]);
    }

    if (probe.needsAudioTranscode && hasFfmpeg) {
      const useWebmContainer = probe.videoCodec === 'vp8' || probe.videoCodec === 'vp9';
      const outContentType = useWebmContainer ? 'video/webm' : 'video/mp4';
      const mode = useWebmContainer ? 'transcode-webm' : 'transcode-mp4';
      const jobKey = `${torrent.infoHash}:${fileIndex}:${mode}`;

      if (req.method === 'HEAD') {
        const existingJob = transcodeManager.getJob(jobKey);
        if (existingJob) {
          serveSharedTranscodeJob(req, res, existingJob, torrent.infoHash, fileIndex);
          return;
        }
        res.writeHead(200, {
          ...getVideoCorsHeaders(req),
          'Accept-Ranges': 'none',
          'Content-Type': outContentType,
          'Cache-Control': 'no-store',
        });
        return res.end();
      }

      const rawUrl = buildInternalRawVideoUrl(torrent.infoHash, fileIndex);
      const videoCodecArgs: string[] = probe.needsVideoTranscode
        ? ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p']
        : [
            '-c:v',
            'copy',
            ...(!useWebmContainer && probe.videoCodec === 'hevc' ? ['-tag:v', 'hvc1'] : []),
          ];
      const audioCodecArgs: string[] = useWebmContainer
        ? ['-c:a', 'libopus', '-ac', '2', '-b:a', '160k']
        : ['-c:a', 'aac', '-ac', '2', '-b:a', '192k'];
      const containerArgs: string[] = useWebmContainer
        ? ['-f', 'webm']
        : ['-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4'];

      const ffmpegArgs: string[] = [
        '-hide_banner',
        '-loglevel',
        'error',
        '-probesize',
        '5000000',
        '-analyzeduration',
        '5000000',
        '-fflags',
        '+genpts+discardcorrupt',
        '-i',
        rawUrl,
        '-map',
        '0:v:0',
        '-map',
        `0:a:${probe.audioStreamIndex}`,
        '-sn',
        '-dn',
        ...videoCodecArgs,
        ...audioCodecArgs,
        '-avoid_negative_ts',
        'make_zero',
        '-max_muxing_queue_size',
        '1024',
        ...containerArgs,
        'pipe:1',
      ];

      const job = transcodeManager.getOrStartJob({
        key: jobKey,
        infoHash: torrent.infoHash,
        fileIndex,
        mode,
        contentType: outContentType,
        extension: useWebmContainer ? 'webm' : 'mp4',
        ffmpegArgs,
        createTransform:
          !useWebmContainer && probe.durationSeconds && probe.durationSeconds > 0
            ? () => createFmp4DurationPatcher(probe.durationSeconds!)
            : undefined,
        onActivity: () => touchTorrentActivity(torrent.infoHash),
      });

      if (!job) {
        return sendServerBusy(res, 'Transcoding server is at capacity right now.');
      }

      const ready = await transcodeManager.waitForFirstBytes(job, MKV_REMUX_START_TIMEOUT_MS);
      if (req.destroyed || res.destroyed) return;
      if (!ready) {
        return sendServerBusy(res, 'Failed to start transcoded stream. Please retry.');
      }

      serveSharedTranscodeJob(req, res, job, torrent.infoHash, fileIndex);
      return;
    }

    if (shouldRemuxMkvToMp4(torrent.infoHash, file, probe, hasFfmpeg)) {
      const remuxKey = `${torrent.infoHash}:${file.path}`;
      const jobKey = `${torrent.infoHash}:${fileIndex}:remux-mp4`;

      if (req.method === 'HEAD') {
        const existingJob = transcodeManager.getJob(jobKey);
        if (existingJob) {
          serveSharedTranscodeJob(req, res, existingJob, torrent.infoHash, fileIndex);
          return;
        }
        res.writeHead(200, {
          ...getVideoCorsHeaders(req),
          'Accept-Ranges': 'none',
          'Content-Type': 'video/mp4',
          'Cache-Control': 'no-store',
        });
        return res.end();
      }

      const rawUrl = buildInternalRawVideoUrl(torrent.infoHash, fileIndex);
      const ffmpegArgs: string[] = [
        '-hide_banner',
        '-loglevel',
        'error',
        '-probesize',
        '5000000',
        '-analyzeduration',
        '5000000',
        '-fflags',
        '+genpts+discardcorrupt',
        '-i',
        rawUrl,
        '-map',
        '0:v:0',
        '-map',
        `0:a:${probe.audioStreamIndex}?`,
        '-sn',
        '-dn',
        '-c',
        'copy',
        ...(probe.videoCodec === 'hevc' ? ['-tag:v', 'hvc1'] : []),
        '-avoid_negative_ts',
        'make_zero',
        '-max_muxing_queue_size',
        '1024',
        '-movflags',
        'frag_keyframe+empty_moov+default_base_moof',
        '-f',
        'mp4',
        'pipe:1',
      ];

      const job = transcodeManager.getOrStartJob({
        key: jobKey,
        infoHash: torrent.infoHash,
        fileIndex,
        mode: 'remux-mp4',
        contentType: 'video/mp4',
        extension: 'mp4',
        ffmpegArgs,
        createTransform:
          probe.durationSeconds && probe.durationSeconds > 0
            ? () => createFmp4DurationPatcher(probe.durationSeconds!)
            : undefined,
        onActivity: () => touchTorrentActivity(torrent.infoHash),
      });

      // If FFmpeg pool is full for an optional MKV remux, gracefully fall back to direct HTTP 206 raw stream
      if (job) {
        const ready = await transcodeManager.waitForFirstBytes(job, MKV_REMUX_START_TIMEOUT_MS);
        if (req.destroyed || res.destroyed) return;
        if (ready) {
          serveSharedTranscodeJob(req, res, job, torrent.infoHash, fileIndex);
          return;
        }
        mkvRemuxFailedKeys.add(remuxKey);
      }
    }
  }

  const fileSize = file.length;
  const contentType = getVideoContentType(file);
  const cacheHeaders: Record<string, string> = file.done
    ? {
        'Cache-Control': 'public, max-age=3600',
        ETag: `"${torrent.infoHash}-${fileIndex}"`,
      }
    : {
        'Cache-Control': 'private, no-transform',
      };

  if (req.method === 'HEAD') {
    res.writeHead(200, {
      ...getVideoCorsHeaders(req),
      ...cacheHeaders,
      'Accept-Ranges': 'bytes',
      'Content-Length': fileSize,
      'Content-Type': contentType,
    });
    return res.end();
  }

  const range = req.headers.range;
  const leaseId = `v-${nextViewerLeaseSeq++}`;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }

    let start: number;
    let requestedEnd: number;
    if (!match[1] && match[2]) {
      // RFC 9110 suffix-byte-range (e.g. bytes=-65536 for tail moov/Cues metadata)
      const suffixLength = Number.parseInt(match[2], 10);
      if (Number.isNaN(suffixLength) || suffixLength <= 0) {
        res.setHeader('Content-Range', `bytes */${fileSize}`);
        return res.status(416).end();
      }
      start = Math.max(0, fileSize - suffixLength);
      requestedEnd = fileSize - 1;
    } else {
      start = Number.parseInt(match[1], 10);
      requestedEnd = match[2]
        ? Math.min(Number.parseInt(match[2], 10), fileSize - 1)
        : fileSize - 1;
      // Cap browser Range responses to bounded chunks so each HTTP 206 finishes quickly
      // and never hits cloud reverse-proxy idle/response timeouts; keep ?raw=1 unbounded for local ffmpeg.
      if (!isRawRequest) {
        requestedEnd = Math.min(requestedEnd, start + MAX_RANGE_CHUNK_BYTES - 1, fileSize - 1);
      }
    }

    if (
      Number.isNaN(start) ||
      Number.isNaN(requestedEnd) ||
      start > requestedEnd ||
      start >= fileSize
    ) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }

    selectSequentialLookahead(
      torrent,
      file,
      start,
      leaseId,
      Math.min(requestedEnd - start + 1, CRITICAL_WINDOW_BYTES)
    );

    const chunkSize = requestedEnd - start + 1;
    if (!isRawRequest) {
      trackActiveStream(torrent.infoHash, fileIndex, res);
    }

    res.writeHead(206, {
      ...getVideoCorsHeaders(req),
      ...cacheHeaders,
      'Content-Range': `bytes ${start}-${requestedEnd}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });

    const stream = file.createReadStream({ start, end: requestedEnd });
    let currentOffset = start;
    let lastLookaheadOffset = start;
    stream.on('data', (chunk: Buffer | Uint8Array) => {
      currentOffset += chunk.length;
      if (currentOffset - lastLookaheadOffset >= 2 * 1024 * 1024) {
        lastLookaheadOffset = currentOffset;
        touchTorrentActivity(torrent.infoHash);
        selectSequentialLookahead(torrent, file, currentOffset, leaseId);
      }
    });
    stream.on('error', (err: Error) => {
      if (req.destroyed || res.destroyed || err.message === 'Writable stream closed') return;
      console.error('Stream error:', err.message);
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    let leaseReleased = false;
    const cleanupStream = () => {
      stream.destroy();
      if (!leaseReleased) {
        leaseReleased = true;
        releaseViewerPieceLease(torrent, file, leaseId);
      }
    };
    req.on('close', cleanupStream);
    res.on('close', cleanupStream);
    res.on('finish', cleanupStream);
    stream.pipe(res);
  } else {
    selectSequentialLookahead(torrent, file, 0, leaseId);
    if (!isRawRequest) {
      trackActiveStream(torrent.infoHash, fileIndex, res);
    }

    res.writeHead(200, {
      ...getVideoCorsHeaders(req),
      ...cacheHeaders,
      'Accept-Ranges': 'bytes',
      'Content-Length': fileSize,
      'Content-Type': contentType,
    });

    const stream = file.createReadStream();
    let currentOffset = 0;
    let lastLookaheadOffset = 0;
    stream.on('data', (chunk: Buffer | Uint8Array) => {
      currentOffset += chunk.length;
      if (currentOffset - lastLookaheadOffset >= 2 * 1024 * 1024) {
        lastLookaheadOffset = currentOffset;
        touchTorrentActivity(torrent.infoHash);
        selectSequentialLookahead(torrent, file, currentOffset, leaseId);
      }
    });
    stream.on('error', (err: Error) => {
      if (req.destroyed || res.destroyed || err.message === 'Writable stream closed') return;
      console.error('Stream error:', err.message);
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    let leaseReleased = false;
    const cleanupStream = () => {
      stream.destroy();
      if (!leaseReleased) {
        leaseReleased = true;
        releaseViewerPieceLease(torrent, file, leaseId);
      }
    };
    req.on('close', cleanupStream);
    res.on('close', cleanupStream);
    res.on('finish', cleanupStream);
    stream.pipe(res);
  }
});

const stopSportsScheduler = startSportsScheduler();

const server = app.listen(PORT, () => {
  console.log(`ArvlFlix Backend running on http://localhost:${PORT}`);
  if (process.env.NODE_ENV === 'production' && ALLOWED_CORS_ORIGINS.length === 0) {
    console.warn(
      '[security] CORS_ORIGINS is not set in production; set CORS_ORIGINS to your frontend HTTPS origin to prevent third-party leeching.'
    );
  }
});

function shutdown(): void {
  console.log('Shutting down ArvlFlix backend & cleaning temp stream cache...');
  clearInterval(idleTimer);
  stopSportsScheduler();
  transcodeManager.cleanupAll();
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

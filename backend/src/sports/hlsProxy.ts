import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
import { Router, type Request, type Response } from 'express';
import {
  isBlockedHost,
  isSafePublicHttpUrlResolved,
  resolveAllowedCorsOrigin,
} from '../netSafety.js';
import { sportsStore } from './store.js';

export interface HlsChannelConfig {
  id: string;
  name: string;
  league: string;
  quality: 'HD' | 'SD';
  language: string;
  masterUrl: string;
  referer?: string;
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const ASSET_SIGNING_SECRET = crypto.randomBytes(32);

/**
 * Server-side stream registry.
 * External master .m3u8 URLs stay strictly on the backend and are never
 * exposed to the browser — clients only receive `id` and request `/proxy/:streamId`.
 */
export const HLS_STREAMS: Record<string, HlsChannelConfig> = {
  'nba-home-hd': {
    id: 'nba-home-hd',
    name: 'NBA Home',
    league: 'NBA',
    quality: 'HD',
    language: 'EN',
    masterUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  },
  'nba-home-sd': {
    id: 'nba-home-sd',
    name: 'Home Feed',
    league: 'NBA',
    quality: 'SD',
    language: 'EN',
    masterUrl:
      'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8',
  },
  'sports-hd-1': {
    id: 'sports-hd-1',
    name: 'HD Server',
    league: 'NBA',
    quality: 'HD',
    language: 'EN',
    masterUrl: 'https://test-streams.mux.dev/pts_shift/master.m3u8',
  },
  'sports-hd-2': {
    id: 'sports-hd-2',
    name: 'HD Server 2',
    league: 'NBA',
    quality: 'HD',
    language: 'EN',
    masterUrl:
      'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
  },
};

function signAssetUrl(streamId: string, assetUrl: string): string {
  return crypto
    .createHmac('sha256', ASSET_SIGNING_SECRET)
    .update(`${streamId}|${assetUrl}`)
    .digest('base64url');
}

function verifyAssetSignature(streamId: string, assetUrl: string, sig: string): boolean {
  if (!sig) return false;
  const expected = signAssetUrl(streamId, assetUrl);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function rewritePlaylistUrls(
  playlist: string,
  baseUpstreamUrl: string,
  proxyBasePath: string,
  streamId: string
): string {
  const resolveAndWrap = (rawUri: string): string => {
    const trimmed = rawUri.trim();
    if (!trimmed) return rawUri;
    try {
      const absolute = new URL(trimmed, baseUpstreamUrl).toString();
      const sig = signAssetUrl(streamId, absolute);
      return `${proxyBasePath}/asset?url=${encodeURIComponent(absolute)}&sig=${encodeURIComponent(sig)}`;
    } catch {
      return rawUri;
    }
  };

  return playlist
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        // Rewrite URI="..." inside #EXT-X-MEDIA, #EXT-X-KEY, #EXT-X-MAP, #EXT-X-I-FRAME-STREAM-INF
        return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => {
          return `URI="${resolveAndWrap(uri)}"`;
        });
      }
      return resolveAndWrap(trimmed);
    })
    .join('\n');
}

function isM3u8Response(contentType: string | undefined, upstreamUrl: string): boolean {
  const ct = (contentType || '').toLowerCase();
  if (ct.includes('mpegurl') || ct.includes('m3u8')) return true;
  try {
    return new URL(upstreamUrl).pathname.toLowerCase().endsWith('.m3u8');
  } catch {
    return false;
  }
}

export const hlsProxyRouter = Router();

/** Public channel metadata list (never leaks masterUrl). */
hlsProxyRouter.get('/api/proxy/streams', (_req: Request, res: Response) => {
  const channels = Object.values(HLS_STREAMS).map(
    ({ id, name, league, quality, language }) => ({
      id,
      name,
      league,
      quality,
      language,
    })
  );
  res.json(channels);
});

interface DynamicHlsEntry {
  masterUrl: string;
  referer?: string;
  expiresAt: number;
}

const DYNAMIC_HLS_TTL_MS = 30 * 60 * 1000;
const DYNAMIC_HLS_MAX = 500;
const dynamicHlsStreams = new Map<string, DynamicHlsEntry>();

export function registerDynamicHlsStream(
  id: string,
  masterUrl: string,
  referer?: string
): void {
  const now = Date.now();
  if (dynamicHlsStreams.size >= DYNAMIC_HLS_MAX) {
    for (const [k, v] of dynamicHlsStreams.entries()) {
      if (now >= v.expiresAt) dynamicHlsStreams.delete(k);
    }
    if (dynamicHlsStreams.size >= DYNAMIC_HLS_MAX) {
      const oldestKey = dynamicHlsStreams.keys().next().value;
      if (oldestKey) dynamicHlsStreams.delete(oldestKey);
    }
  }
  dynamicHlsStreams.set(id, {
    masterUrl,
    referer,
    expiresAt: now + DYNAMIC_HLS_TTL_MS,
  });
}

function resolveMirrorTarget(
  mirrorId: string
): { masterUrl: string; referer?: string } | null {
  const staticStream = HLS_STREAMS[mirrorId];
  if (staticStream) {
    return { masterUrl: staticStream.masterUrl, referer: staticStream.referer };
  }
  const dynamic = dynamicHlsStreams.get(mirrorId);
  if (dynamic) {
    if (Date.now() < dynamic.expiresAt) {
      return { masterUrl: dynamic.masterUrl, referer: dynamic.referer };
    }
    dynamicHlsStreams.delete(mirrorId);
  }
  const numericId = Number(mirrorId);
  if (Number.isInteger(numericId) && numericId > 0) {
    const source = sportsStore.getSourceById(numericId);
    if (source?.embed_url) {
      return { masterUrl: source.embed_url };
    }
  }
  return null;
}

async function proxyUpstreamUrl(
  req: Request,
  res: Response,
  upstreamUrl: string,
  streamId: string,
  proxyBasePath: string,
  referer?: string
): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  const onClose = () => controller.abort();
  req.on('close', onClose);

  try {
    if (!(await isSafePublicHttpUrlResolved(upstreamUrl))) {
      res.status(403).json({ error: 'Blocked upstream host' });
      return;
    }

    const headers: Record<string, string> = { 'User-Agent': UA };
    if (referer) headers.Referer = referer;
    if (typeof req.headers.range === 'string') {
      headers.Range = req.headers.range;
    }

    const upstream = await fetch(upstreamUrl, {
      headers,
      redirect: 'follow',
      signal: controller.signal,
    });

    const allowedOrigin = resolveAllowedCorsOrigin(req.headers.origin);
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      if (allowedOrigin !== '*') {
        res.setHeader('Vary', 'Origin');
      }
    }

    const contentType = upstream.headers.get('content-type') ?? undefined;
    const finalUrl = upstream.url || upstreamUrl;
    if (finalUrl !== upstreamUrl && !(await isSafePublicHttpUrlResolved(finalUrl))) {
      await upstream.body?.cancel().catch(() => {});
      res.status(403).json({ error: 'Blocked upstream redirect' });
      return;
    }

    if (!upstream.ok) {
      await upstream.body?.cancel().catch(() => {});
      res.status(upstream.status).end();
      return;
    }

    if (isM3u8Response(contentType, finalUrl)) {
      const playlist = await upstream.text();
      const rewritten = rewritePlaylistUrls(playlist, finalUrl, proxyBasePath, streamId);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.status(upstream.status).send(rewritten);
      return;
    }

    if (contentType) res.setHeader('Content-Type', contentType);
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);
    const acceptRanges = upstream.headers.get('accept-ranges');
    if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);

    res.status(upstream.status);

    if (!upstream.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(upstream.body as unknown as NodeWebReadableStream);
    nodeStream.on('error', () => {
      if (!res.writableEnded) res.end();
    });
    res.on('close', () => nodeStream.destroy());
    nodeStream.pipe(res);
  } catch (err) {
    if (!req.destroyed && !res.headersSent) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[hls-proxy] upstream error for ${streamId}:`, msg);
      res.status(502).json({ error: 'Failed to load upstream HLS resource' });
    }
  } finally {
    clearTimeout(timeout);
    req.off('close', onClose);
  }
}

async function handleMasterProxy(
  req: Request,
  res: Response,
  routePrefix: '/proxy' | '/api/proxy'
): Promise<void> {
  const streamId = String(req.params.streamId || req.params.mirrorId || '').trim();
  const stream = resolveMirrorTarget(streamId);
  if (!stream) {
    res.status(404).json({ error: 'Mirror not found', mirrorId: streamId });
    return;
  }

  let parsedMaster: URL;
  try {
    parsedMaster = new URL(stream.masterUrl);
    if (
      (parsedMaster.protocol !== 'http:' && parsedMaster.protocol !== 'https:') ||
      isBlockedHost(parsedMaster.hostname)
    ) {
      throw new Error('Blocked upstream host');
    }
  } catch {
    res.status(500).json({ error: 'Invalid upstream stream URL' });
    return;
  }

  await proxyUpstreamUrl(
    req,
    res,
    parsedMaster.toString(),
    streamId,
    `${routePrefix}/${encodeURIComponent(streamId)}`,
    stream.referer
  );
}

async function handleAssetProxy(
  req: Request,
  res: Response,
  routePrefix: '/proxy' | '/api/proxy'
): Promise<void> {
  const streamId = String(req.params.streamId || req.params.mirrorId || '').trim();
  const stream = resolveMirrorTarget(streamId);
  if (!stream) {
    res.status(404).json({ error: 'Mirror not found', mirrorId: streamId });
    return;
  }

  const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
  const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

  if (!verifyAssetSignature(streamId, rawUrl, sig)) {
    res.status(403).json({ error: 'Invalid asset signature' });
    return;
  }

  let parsedAsset: URL;
  try {
    parsedAsset = new URL(rawUrl);
    if (
      (parsedAsset.protocol !== 'http:' && parsedAsset.protocol !== 'https:') ||
      isBlockedHost(parsedAsset.hostname)
    ) {
      throw new Error('Unsupported or blocked asset url');
    }
  } catch {
    res.status(400).json({ error: 'Invalid asset url' });
    return;
  }

  await proxyUpstreamUrl(
    req,
    res,
    parsedAsset.toString(),
    streamId,
    `${routePrefix}/${encodeURIComponent(streamId)}`,
    stream.referer
  );
}

/** Master playlist proxy: GET /proxy/:streamId and GET /api/proxy/:mirrorId */
hlsProxyRouter.get('/proxy/:streamId', (req, res) => {
  void handleMasterProxy(req, res, '/proxy');
});
hlsProxyRouter.get('/api/proxy/:mirrorId', (req, res) => {
  void handleMasterProxy(req, res, '/api/proxy');
});

/** Nested variant playlist & media segment proxy */
hlsProxyRouter.get('/proxy/:streamId/asset', (req, res) => {
  void handleAssetProxy(req, res, '/proxy');
});
hlsProxyRouter.get('/api/proxy/:mirrorId/asset', (req, res) => {
  void handleAssetProxy(req, res, '/api/proxy');
});

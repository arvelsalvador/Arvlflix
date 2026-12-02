import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  createProxyMiddleware,
  responseInterceptor,
} from 'http-proxy-middleware';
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

function rewritePlaylistUrls(
  playlist: string,
  baseUpstreamUrl: string,
  proxyBasePath: string
): string {
  const resolveAndWrap = (rawUri: string): string => {
    const trimmed = rawUri.trim();
    if (!trimmed) return rawUri;
    try {
      const absolute = new URL(trimmed, baseUpstreamUrl).toString();
      return `${proxyBasePath}/asset?url=${encodeURIComponent(absolute)}`;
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

function resolveMirrorTarget(
  mirrorId: string
): { masterUrl: string; referer?: string } | null {
  const staticStream = HLS_STREAMS[mirrorId];
  if (staticStream) {
    return { masterUrl: staticStream.masterUrl, referer: staticStream.referer };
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

function handleMasterProxy(
  req: Request,
  res: Response,
  next: NextFunction,
  routePrefix: '/proxy' | '/api/proxy'
): void {
  const streamId = String(req.params.streamId || req.params.mirrorId || '').trim();
  const stream = resolveMirrorTarget(streamId);
  if (!stream) {
    res.status(404).json({ error: 'Mirror not found', mirrorId: streamId });
    return;
  }

  let parsedMaster: URL;
  try {
    parsedMaster = new URL(stream.masterUrl);
  } catch {
    res.status(500).json({ error: 'Invalid upstream stream URL' });
    return;
  }

  const proxy = createProxyMiddleware({
    target: parsedMaster.origin,
    changeOrigin: true,
    selfHandleResponse: true,
    pathRewrite: () => `${parsedMaster.pathname}${parsedMaster.search}`,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
      ...(stream.referer ? { Referer: stream.referer } : {}),
    },
    on: {
      proxyRes: responseInterceptor(async (responseBuffer, proxyRes, _req, resOut) => {
        resOut.setHeader('Access-Control-Allow-Origin', '*');
        resOut.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

        const status = proxyRes.statusCode ?? 502;
        if (status >= 400) {
          return responseBuffer;
        }

        const contentType = Array.isArray(proxyRes.headers['content-type'])
          ? proxyRes.headers['content-type'][0]
          : proxyRes.headers['content-type'];

        if (isM3u8Response(contentType, stream.masterUrl)) {
          resOut.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
          return rewritePlaylistUrls(
            responseBuffer.toString('utf8'),
            stream.masterUrl,
            `${routePrefix}/${encodeURIComponent(streamId)}`
          );
        }

        return responseBuffer;
      }),
      error: (err, _req, resOut) => {
        console.error(`[hls-proxy] master error for ${streamId}:`, err.message);
        if ('headersSent' in resOut && !resOut.headersSent) {
          (resOut as Response)
            .status(502)
            .json({ error: 'Failed to load upstream HLS manifest' });
        }
      },
    },
  });

  proxy(req, res, next);
}

function handleAssetProxy(
  req: Request,
  res: Response,
  next: NextFunction,
  routePrefix: '/proxy' | '/api/proxy'
): void {
  const streamId = String(req.params.streamId || req.params.mirrorId || '').trim();
  const stream = resolveMirrorTarget(streamId);
  if (!stream) {
    res.status(404).json({ error: 'Mirror not found', mirrorId: streamId });
    return;
  }

  const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
  let parsedAsset: URL;
  try {
    parsedAsset = new URL(rawUrl);
    if (parsedAsset.protocol !== 'http:' && parsedAsset.protocol !== 'https:') {
      throw new Error('Unsupported protocol');
    }
  } catch {
    res.status(400).json({ error: 'Invalid asset url' });
    return;
  }

  const isNestedPlaylist = parsedAsset.pathname.toLowerCase().endsWith('.m3u8');

  const proxy = createProxyMiddleware({
    target: parsedAsset.origin,
    changeOrigin: true,
    selfHandleResponse: isNestedPlaylist,
    pathRewrite: () => `${parsedAsset.pathname}${parsedAsset.search}`,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
      ...(stream.referer ? { Referer: stream.referer } : {}),
    },
    on: isNestedPlaylist
      ? {
          proxyRes: responseInterceptor(async (responseBuffer, proxyRes, _req, resOut) => {
            resOut.setHeader('Access-Control-Allow-Origin', '*');
            resOut.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            if ((proxyRes.statusCode ?? 502) >= 400) return responseBuffer;
            resOut.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
            return rewritePlaylistUrls(
              responseBuffer.toString('utf8'),
              parsedAsset.toString(),
              `${routePrefix}/${encodeURIComponent(streamId)}`
            );
          }),
          error: (err, _req, resOut) => {
            console.error(`[hls-proxy] variant error for ${streamId}:`, err.message);
            if ('headersSent' in resOut && !resOut.headersSent) {
              (resOut as Response)
                .status(502)
                .json({ error: 'Failed to load upstream HLS variant' });
            }
          },
        }
      : {
          proxyRes: (proxyRes) => {
            proxyRes.headers['access-control-allow-origin'] = '*';
          },
          error: (err, _req, resOut) => {
            console.error(`[hls-proxy] segment error for ${streamId}:`, err.message);
            if ('headersSent' in resOut && !resOut.headersSent) {
              (resOut as Response)
                .status(502)
                .json({ error: 'Failed to proxy media segment' });
            }
          },
        },
  });

  proxy(req, res, next);
}

/** Master playlist proxy: GET /proxy/:streamId and GET /api/proxy/:mirrorId */
hlsProxyRouter.get('/proxy/:streamId', (req, res, next) =>
  handleMasterProxy(req, res, next, '/proxy')
);
hlsProxyRouter.get('/api/proxy/:mirrorId', (req, res, next) =>
  handleMasterProxy(req, res, next, '/api/proxy')
);

/** Nested variant playlist & media segment proxy */
hlsProxyRouter.get('/proxy/:streamId/asset', (req, res, next) =>
  handleAssetProxy(req, res, next, '/proxy')
);
hlsProxyRouter.get('/api/proxy/:mirrorId/asset', (req, res, next) =>
  handleAssetProxy(req, res, next, '/api/proxy')
);

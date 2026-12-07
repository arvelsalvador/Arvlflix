import { Router, type NextFunction, type Request, type Response } from 'express';
import { fetchEventAnalytics } from './analytics.js';
import {
  fetchEventHighlights,
  fetchLeagueHighlights,
  pullFixtures,
} from './fixtures.js';
import { probeAll } from './health.js';
import {
  ensureMergedHighlights,
  streamMergedFile,
} from './highlightsMerger.js';
import { matchAll, matchOne } from './matcher.js';
import { pullOnDemandCatalogue } from './ondemand.js';
import { pullCatalogue } from './ppv.js';
import { sportplusClient } from './sportplus.js';
import { sportsStore } from './store.js';
import { fetchYoutubeHighlights } from './youtubeHighlights.js';

export const sportsRouter = Router();

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimitSources(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  if (rateBuckets.size > 200) {
    for (const [k, b] of rateBuckets.entries()) {
      if (now >= b.resetAt) rateBuckets.delete(k);
    }
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    next();
    return;
  }
  if (bucket.count >= RATE_MAX_REQUESTS) {
    res.status(429).json({ error: 'Too many requests' });
    return;
  }
  bucket.count += 1;
  next();
}

function mapMirror(s: ReturnType<typeof sportsStore.getSourcesForEvent>[number]) {
  const isHls = /\.m3u8(\?|$)/i.test(s.embed_url);
  return {
    id: s.id,
    provider: s.provider,
    label: s.label,
    url: isHls ? `/api/proxy/${s.id}` : s.embed_url,
    embed_url: isHls ? `/api/proxy/${s.id}` : s.embed_url,
    is_hls: isHls,
    health: s.health,
    manual: s.manual,
  };
}

function isLoopbackIp(ip?: string): boolean {
  if (!ip) return false;
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function checkIngestKey(req: Request, res: Response): boolean {
  const expected = process.env.INGEST_KEY?.trim();
  if (!expected) {
    // Without INGEST_KEY configured, only allow direct (non-proxied) loopback TCP connections.
    // Behind nginx (proxy_pass http://127.0.0.1:3001), external traffic sets x-forwarded-for / req.ip.
    const forwarded = Boolean(req.header('x-forwarded-for') || req.header('cf-connecting-ip'));
    if (forwarded || !isLoopbackIp(req.ip) || !isLoopbackIp(req.socket.remoteAddress)) {
      res.status(403).json({ error: 'Internal endpoints require INGEST_KEY or direct localhost access' });
      return false;
    }
    return true;
  }
  const provided = req.header('x-ingest-key')?.trim();
  if (provided !== expected) {
    res.status(401).json({ error: 'Invalid x-ingest-key' });
    return false;
  }
  return true;
}

sportsRouter.get('/api/sports/events', (req: Request, res: Response) => {
  const league = typeof req.query.league === 'string' ? req.query.league : undefined;
  const events = sportsStore.getEvents(league).map((e) => ({
    ...e,
    mirrors: sportsStore.getSourcesForEvent(e.slug).length,
  }));
  res.json(events);
});

sportsRouter.get('/api/sports/events/:slug', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '');
  const event = sportsStore.getEventBySlug(slug);
  if (!event) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }

  let sources = sportsStore.getSourcesForEvent(event.slug, 16);
  if (sources.length === 0 && event.status !== 'post') {
    await matchOne(event);
    sources = sportsStore.getSourcesForEvent(event.slug, 16);
  }

  const [highlights, youtubeHighlights] =
    event.status === 'post'
      ? await Promise.all([
          fetchEventHighlights(event.league, event.espn_id, event),
          fetchYoutubeHighlights(event),
        ])
      : [[], []];

  res.set('Cache-Control', 'public, max-age=30');
  res.json({
    ...event,
    highlights,
    youtube_highlights: youtubeHighlights,
    mirrors: sources.map(mapMirror),
  });
});

sportsRouter.get('/api/sports/events/:slug/analytics', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '');
  const event = sportsStore.getEventBySlug(slug);
  if (!event) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  const analytics = await fetchEventAnalytics(event);
  const maxAge = event.status === 'in' ? 20 : 300;
  res.set('Cache-Control', `public, max-age=${maxAge}`);
  res.json(analytics);
});

sportsRouter.get('/api/sports/highlights/:league', async (req: Request, res: Response) => {
  const league = String(req.params.league || '').trim().toLowerCase();
  if (league !== 'boxing' && league !== 'ufc') {
    res.status(404).json({ error: 'Highlights feed not available for this league' });
    return;
  }
  const clips = await fetchLeagueHighlights(league, 12);
  res.set('Cache-Control', 'public, max-age=300');
  res.json(clips);
});

sportsRouter.get('/api/sports/events/:slug/highlights', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '');
  const event = sportsStore.getEventBySlug(slug);
  if (!event) {
    res.sendStatus(404);
    return;
  }
  const highlights = await fetchEventHighlights(event.league, event.espn_id, event);
  res.set('Cache-Control', 'public, max-age=300');
  res.json(highlights);
});

sportsRouter.get('/api/sports/events/:slug/highlights/merged', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '');
  const event = sportsStore.getEventBySlug(slug);
  if (!event) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  const highlights = await fetchEventHighlights(event.league, event.espn_id, event);
  if (highlights.length === 0) {
    res.status(404).json({ error: 'No highlights available for this event' });
    return;
  }
  try {
    const merged = await ensureMergedHighlights(event.slug, highlights);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      url: `/api/sports/events/${encodeURIComponent(event.slug)}/highlights/merged.mp4`,
      totalDuration: merged.totalDuration,
      clipCount: merged.clipCount,
      chapters: merged.chapters,
    });
  } catch (err) {
    console.error('[sports:highlights] merge failed:', err);
    res.status(500).json({ error: 'Failed to merge highlight clips' });
  }
});

sportsRouter.get('/api/sports/events/:slug/highlights/merged.mp4', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '');
  const event = sportsStore.getEventBySlug(slug);
  if (!event) {
    res.sendStatus(404);
    return;
  }
  const highlights = await fetchEventHighlights(event.league, event.espn_id, event);
  if (highlights.length === 0) {
    res.sendStatus(404);
    return;
  }
  try {
    const merged = await ensureMergedHighlights(event.slug, highlights);
    streamMergedFile(req, res, merged.filePath);
  } catch (err) {
    console.error('[sports:highlights] stream failed:', err);
    res.sendStatus(500);
  }
});

sportsRouter.get(
  '/api/sports/events/:slug/sources',
  rateLimitSources,
  async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '');
    const event = sportsStore.getEventBySlug(slug);
    if (!event) {
      res.sendStatus(404);
      return;
    }

    let sources = sportsStore.getSourcesForEvent(event.slug, 16);
    if (sources.length === 0) {
      await matchOne(event);
      sources = sportsStore.getSourcesForEvent(event.slug, 16);
    }

    res.set('Cache-Control', 'public, max-age=30');
    res.json(sources.map(mapMirror));
  }
);

sportsRouter.post('/internal/events', (req: Request, res: Response) => {
  if (!checkIngestKey(req, res)) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const slug = String(body.slug ?? '').trim();
  const league = String(body.league ?? '').trim().toLowerCase();
  const home = String(body.home ?? '').trim();
  const away = String(body.away ?? '').trim();
  if (!slug || !league || !home || !away) {
    res.status(400).json({ error: 'slug, league, home, and away are required' });
    return;
  }
  const event = sportsStore.upsertEvent({
    slug,
    league,
    home,
    away,
    home_logo: typeof body.home_logo === 'string' ? body.home_logo : null,
    away_logo: typeof body.away_logo === 'string' ? body.away_logo : null,
    starts_at:
      typeof body.starts_at === 'string' ? body.starts_at : new Date().toISOString(),
    status: typeof body.status === 'string' ? body.status : 'in',
    espn_id: typeof body.espn_id === 'string' ? body.espn_id : null,
  });
  res.status(201).json(event);
});

sportsRouter.post('/internal/events/:slug/sources', (req: Request, res: Response) => {
  if (!checkIngestKey(req, res)) return;
  const slug = String(req.params.slug || '').trim();
  const body = (req.body ?? {}) as Record<string, unknown>;
  const embedUrl = String(body.embed_url ?? body.url ?? '').trim();
  if (!slug || !embedUrl) {
    res.status(400).json({ error: 'slug and embed_url are required' });
    return;
  }
  const source = sportsStore.upsertSource({
    event_slug: slug,
    provider: typeof body.provider === 'string' ? body.provider : 'manual',
    source_id: typeof body.source_id === 'string' ? body.source_id : null,
    label: typeof body.label === 'string' ? body.label : 'Manual Mirror',
    embed_url: embedUrl,
    health: 100,
    manual: true,
  });
  res.status(201).json(source);
});

sportsRouter.delete('/internal/sports/sources', (req: Request, res: Response) => {
  if (!checkIngestKey(req, res)) return;
  const removed = sportsStore.clearNonManualSources();
  res.json({ removed, counts: sportsStore.getCounts() });
});

sportsRouter.post('/internal/sports/sync', async (req: Request, res: Response) => {
  if (!checkIngestKey(req, res)) return;
  const fixtures = await pullFixtures();
  const [ppvCandidates, onDemandCandidates] = await Promise.all([
    pullCatalogue(),
    pullOnDemandCatalogue(),
  ]);
  const candidates = ppvCandidates + onDemandCandidates;
  const matched = await matchAll();
  const health = await probeAll();
  res.json({ fixtures, candidates, matched, health, counts: sportsStore.getCounts() });
});

// ---------------------------------------------------------------------------
// Sportplus (apisplus.live) — fixtures, live scores, odds & bookmaker links
// ---------------------------------------------------------------------------

sportsRouter.get('/api/sports/sportplus/sidebar', async (req: Request, res: Response) => {
  const lang = typeof req.query.lang === 'string' ? req.query.lang : 'en';
  const sidebar = await sportplusClient.getSidebar(lang);
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(sidebar);
});

sportsRouter.get('/api/sports/sportplus/dictionary-zone', async (req: Request, res: Response) => {
  const lang = typeof req.query.lang === 'string' ? req.query.lang : 'en';
  const zone = await sportplusClient.getDictionaryZone(lang);
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(zone);
});

sportsRouter.get('/api/sports/sportplus/matches', async (req: Request, res: Response) => {
  const lang = typeof req.query.lang === 'string' ? req.query.lang : 'en';
  const sportId = req.query.sport_id !== undefined ? Number(req.query.sport_id) : undefined;
  const tournamentId =
    req.query.tournament_id !== undefined ? Number(req.query.tournament_id) : undefined;
  const offset = req.query.offset !== undefined ? Number(req.query.offset) : 0;

  const result = await sportplusClient.getTourneyMatches({
    sportId,
    tournamentId,
    lang,
    offset,
  });
  const hasLive = result.items.some((item) => item.is_live);
  res.set('Cache-Control', `public, max-age=${hasLive ? 30 : 300}`);
  res.json(result);
});

sportsRouter.get('/api/sports/sportplus/matches/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const sportId = Number(req.query.sport_id);
  const tournamentId = Number(req.query.tournament_id);
  if (!Number.isFinite(id) || !Number.isFinite(sportId) || !Number.isFinite(tournamentId)) {
    res.status(400).json({ error: 'id, sport_id, and tournament_id must be valid numbers' });
    return;
  }

  const lang = typeof req.query.lang === 'string' ? req.query.lang : 'en';
  // Forward viewer country code ONLY when explicitly geolocated (e.g. Cloudflare/Vercel header or query param)
  const rawCc =
    typeof req.query.cc === 'string'
      ? req.query.cc
      : req.header('cf-ipcountry') || req.header('x-vercel-ip-country') || '';
  const cc = /^[a-z]{2}$/i.test(rawCc.trim()) && rawCc.trim().toUpperCase() !== 'XX'
    ? rawCc.trim().toLowerCase()
    : null;
  const pbp = typeof req.query.pbp === 'string' && req.query.pbp.trim() ? req.query.pbp.trim() : null;

  const detail = await sportplusClient.getMatchView({
    id,
    sportId,
    tournamentId,
    lang,
    cc,
    pbp,
  });

  if (!detail) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }

  res.set('Cache-Control', `public, max-age=${detail.is_live ? 20 : 600}`);
  res.json(detail);
});

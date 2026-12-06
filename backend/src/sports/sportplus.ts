/**
 * Sportplus (apisplus.live) client — fixtures, live scores, odds, bookmaker links,
 * and in-region HLS streams (`item.ls`).
 *
 * ---------------------------------------------------------------------------
 * LIVE STREAM SOURCE DISCOVERY:
 *   - There is NO separate channel endpoint on apisplus.live (confirmed 404s:
 *     /matches/chan, /matches/stream, /matches/player, /chan/view, /channels/view).
 *   - Instead, `GET /v3.1/matches/view?...&has_regions=1` returns direct `.m3u8`
 *     HLS master playlist URLs in `item.ls[]` when `item.has_chan === 1` and the
 *     viewer is in-region (`resolve.regions`).
 *   - Those `.m3u8` URLs are registered server-side in `hlsProxy.ts` and played
 *     ad-free through `/api/proxy/sp-{id}-{idx}` — raw URLs stay on the backend.
 *   - Trap: `item.streams[].url` (e.g. `src/26`, `/src/262/...`, `go/358/...`)
 *     is an affiliate bookmaker landing page on the shard web host, NOT an embed.
 *     Always resolve against the active shard origin, preserve `?pbp=`, and open
 *     in a new tab.
 * ---------------------------------------------------------------------------
 */

import { registerDynamicHlsStream } from './hlsProxy.js';

export const SPORTPLUS_API_BASE = 'https://apisplus.live/v3.1';
export const SPORTPLUS_STATIC_BASE = 'https://apisplus.live/v3';
export const SPORTPLUS_SHARDS = ['en97', 'en1', 'de1'] as const;

export type SportplusShard = (typeof SPORTPLUS_SHARDS)[number];

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const TTL_SIDEBAR_MS = 24 * 60 * 60 * 1000; // 24h
const TTL_LIST_LIVE_MS = 30 * 1000; // 30s
const TTL_LIST_IDLE_MS = 5 * 60 * 1000; // 5m
const TTL_DETAIL_LIVE_MS = 20 * 1000; // 20s
const TTL_DETAIL_IDLE_MS = 10 * 60 * 1000; // 10m (hard max)

const BACKOFF_429_MS = [1_000, 2_000, 4_000, 8_000] as const;
const MAX_SHARD_ROTATIONS = 2;

export interface SportplusTournament {
  id: number;
  name: string;
  alias?: string | null;
  priority?: number;
  cs?: { live?: number; not_started?: number };
}

export interface SportplusSidebarSport {
  id: number | string;
  name: string;
  alias?: string | null;
  type?: string;
  priority?: number;
  cs?: { live?: number; not_started?: number };
  tournaments: SportplusTournament[];
}

export interface SportplusTeam {
  pk_id: number;
  name: string;
  code?: string | null;
}

export interface SportplusOddEntry {
  type?: number;
  display?: string;
  oddsMarket?: number;
  oddsMarketView?: Record<string, string>;
  isBlocked?: boolean;
  parameter?: number;
}

export interface SportplusOddsBlock {
  k?: string;
  b?: { id?: number; url?: string };
  e?: SportplusOddEntry[];
}

export interface SportplusBookmakerLink {
  id: number | string;
  name: string;
  url: string;
  logo?: string | null;
}

export interface SportplusPeriodScore {
  period: number;
  home: number | null;
  away: number | null;
}

export interface SportplusFixture {
  id: number;
  name: string;
  sport_id: number;
  tournament_id: number;
  home: SportplusTeam;
  away: SportplusTeam;
  start: string;
  status: string; // 'live' | 'not_started' | 'finished' | etc.
  is_live: boolean;
  time_sec: number | null;
  score: SportplusPeriodScore[];
  home_score: number | null;
  away_score: number | null;
  odds: SportplusOddsBlock | null;
  has_chan: boolean;
}

export interface SportplusRegion {
  code: string;
  name: string;
}

export interface SportplusHlsStream {
  id: string;
  label: string;
}

export interface SportplusMatchDetail extends SportplusFixture {
  end: string | null;
  uri: string | null;
  sport_name: string | null;
  tournament_name: string | null;
  main_odds: SportplusOddEntry[];
  /** Affiliate bookmaker links (NOT video embeds — open in new tab). */
  bookmaker_links: SportplusBookmakerLink[];
  /** Proxied ad-free HLS streams from `item.ls` (only populated when in-region). */
  hls_streams: SportplusHlsStream[];
  regions: SportplusRegion[];
  detected_cc: string | null;
  viewer_cc: string | null;
  in_region: boolean;
  player_available: boolean;
  shard: SportplusShard;
}

export interface SportplusFetchDeps {
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  nowImpl?: () => number;
  shards?: readonly SportplusShard[];
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  lastGoodAt: number;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function shardOrigin(shard: SportplusShard | string): string {
  return `https://${shard}.sportplus.watch`;
}

export function buildSportplusHeaders(shard: SportplusShard | string): Record<string, string> {
  const origin = shardOrigin(shard);
  return {
    'User-Agent': BROWSER_UA,
    Origin: origin,
    Referer: `${origin}/`,
    Accept: 'application/json, text/plain, */*',
  };
}

/**
 * Resolve a Sportplus affiliate stream link (`src/26`, `/src/262/...`, `go/358/...`)
 * against the shard web host while preserving any `?pbp=...` query parameter.
 */
export function resolveBookmakerUrl(
  rawUrl: string,
  shard: SportplusShard | string,
  pbp?: string | null
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const base = `${shardOrigin(shard)}/`;
    const resolved = new URL(trimmed, base);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    if (pbp && !resolved.searchParams.has('pbp')) {
      resolved.searchParams.set('pbp', pbp);
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

export function isViewerInRegion(
  viewerCc: string | null | undefined,
  regions: SportplusRegion[]
): boolean {
  if (!viewerCc || regions.length === 0) return false;
  const norm = viewerCc.trim().toLowerCase();
  if (!norm) return false;
  return regions.some((r) => r.code.trim().toLowerCase() === norm);
}

/**
 * Parse Angular TransferState JSON embedded in `<script id="sportplus-state">`.
 */
export function parseSportplusStateHtml(html: string): Record<string, unknown> | null {
  const match = html.match(
    /<script[^>]*\bid=["']sportplus-state["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (!match?.[1]) return null;
  const decoded = match[1]
    .replace(/&q;/g, '"')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;|&apos;/g, "'");
  try {
    const parsed = JSON.parse(decoded);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function normalizeTeam(raw: unknown): SportplusTeam {
  const r = asRecord(raw);
  return {
    pk_id: Number(r?.pk_id ?? 0),
    name: typeof r?.name === 'string' ? r.name : 'TBD',
    code: typeof r?.code === 'string' ? r.code : null,
  };
}

function parseScores(
  rawScore: unknown,
  homePkId: number,
  awayPkId: number
): { periods: SportplusPeriodScore[]; homeTotal: number | null; awayTotal: number | null } {
  if (!Array.isArray(rawScore) || rawScore.length === 0) {
    return { periods: [], homeTotal: null, awayTotal: null };
  }

  const parsed: Array<{ rawP: number | null; home: number | null; away: number | null }> = [];
  for (const entry of rawScore) {
    const r = asRecord(entry);
    if (!r) continue;
    const hRaw = r[String(homePkId)];
    const aRaw = r[String(awayPkId)];
    const home = typeof hRaw === 'number' && !Number.isNaN(hRaw) ? hRaw : null;
    const away = typeof aRaw === 'number' && !Number.isNaN(aRaw) ? aRaw : null;
    const rawP = typeof r.p === 'number' ? r.p : null;
    parsed.push({ rawP, home, away });
  }

  if (parsed.length === 0) {
    return { periods: [], homeTotal: null, awayTotal: null };
  }

  // Sportplus often includes a leading total entry (p === 0 or p omitted while periods follow,
  // or first entry equals the sum of the remaining period entries). Avoid double-counting it.
  const first = parsed[0];
  const rest = parsed.slice(1);
  const restHasTotals =
    rest.length > 0 && rest.every((e) => e.home !== null && e.away !== null);
  const restHomeSum = restHasTotals ? rest.reduce((acc, e) => acc + (e.home ?? 0), 0) : null;
  const restAwaySum = restHasTotals ? rest.reduce((acc, e) => acc + (e.away ?? 0), 0) : null;

  const firstIsTotal =
    first.rawP === 0 ||
    (first.rawP === null && rest.some((e) => e.rawP !== null && e.rawP > 0)) ||
    (restHasTotals &&
      first.home !== null &&
      first.away !== null &&
      first.home === restHomeSum &&
      first.away === restAwaySum);

  if (firstIsTotal) {
    const periods: SportplusPeriodScore[] = rest.map((e, idx) => ({
      period: e.rawP && e.rawP > 0 ? e.rawP : idx + 1,
      home: e.home,
      away: e.away,
    }));
    return {
      periods,
      homeTotal: first.home,
      awayTotal: first.away,
    };
  }

  const periods: SportplusPeriodScore[] = parsed.map((e, idx) => ({
    period: e.rawP && e.rawP > 0 ? e.rawP : idx + 1,
    home: e.home,
    away: e.away,
  }));

  let homeSum = 0;
  let awaySum = 0;
  let hasNumeric = false;
  for (const p of periods) {
    if (p.home !== null && p.away !== null) {
      homeSum += p.home;
      awaySum += p.away;
      hasNumeric = true;
    }
  }

  return {
    periods,
    homeTotal: hasNumeric ? homeSum : null,
    awayTotal: hasNumeric ? awaySum : null,
  };
}

function isLiveStatus(status: unknown): boolean {
  const s = String(status ?? '').toLowerCase();
  return s === 'live' || s === 'in' || s === 'started';
}

function normalizeFixture(raw: unknown): SportplusFixture | null {
  const r = asRecord(raw);
  if (!r || r.id === undefined || r.id === null) return null;
  const id = Number(r.id);
  if (!Number.isFinite(id)) return null;

  const home = normalizeTeam(r.home);
  const away = normalizeTeam(r.away);
  const { periods, homeTotal, awayTotal } = parseScores(r.score, home.pk_id, away.pk_id);
  const status = typeof r.status === 'string' ? r.status : 'not_started';

  return {
    id,
    name:
      typeof r.name === 'string' && r.name.trim()
        ? r.name.trim()
        : `${home.name} — ${away.name}`,
    sport_id: Number(r.sport_id ?? 0),
    tournament_id: Number(r.tournament_id ?? 0),
    home,
    away,
    start: typeof r.start === 'string' ? r.start : '',
    status,
    is_live: isLiveStatus(status),
    time_sec: typeof r.time_sec === 'number' ? r.time_sec : null,
    score: periods,
    home_score: homeTotal,
    away_score: awayTotal,
    odds: asRecord(r.odds) as SportplusOddsBlock | null,
    has_chan: Number(r.has_chan ?? 0) === 1,
  };
}

export class SportplusClient {
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;
  private readonly nowImpl: () => number;
  private readonly shards: readonly SportplusShard[];
  private activeShardIndex = 0;
  private readonly cache = new Map<string, CacheEntry<unknown>>();

  constructor(deps: SportplusFetchDeps = {}) {
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.sleepImpl = deps.sleepImpl ?? defaultSleep;
    this.nowImpl = deps.nowImpl ?? (() => Date.now());
    this.shards = deps.shards && deps.shards.length > 0 ? deps.shards : SPORTPLUS_SHARDS;
  }

  public getActiveShard(): SportplusShard {
    return this.shards[this.activeShardIndex % this.shards.length];
  }

  private getFresh<T>(key: string): T | null {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;
    return this.nowImpl() < entry.expiresAt ? entry.value : null;
  }

  private getLastGood<T>(key: string): T | null {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;
    return entry ? entry.value : null;
  }

  private setCache<T>(key: string, value: T, ttlMs: number): void {
    const now = this.nowImpl();
    this.cache.set(key, {
      value,
      expiresAt: now + ttlMs,
      lastGoodAt: now,
    });
  }

  /**
   * Single-shard fetch with:
   * - 429 exponential backoff (1s, 2s, 4s, 8s — 4 tries total)
   * - HTTP 200 + `null` body treated as error -> retried once, then throws
   */
  private async fetchJsonOnShard(url: string, shard: SportplusShard): Promise<unknown> {
    const headers = buildSportplusHeaders(shard);
    let nullRetries = 0;

    for (let attempt = 0; attempt < BACKOFF_429_MS.length; attempt++) {
      const response = await this.fetchImpl(url, {
        headers,
        signal: AbortSignal.timeout(12_000),
      });

      if (response.status === 429) {
        if (attempt < BACKOFF_429_MS.length - 1) {
          await this.sleepImpl(BACKOFF_429_MS[attempt]);
          continue;
        }
        throw new Error(`Sportplus HTTP 429 after ${BACKOFF_429_MS.length} tries`);
      }

      if (!response.ok) {
        throw new Error(`Sportplus HTTP ${response.status} on ${shard}`);
      }

      const data: unknown = await response.json();
      if (data === null || data === undefined) {
        if (nullRetries === 0) {
          nullRetries += 1;
          attempt -= 1; // retry once on 200 + null without consuming 429 budget
          continue;
        }
        throw new Error(`Sportplus returned 200 + null on ${shard}`);
      }

      return data;
    }

    throw new Error(`Sportplus request exhausted retries on ${shard}`);
  }

  /**
   * Fetch JSON from API, rotating across shards up to MAX_SHARD_ROTATIONS (2) on failure.
   */
  private async fetchWithShardRotation(
    url: string
  ): Promise<{ data: unknown; shard: SportplusShard }> {
    const maxAttempts = Math.min(this.shards.length, MAX_SHARD_ROTATIONS + 1);
    let lastError: unknown;

    for (let rot = 0; rot < maxAttempts; rot++) {
      const idx = (this.activeShardIndex + rot) % this.shards.length;
      const shard = this.shards[idx];
      try {
        const data = await this.fetchJsonOnShard(url, shard);
        this.activeShardIndex = idx;
        return { data, shard };
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError ?? new Error('All Sportplus shards failed');
  }

  /**
   * Fallback: fetch shard page HTML and extract `#sportplus-state` JSON.
   */
  private async fetchHtmlStateFallback(
    pagePath = '/'
  ): Promise<{ state: Record<string, unknown>; shard: SportplusShard } | null> {
    const maxAttempts = Math.min(this.shards.length, MAX_SHARD_ROTATIONS + 1);
    const normalizedPath = pagePath.startsWith('/') ? pagePath : `/${pagePath}`;

    for (let rot = 0; rot < maxAttempts; rot++) {
      const idx = (this.activeShardIndex + rot) % this.shards.length;
      const shard = this.shards[idx];
      try {
        const url = `${shardOrigin(shard)}${normalizedPath}`;
        const res = await this.fetchImpl(url, {
          headers: {
            'User-Agent': BROWSER_UA,
            Accept: 'text/html,application/xhtml+xml',
          },
          signal: AbortSignal.timeout(12_000),
        });
        if (!res.ok) continue;
        const html = await res.text();
        const state = parseSportplusStateHtml(html);
        if (state) {
          this.activeShardIndex = idx;
          return { state, shard };
        }
      } catch {
        // try next shard
      }
    }
    return null;
  }

  public async getSidebar(lang = 'en'): Promise<SportplusSidebarSport[]> {
    const safeLang = /^[a-z]{2,5}$/i.test(lang) ? lang.toLowerCase() : 'en';
    const cacheKey = `sidebar:${safeLang}`;
    const fresh = this.getFresh<SportplusSidebarSport[]>(cacheKey);
    if (fresh) return fresh;

    const url = `${SPORTPLUS_STATIC_BASE}/${safeLang}/sidebar.json`;
    try {
      const { data } = await this.fetchWithShardRotation(url);
      if (Array.isArray(data)) {
        const list = data
          .map((raw) => asRecord(raw))
          .filter((r): r is Record<string, unknown> => Boolean(r))
          .map((r) => ({
            id: (r.id as number | string) ?? '',
            name: String(r.name ?? ''),
            alias: typeof r.alias === 'string' ? r.alias : null,
            type: typeof r.type === 'string' ? r.type : undefined,
            priority: typeof r.priority === 'number' ? r.priority : undefined,
            cs: asRecord(r.cs) as { live?: number; not_started?: number } | undefined,
            tournaments: Array.isArray(r.tournaments)
              ? (r.tournaments as SportplusTournament[])
              : [],
          }));
        this.setCache(cacheKey, list, TTL_SIDEBAR_MS);
        return list;
      }
    } catch {
      // fall through to HTML state fallback
    }

    const htmlFallback = await this.fetchHtmlStateFallback('/');
    const stateSidebar = htmlFallback?.state[`sp-fs:/v3/${safeLang}/sidebar.json`];
    if (Array.isArray(stateSidebar)) {
      const list = stateSidebar as SportplusSidebarSport[];
      this.setCache(cacheKey, list, TTL_SIDEBAR_MS);
      return list;
    }

    return this.getLastGood<SportplusSidebarSport[]>(cacheKey) ?? [];
  }

  public async getDictionaryZone(lang = 'en'): Promise<Record<string, unknown>> {
    const safeLang = /^[a-z]{2,5}$/i.test(lang) ? lang.toLowerCase() : 'en';
    const cacheKey = `dict-zone:${safeLang}`;
    const fresh = this.getFresh<Record<string, unknown>>(cacheKey);
    if (fresh) return fresh;

    const url = `${SPORTPLUS_API_BASE}/dictionary-zone?lang=${encodeURIComponent(safeLang)}`;
    try {
      const { data } = await this.fetchWithShardRotation(url);
      const record = asRecord(data);
      if (record) {
        this.setCache(cacheKey, record, TTL_SIDEBAR_MS);
        return record;
      }
    } catch {
      // fall through to HTML state
    }

    const htmlFallback = await this.fetchHtmlStateFallback('/');
    const stateEntry = asRecord(
      htmlFallback?.state[`sp-api:GET:/v3.1/dictionary-zone?lang=${safeLang}`]
    );
    const body = asRecord(stateEntry?.body);
    if (body) {
      this.setCache(cacheKey, body, TTL_SIDEBAR_MS);
      return body;
    }

    return this.getLastGood<Record<string, unknown>>(cacheKey) ?? {};
  }

  public async getTourneyMatches(opts: {
    sportId?: number;
    tournamentId?: number;
    lang?: string;
    offset?: number;
  }): Promise<{ items: SportplusFixture[]; shard: SportplusShard; source: string }> {
    const lang = opts.lang && /^[a-z]{2,5}$/i.test(opts.lang) ? opts.lang.toLowerCase() : 'en';
    const offset = Number.isFinite(opts.offset) ? Math.max(0, Number(opts.offset)) : 0;
    const hasTourney =
      Number.isFinite(opts.sportId) &&
      Number.isFinite(opts.tournamentId) &&
      Number(opts.sportId) > 0 &&
      Number(opts.tournamentId) > 0;

    const cacheKey = hasTourney
      ? `tourney:${lang}:${opts.sportId}:${opts.tournamentId}:${offset}`
      : `index:${lang}:${offset}`;
    const fresh = this.getFresh<{
      items: SportplusFixture[];
      shard: SportplusShard;
      source: string;
    }>(cacheKey);
    if (fresh) return fresh;

    const apiPath = hasTourney
      ? `/matches/tourney?fw=3.1&lang=${lang}&lcfg=${lang}&offset=${offset}&sport_id=${opts.sportId}&tournament_id=${opts.tournamentId}`
      : `/matches/index?fw=3.1&lang=${lang}&lcfg=${lang}&offset=${offset}`;
    const url = `${SPORTPLUS_API_BASE}${apiPath}`;

    try {
      const { data, shard } = await this.fetchWithShardRotation(url);
      const record = asRecord(data);
      const rawItems = Array.isArray(record?.items) ? record.items : [];
      const items = rawItems
        .map(normalizeFixture)
        .filter((f): f is SportplusFixture => f !== null);
      const hasLive = items.some((i) => i.is_live);
      const result = { items, shard, source: 'api' };
      this.setCache(cacheKey, result, hasLive ? TTL_LIST_LIVE_MS : TTL_LIST_IDLE_MS);
      return result;
    } catch {
      // fall through to HTML state
    }

    const htmlFallback = await this.fetchHtmlStateFallback('/');
    if (htmlFallback) {
      const stateKey = `sp-api:GET:/v3.1${apiPath}`;
      const stateEntry = asRecord(htmlFallback.state[stateKey]);
      const body = asRecord(stateEntry?.body);
      const rawItems = Array.isArray(body?.items) ? body.items : [];
      if (rawItems.length > 0) {
        const items = rawItems
          .map(normalizeFixture)
          .filter((f): f is SportplusFixture => f !== null);
        const hasLive = items.some((i) => i.is_live);
        const result = { items, shard: htmlFallback.shard, source: 'html-state' };
        this.setCache(cacheKey, result, hasLive ? TTL_LIST_LIVE_MS : TTL_LIST_IDLE_MS);
        return result;
      }
    }

    const lastGood = this.getLastGood<{
      items: SportplusFixture[];
      shard: SportplusShard;
      source: string;
    }>(cacheKey);
    if (lastGood) return { ...lastGood, source: 'stale-cache' };

    return { items: [], shard: this.getActiveShard(), source: 'empty' };
  }

  public async getMatchView(opts: {
    id: number;
    sportId: number;
    tournamentId: number;
    lang?: string;
    cc?: string | null;
    pbp?: string | null;
  }): Promise<SportplusMatchDetail | null> {
    const lang = opts.lang && /^[a-z]{2,5}$/i.test(opts.lang) ? opts.lang.toLowerCase() : 'en';
    const cc =
      opts.cc && /^[a-z]{2}$/i.test(opts.cc.trim()) ? opts.cc.trim().toLowerCase() : null;
    const cacheKey = `view:${lang}:${opts.id}:${opts.sportId}:${opts.tournamentId}:${cc ?? ''}:${opts.pbp ?? ''}`;

    const fresh = this.getFresh<SportplusMatchDetail>(cacheKey);
    if (fresh) return fresh;

    const params = new URLSearchParams({
      id: String(opts.id),
      sport_id: String(opts.sportId),
      tournament_id: String(opts.tournamentId),
      lang,
      lcfg: lang,
      fw: '3.1',
      has_regions: '1',
    });
    // Send `cc` ONLY when geolocated
    if (cc) params.set('cc', cc);

    const apiPath = `/matches/view?${params.toString()}`;
    const url = `${SPORTPLUS_API_BASE}${apiPath}`;

    const buildDetail = (
      payload: Record<string, unknown>,
      shard: SportplusShard
    ): SportplusMatchDetail | null => {
      const rawItem = asRecord(payload.item);
      if (!rawItem) return null;
      const base = normalizeFixture(rawItem);
      if (!base) return null;

      const resolve = asRecord(payload.resolve);
      const pageSport = asRecord(resolve?.pageSport);
      const pageTournament = asRecord(resolve?.pageTournament);
      const rawRegions = Array.isArray(resolve?.regions) ? resolve.regions : [];
      const regions: SportplusRegion[] = rawRegions
        .map((r) => asRecord(r))
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r.code === 'string'))
        .map((r) => ({
          code: String(r.code).toLowerCase(),
          name: typeof r.name === 'string' ? r.name : String(r.code).toUpperCase(),
        }));

      const detectedCc =
        typeof resolve?.cc === 'string' && resolve.cc.trim()
          ? resolve.cc.trim().toLowerCase()
          : null;
      const effectiveViewerCc = cc ?? detectedCc;

      const rawStreams = Array.isArray(rawItem.streams) ? rawItem.streams : [];
      const bookmakerLinks: SportplusBookmakerLink[] = [];
      for (const s of rawStreams) {
        const sr = asRecord(s);
        if (!sr || typeof sr.url !== 'string') continue;
        const resolvedUrl = resolveBookmakerUrl(sr.url, shard, opts.pbp);
        if (!resolvedUrl) continue;
        const logoRaw =
          typeof sr.logo5 === 'string'
            ? sr.logo5
            : typeof sr.logo === 'string'
              ? sr.logo
              : null;
        bookmakerLinks.push({
          id: (sr.id as number | string) ?? bookmakerLinks.length + 1,
          name: typeof sr.name === 'string' && sr.name.trim() ? sr.name.trim() : 'Watch',
          url: resolvedUrl,
          logo: logoRaw ? `${shardOrigin(shard)}${logoRaw.startsWith('/') ? logoRaw : `/${logoRaw}`}` : null,
        });
      }

      const mainOdds = Array.isArray(rawItem.main_odds)
        ? (rawItem.main_odds as SportplusOddEntry[])
        : Array.isArray(base.odds?.e)
          ? base.odds.e
          : [];

      const inRegion = isViewerInRegion(effectiveViewerCc, regions);
      const hlsStreams: SportplusHlsStream[] = [];
      if (inRegion && Array.isArray(rawItem.ls)) {
        const seenHls = new Set<string>();
        const referer = `${shardOrigin(shard)}/`;
        for (const entry of rawItem.ls) {
          if (typeof entry !== 'string') continue;
          const m3u8Url = entry.trim();
          if (!/^https?:\/\//i.test(m3u8Url) || !/\.m3u8(\?|$)/i.test(m3u8Url)) continue;
          if (seenHls.has(m3u8Url)) continue;
          seenHls.add(m3u8Url);
          const streamIdx = hlsStreams.length;
          const proxyId = `sp-${base.id}-${streamIdx}`;
          registerDynamicHlsStream(proxyId, m3u8Url, referer);
          hlsStreams.push({
            id: proxyId,
            label: `Live Stream ${streamIdx + 1}`,
          });
        }
      }

      return {
        ...base,
        end: typeof rawItem.end === 'string' ? rawItem.end : null,
        uri: typeof rawItem.uri === 'string' ? rawItem.uri : null,
        sport_name: typeof pageSport?.name === 'string' ? pageSport.name : null,
        tournament_name: typeof pageTournament?.name === 'string' ? pageTournament.name : null,
        main_odds: mainOdds,
        bookmaker_links: bookmakerLinks,
        hls_streams: hlsStreams,
        regions,
        detected_cc: detectedCc,
        viewer_cc: effectiveViewerCc,
        in_region: inRegion,
        player_available: hlsStreams.length > 0,
        shard,
      };
    };

    try {
      const { data, shard } = await this.fetchWithShardRotation(url);
      const record = asRecord(data);
      const detail = record ? buildDetail(record, shard) : null;
      if (detail) {
        this.setCache(
          cacheKey,
          detail,
          detail.is_live ? TTL_DETAIL_LIVE_MS : TTL_DETAIL_IDLE_MS
        );
        return detail;
      }
    } catch {
      // fall through to HTML state
    }

    const htmlFallback = await this.fetchHtmlStateFallback('/');
    if (htmlFallback) {
      const stateEntry = asRecord(htmlFallback.state[`sp-api:GET:/v3.1${apiPath}`]);
      const body = asRecord(stateEntry?.body);
      const detail = body ? buildDetail(body, htmlFallback.shard) : null;
      if (detail) {
        this.setCache(
          cacheKey,
          detail,
          detail.is_live ? TTL_DETAIL_LIVE_MS : TTL_DETAIL_IDLE_MS
        );
        return detail;
      }
    }

    return this.getLastGood<SportplusMatchDetail>(cacheKey) ?? null;
  }
}

export const sportplusClient = new SportplusClient();

import type {
  SportplusEmbedStream,
  SportplusFixture,
  SportplusMatchDetail,
  SportplusMatchesResponse,
  SportplusSidebarSport,
  SportplusTeam,
  SportplusTournament,
} from "./sportplus";
import { normalizeTeamName, resolveTeam, type StoredTeam } from "./teams";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const DEFAULT_PPV_DOMAINS = [
  "ppv.st",
  "ppv.tj",
  "ppvs.pk",
  "ppv.rw",
  "ppv.ms",
  "ppv.bi",
  "ppv.ug",
] as const;

// Server cache TTL: 30s while any stream is live, 300s otherwise.
const TTL_LIVE_MS = 30_000;
const TTL_OTHER_MS = 300_000;
const FETCH_TIMEOUT_MS = 5000;

interface PpvSubstream {
  id?: string | number;
  name?: string;
  source_tag?: string;
  locale?: string;
  iframe?: string;
  embed?: string;
}

interface PpvStreamItem {
  id?: string | number;
  title?: string;
  name?: string;
  tag?: string;
  source_tag?: string;
  locale?: string;
  iframe?: string;
  embed?: string;
  url?: string;
  starts_at?: number | string;
  ends_at?: number | string;
  always_live?: number | boolean;
  substreams?: PpvSubstream[];
  /** [homeHex, awayHex] from the PPV payload, e.g. ["#01326a", "#01326a"]. */
  colors?: string[];
  poster?: string;
  blurhash?: string;
}

interface EmbedSeResponse {
  matches?: Array<{
    id?: string;
    home?: string | null;
    away?: string | null;
    start?: number | string;
    embed_url?: string | null;
  }>;
}

interface TheSportsDbResponse {
  teams?: Array<{ strTeamBadge?: string | null }>;
}

interface PpvCategoryBlock {
  category?: string;
  streams?: PpvStreamItem[];
}

interface GlobalSportsSnapshot {
  expiresAt: number;
  ttlMs: number;
  sidebar: SportplusSidebarSport[];
  allFixtures: SportplusFixture[];
  detailsById: Map<number, SportplusMatchDetail>;
}

let snapshotCache: GlobalSportsSnapshot | null = null;
let snapshotInFlight: Promise<GlobalSportsSnapshot> | null = null;
/** True when the served snapshot is the last-good payload after a failed refresh. */
let snapshotStale = false;

function computeGlobalTtlMs(fixtures: SportplusFixture[]): number {
  return fixtures.some((f) => f.is_live) ? TTL_LIVE_MS : TTL_OTHER_MS;
}

function sanitizeHexColor(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().replace(/^#/, "").toLowerCase();
  return /^[0-9a-f]{6}$/.test(trimmed) ? trimmed : null;
}

function hashPositiveInt(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 900_000 + 100_000;
}

function validHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:"
      ? trimmed
      : null;
  } catch {
    return null;
  }
}

function parseTimestampMs(raw?: number | string): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw < 1e12 ? raw * 1000 : raw;
  }
  if (typeof raw === "string" && raw.trim()) {
    const asNum = Number(raw.trim());
    if (Number.isFinite(asNum)) {
      return asNum < 1e12 ? asNum * 1000 : asNum;
    }
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function tryParseJson(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const start = trimmed.startsWith("{") ? 0 : trimmed.indexOf("{");
  if (start < 0) return null;
  try {
    const parsed = JSON.parse(trimmed.slice(start));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function splitTeams(title: string): { home: string; away: string } {
  const trimmed = title.trim();
  const vsMatch = trimmed.match(/^(.+?)\s+(?:vs\.?|v\.?)\s+(.+)$/i);
  if (vsMatch) {
    return { home: vsMatch[1].trim(), away: vsMatch[2].trim() };
  }
  const atMatch = trimmed.match(/^(.+?)\s+@\s+(.+)$/i);
  if (atMatch) {
    return { home: atMatch[2].trim(), away: atMatch[1].trim() };
  }
  const wordAtMatch = trimmed.match(/^(.+?)\s+at\s+(.+)$/i);
  if (wordAtMatch) {
    return { home: wordAtMatch[2].trim(), away: wordAtMatch[1].trim() };
  }
  const dashMatch = trimmed.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (dashMatch) {
    return { home: dashMatch[1].trim(), away: dashMatch[2].trim() };
  }
  return { home: trimmed, away: "Live Feed" };
}

function detectQuality(tag?: string | null, url?: string): "HD" | "SD" {
  const combined = `${tag || ""} ${url || ""}`;
  if (/\bSD\b|540p|480p|360p/i.test(combined)) return "SD";
  return "HD";
}

function formatEmbedLabel(sourceTag?: string | null, quality?: "HD" | "SD"): string {
  const cleaned = (sourceTag || "").replace(/^(HD|SD)\s*\|\s*/i, "").trim();
  if (cleaned) return `${cleaned} (${quality || "HD"})`;
  return quality === "SD" ? "SD Backup Server" : "HD Server";
}

async function fetchPpvRawDetailed(): Promise<{ blocks: PpvCategoryBlock[]; ok: boolean }> {
  const attempts: Array<Promise<PpvCategoryBlock[]>> = [
    ...DEFAULT_PPV_DOMAINS.slice(0, 3).map(async (domain) => {
      const res = await fetch(`https://api.${domain}/api/streams`, {
        headers: {
          "User-Agent": UA,
          Referer: `https://${domain}/`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = tryParseJson(await res.text());
      if (!parsed || !Array.isArray(parsed.streams)) {
        throw new Error("Invalid PPV payload");
      }
      return parsed.streams as PpvCategoryBlock[];
    }),
    (async () => {
      const res = await fetch("https://r.jina.ai/https://api.ppv.st/api/streams", {
        headers: { "X-Return-Format": "text", "X-No-Cache": "true" },
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`Relay HTTP ${res.status}`);
      const parsed = tryParseJson(await res.text());
      if (!parsed || !Array.isArray(parsed.streams)) {
        throw new Error("Invalid relay PPV payload");
      }
      return parsed.streams as PpvCategoryBlock[];
    })(),
  ];

  try {
    return { blocks: await Promise.any(attempts), ok: true };
  } catch {
    return { blocks: [], ok: false };
  }
}

/** TheSportsDB badge cache (positive and negative), keyed by normalised name. */
const externalBadgeCache = new Map<string, string | null>();

async function fetchTheSportsDbBadge(name: string): Promise<string | null> {
  const key = normalizeTeamName(name);
  if (!key) return null;
  if (externalBadgeCache.has(key)) return externalBadgeCache.get(key) ?? null;
  let badge: string | null = null;
  try {
    const slug = name.trim().replace(/\s+/g, "_");
    const res = await fetch(
      `https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(slug)}`,
      { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(2500) }
    );
    if (res.ok) {
      const data = (await res.json()) as TheSportsDbResponse;
      badge = validHttpUrl(data.teams?.[0]?.strTeamBadge);
    }
  } catch {
    badge = null;
  }
  externalBadgeCache.set(key, badge);
  return badge;
}

interface ResolvedTeamInfo {
  espnId: string | null;
  logoUrl: string | null;
  color: string | null;
  altColor: string | null;
}

/** Ingest-time resolution: local teams snapshot, then cached TheSportsDB badge. */
function resolveTeamInfo(name: string, streamColor: string | null): ResolvedTeamInfo {
  const local: StoredTeam | null = resolveTeam(name);
  if (local) {
    return {
      espnId: local.espnId,
      logoUrl: local.logoUrl ? `/api/img/${local.espnId}` : null,
      color: local.color ?? streamColor,
      altColor: local.altColor,
    };
  }
  const badge = externalBadgeCache.get(normalizeTeamName(name)) ?? null;
  return { espnId: null, logoUrl: badge, color: streamColor, altColor: null };
}

function toSportplusTeam(name: string, streamColor: string | null): SportplusTeam {
  const info = resolveTeamInfo(name, streamColor);
  return {
    pk_id: hashPositiveInt(`team:${name.toLowerCase()}`),
    name,
    code: null,
    espnId: info.espnId,
    logoUrl: info.logoUrl,
    color: info.color,
    altColor: info.altColor,
  };
}

function isSoccerCategory(category: string): boolean {
  const c = category.toLowerCase();
  return c.includes("soccer") || c.includes("football");
}

/**
 * Pre-resolve TheSportsDB badges (parallel, cached) for soccer names the
 * local snapshot cannot resolve, so the fixture loop stays synchronous.
 */
async function preResolveExternalBadges(blocks: PpvCategoryBlock[]): Promise<void> {
  const missing = new Map<string, string>();
  for (const block of blocks) {
    if (!isSoccerCategory(block.category || "")) continue;
    for (const item of block.streams ?? []) {
      const title = (item.title || item.name || "").trim();
      if (!title) continue;
      const { home, away } = splitTeams(title);
      for (const name of [home, away]) {
        const key = normalizeTeamName(name);
        if (!key || externalBadgeCache.has(key) || resolveTeam(name)) continue;
        missing.set(key, name);
      }
    }
  }
  await Promise.allSettled([...missing.values()].map((name) => fetchTheSportsDbBadge(name)));
}

/** Provider 2: EmbedSE keyless catalogue, matched server-side as failover only. */
async function fetchEmbedSeMatches(): Promise<NonNullable<EmbedSeResponse["matches"]>> {
  try {
    const res = await fetch("https://api.embedse.com/v1/matches", {
      headers: { "User-Agent": UA, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as EmbedSeResponse;
    return data.matches ?? [];
  } catch {
    return [];
  }
}

function teamPairKey(a: string, b: string): string {
  return [normalizeTeamName(a), normalizeTeamName(b)].sort().join("|");
}

function attachEmbedSeFailovers(
  fixtures: SportplusFixture[],
  detailsById: Map<number, SportplusMatchDetail>,
  embedSeMatches: NonNullable<EmbedSeResponse["matches"]>
): void {
  const usable = embedSeMatches.filter(
    (m) => m.home && m.away && validHttpUrl(m.embed_url) && m.start !== undefined
  );
  if (usable.length === 0) return;
  for (const fixture of fixtures) {
    const startMs = Date.parse(fixture.start);
    if (Number.isNaN(startMs)) continue;
    const pair = teamPairKey(fixture.home.name, fixture.away.name);
    const match = usable.find((m) => {
      if (!m.home || !m.away) return false;
      const mStart = Number(m.start);
      if (!Number.isFinite(mStart)) return false;
      const mStartMs = mStart < 1e12 ? mStart * 1000 : mStart;
      return (
        teamPairKey(m.home, m.away) === pair &&
        Math.abs(mStartMs - startMs) <= 3 * 60 * 60 * 1000
      );
    });
    const url = match ? validHttpUrl(match.embed_url) : null;
    if (!match?.id || !url) continue;
    const stream: SportplusEmbedStream = {
      label: "EmbedSE backup",
      url,
      provider: "embedse",
      kind: "failover",
      groupId: `embedse:${match.id}`,
    };
    fixture.embed_streams = [...(fixture.embed_streams ?? []), stream];
    const detail = detailsById.get(fixture.id);
    if (detail) detail.embed_streams = [...(detail.embed_streams ?? []), stream];
  }
}

async function buildGlobalSnapshot(): Promise<GlobalSportsSnapshot | null> {
  const { blocks, ok } = await fetchPpvRawDetailed();
  if (!ok) return null;
  const now = Date.now();
  await preResolveExternalBadges(blocks);

  const sportsMap = new Map<
    number,
    {
      id: number;
      name: string;
      liveCount: number;
      upcomingCount: number;
      tournaments: Map<
        number,
        { id: number; name: string; liveCount: number; upcomingCount: number }
      >;
    }
  >();

  const allFixtures: SportplusFixture[] = [];
  const detailsById = new Map<number, SportplusMatchDetail>();

  for (const block of blocks) {
    const sportName = (block.category || "Sports").trim();
    const sportId = hashPositiveInt(`sport:${sportName.toLowerCase()}`);

    for (const item of block.streams ?? []) {
      const title = (item.title || item.name || "").trim();
      if (!title) continue;

      const rawId = Number(item.id);
      const fixtureId =
        Number.isFinite(rawId) && rawId > 0
          ? rawId
          : hashPositiveInt(`match:${sportId}:${title}`);
      const streamGroupId = `ppv:${fixtureId}`;

      const embedStreams: SportplusEmbedStream[] = [];
      const seenUrls = new Set<string>();

      const mainUrl = validHttpUrl(item.iframe ?? item.embed ?? item.url);
      if (mainUrl && !seenUrls.has(mainUrl)) {
        seenUrls.add(mainUrl);
        const quality = detectQuality(item.source_tag, mainUrl);
        embedStreams.push({
          label: formatEmbedLabel(item.source_tag, quality),
          url: mainUrl,
          quality,
          language: (item.locale || "EN").toUpperCase(),
          provider: "ppv",
          kind: "parent",
          groupId: streamGroupId,
        });
      }

      if (Array.isArray(item.substreams)) {
        for (const sub of item.substreams) {
          const subUrl = validHttpUrl(sub.iframe ?? sub.embed);
          if (!subUrl || seenUrls.has(subUrl)) continue;
          seenUrls.add(subUrl);
          const quality = detectQuality(sub.source_tag, subUrl);
          embedStreams.push({
            label: formatEmbedLabel(sub.source_tag, quality),
            url: subUrl,
            quality,
            language: (sub.locale || item.locale || "EN").toUpperCase(),
            provider: "ppv",
            kind: "variant",
            groupId: streamGroupId,
          });
        }
      }

      if (embedStreams.length === 0) continue;

      const tournamentName = (item.tag || sportName).trim();
      const tournamentId = hashPositiveInt(
        `tourney:${sportId}:${tournamentName.toLowerCase()}`
      );

      const startMs = parseTimestampMs(item.starts_at) ?? now;
      const endMs = parseTimestampMs(item.ends_at);
      const isAlwaysLive = Boolean(item.always_live);
      const isLive =
        isAlwaysLive ||
        (now >= startMs - 15 * 60_000 && (!endMs || now <= endMs + 20 * 60_000));

      const { home, away } = splitTeams(title);
      const homeColor = sanitizeHexColor(item.colors?.[0]);
      const awayColor = sanitizeHexColor(item.colors?.[1]);

      const fixture: SportplusFixture = {
        id: fixtureId,
        name: title,
        sport_id: sportId,
        tournament_id: tournamentId,
        home: toSportplusTeam(home, homeColor),
        away: toSportplusTeam(away, awayColor),
        start: new Date(startMs).toISOString(),
        status: isLive ? "live" : "not_started",
        is_live: isLive,
        time_sec: null,
        score: [],
        home_score: null,
        away_score: null,
        odds: null,
        has_chan: true,
        sport_name: sportName,
        tournament_name: tournamentName,
        embed_streams: embedStreams,
        home_color: homeColor,
        away_color: awayColor,
        poster: validHttpUrl(item.poster),
        blurhash: item.blurhash?.trim() ? item.blurhash.trim() : null,
      };

      allFixtures.push(fixture);

      detailsById.set(fixtureId, {
        ...fixture,
        end: endMs ? new Date(endMs).toISOString() : null,
        uri: null,
        sport_name: sportName,
        tournament_name: tournamentName,
        main_odds: [],
        bookmaker_links: [],
        hls_streams: [],
        embed_streams: embedStreams,
        regions: [],
        detected_cc: null,
        viewer_cc: null,
        in_region: true,
        player_available: true,
        shard: "ppv-embed",
      });

      let sportEntry = sportsMap.get(sportId);
      if (!sportEntry) {
        sportEntry = {
          id: sportId,
          name: sportName,
          liveCount: 0,
          upcomingCount: 0,
          tournaments: new Map(),
        };
        sportsMap.set(sportId, sportEntry);
      }
      if (isLive) sportEntry.liveCount += 1;
      else sportEntry.upcomingCount += 1;

      let tourneyEntry = sportEntry.tournaments.get(tournamentId);
      if (!tourneyEntry) {
        tourneyEntry = {
          id: tournamentId,
          name: tournamentName,
          liveCount: 0,
          upcomingCount: 0,
        };
        sportEntry.tournaments.set(tournamentId, tourneyEntry);
      }
      if (isLive) tourneyEntry.liveCount += 1;
      else tourneyEntry.upcomingCount += 1;
    }
  }

  attachEmbedSeFailovers(allFixtures, detailsById, await fetchEmbedSeMatches());

  allFixtures.sort((a, b) => {
    if (a.is_live !== b.is_live) return a.is_live ? -1 : 1;
    return Date.parse(a.start) - Date.parse(b.start);
  });

  const sidebar: SportplusSidebarSport[] = [...sportsMap.values()]
    .sort((a, b) => {
      if (b.liveCount !== a.liveCount) return b.liveCount - a.liveCount;
      return b.upcomingCount - a.upcomingCount;
    })
    .map((s) => {
      const tournaments: SportplusTournament[] = [...s.tournaments.values()]
        .sort((a, b) => b.liveCount - a.liveCount || b.upcomingCount - a.upcomingCount)
        .map((t) => ({
          id: t.id,
          name: t.name,
          cs: { live: t.liveCount, not_started: t.upcomingCount },
        }));

      return {
        id: s.id,
        name: s.name,
        cs: { live: s.liveCount, not_started: s.upcomingCount },
        tournaments,
      };
    });

  const ttlMs = computeGlobalTtlMs(allFixtures);

  return {
    expiresAt: Date.now() + ttlMs,
    ttlMs,
    sidebar,
    allFixtures,
    detailsById,
  };
}

function emptySnapshot(): GlobalSportsSnapshot {
  return {
    expiresAt: Date.now() + 10_000,
    ttlMs: 10_000,
    sidebar: [],
    allFixtures: [],
    detailsById: new Map<number, SportplusMatchDetail>(),
  };
}

async function refreshGlobalSnapshot(): Promise<GlobalSportsSnapshot> {
  if (snapshotInFlight) return snapshotInFlight;
  snapshotInFlight = (async () => {
    const snap = await buildGlobalSnapshot();
    if (snap) {
      snapshotCache = snap;
      snapshotStale = false;
      return snap;
    }
    // Upstream failed: serve the last good payload regardless of TTL.
    if (snapshotCache) {
      snapshotStale = true;
      return snapshotCache;
    }
    snapshotStale = true;
    return emptySnapshot();
  })().finally(() => {
    snapshotInFlight = null;
  });
  return snapshotInFlight;
}

async function getGlobalSnapshot(): Promise<GlobalSportsSnapshot> {
  const now = Date.now();
  if (snapshotCache && now < snapshotCache.expiresAt) {
    return snapshotCache;
  }
  return refreshGlobalSnapshot();
}

export function getSportplusSnapshotTtlSeconds(): number {
  if (!snapshotCache) return 30;
  return Math.max(10, Math.round(snapshotCache.ttlMs / 1000));
}

/** True when the last served snapshot was the stale fallback after a failed refresh. */
export function getSportplusSnapshotStale(): boolean {
  return snapshotStale;
}

export async function getFallbackSportplusSidebar(): Promise<SportplusSidebarSport[]> {
  const snap = await getGlobalSnapshot();
  return snap.sidebar;
}

export async function getFallbackSportplusMatches(opts?: {
  sportId?: number;
  tournamentId?: number;
}): Promise<SportplusMatchesResponse> {
  const snap = await getGlobalSnapshot();
  let items = snap.allFixtures;
  if (opts?.sportId && opts?.tournamentId) {
    items = items.filter(
      (f) => f.sport_id === opts.sportId && f.tournament_id === opts.tournamentId
    );
  } else if (opts?.sportId) {
    items = items.filter((f) => f.sport_id === opts.sportId);
  }
  return {
    items,
    shard: "ppv-embed",
    source: "embed-fallback",
  };
}

export async function getFallbackSportplusMatchDetail(
  id: number
): Promise<SportplusMatchDetail | null> {
  const snap = await getGlobalSnapshot();
  return snap.detailsById.get(id) ?? null;
}

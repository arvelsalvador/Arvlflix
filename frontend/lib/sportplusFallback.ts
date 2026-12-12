import type {
  SportplusEmbedStream,
  SportplusFixture,
  SportplusMatchDetail,
  SportplusMatchesResponse,
  SportplusSidebarSport,
  SportplusTournament,
} from "./sportplus";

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

// Tiered refresh TTLs: live = 15s, starting within 1h = 60s, upcoming = 5m, final/empty = 10m
const TTL_LIVE_MS = 15_000;
const TTL_SOON_MS = 60_000;
const TTL_UPCOMING_MS = 5 * 60_000;
const TTL_FINAL_MS = 10 * 60_000;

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

function computeGlobalTtlMs(fixtures: SportplusFixture[], nowMs = Date.now()): number {
  if (!fixtures || fixtures.length === 0) return TTL_FINAL_MS;
  let hasLive = false;
  let hasSoon = false;
  let hasUpcoming = false;

  for (const f of fixtures) {
    if (f.is_live) {
      hasLive = true;
      break;
    }
    const startMs = Date.parse(f.start);
    if (!Number.isNaN(startMs) && startMs > nowMs - 30 * 60_000) {
      hasUpcoming = true;
      if (startMs - nowMs <= 60 * 60_000) {
        hasSoon = true;
      }
    }
  }

  if (hasLive) return TTL_LIVE_MS;
  if (hasSoon) return TTL_SOON_MS;
  if (hasUpcoming) return TTL_UPCOMING_MS;
  return TTL_FINAL_MS;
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

async function fetchPpvRaw(): Promise<PpvCategoryBlock[]> {
  const attempts: Array<Promise<PpvCategoryBlock[]>> = [
    ...DEFAULT_PPV_DOMAINS.slice(0, 3).map(async (domain) => {
      const res = await fetch(`https://api.${domain}/api/streams`, {
        headers: {
          "User-Agent": UA,
          Referer: `https://${domain}/`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(4_500),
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
        signal: AbortSignal.timeout(6_000),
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
    return await Promise.any(attempts);
  } catch {
    return [];
  }
}

async function buildGlobalSnapshot(): Promise<GlobalSportsSnapshot> {
  const blocks = await fetchPpvRaw();
  const now = Date.now();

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
          });
        }
      }

      if (embedStreams.length === 0) continue;

      const tournamentName = (item.tag || sportName).trim();
      const tournamentId = hashPositiveInt(
        `tourney:${sportId}:${tournamentName.toLowerCase()}`
      );

      const rawId = Number(item.id);
      const fixtureId =
        Number.isFinite(rawId) && rawId > 0
          ? rawId
          : hashPositiveInt(`match:${sportId}:${title}`);

      const startMs = parseTimestampMs(item.starts_at) ?? now;
      const endMs = parseTimestampMs(item.ends_at);
      const isAlwaysLive = Boolean(item.always_live);
      const isLive =
        isAlwaysLive ||
        (now >= startMs - 15 * 60_000 && (!endMs || now <= endMs + 20 * 60_000));

      const { home, away } = splitTeams(title);

      const fixture: SportplusFixture = {
        id: fixtureId,
        name: title,
        sport_id: sportId,
        tournament_id: tournamentId,
        home: { pk_id: hashPositiveInt(`home:${home}`), name: home, code: null },
        away: { pk_id: hashPositiveInt(`away:${away}`), name: away, code: null },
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

function triggerGlobalBackgroundRefresh(): void {
  if (snapshotInFlight) return;
  snapshotInFlight = buildGlobalSnapshot()
    .then((snap) => {
      snapshotCache = snap;
      return snap;
    })
    .catch(() => snapshotCache as GlobalSportsSnapshot)
    .finally(() => {
      snapshotInFlight = null;
    });
}

async function getGlobalSnapshot(): Promise<GlobalSportsSnapshot> {
  const now = Date.now();
  if (snapshotCache) {
    if (now < snapshotCache.expiresAt) {
      return snapshotCache;
    }
    // Stale-while-revalidate: serve last good snapshot instantly, refresh in background.
    triggerGlobalBackgroundRefresh();
    return snapshotCache;
  }
  if (snapshotInFlight) return snapshotInFlight;

  snapshotInFlight = buildGlobalSnapshot()
    .then((snap) => {
      snapshotCache = snap;
      return snap;
    })
    .finally(() => {
      snapshotInFlight = null;
    });

  return snapshotInFlight;
}

export function getSportplusSnapshotTtlSeconds(): number {
  if (!snapshotCache) return 15;
  return Math.max(10, Math.round(snapshotCache.ttlMs / 1000));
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

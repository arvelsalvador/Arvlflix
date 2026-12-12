import type { SportsEvent, SportsMirror } from "./sports";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const ESPN_LEAGUE_PATHS: Record<string, string> = {
  nba: "basketball/nba",
  nfl: "football/nfl",
  nhl: "hockey/nhl",
  ufc: "mma/ufc",
};

const DEFAULT_PPV_DOMAINS = [
  "ppv.st",
  "ppv.tj",
  "ppvs.pk",
  "ppv.rw",
  "ppv.ms",
  "ppv.bi",
  "ppv.ug",
] as const;

const ONDEMAND_API_URL = "https://ondemand.st/papi/api/streams";
const NBA_CDN_SCOREBOARD_URL =
  "https://cdn.nba.com/static/json/liveData/scoreboard/todaysScoreboard_00.json";
const NHL_CDN_SCOREBOARD_URL = "https://api-web.nhle.com/v1/scoreboard/now";

// Tiered refresh TTLs based on live game state:
// live = 15s, starting within 1h = 60s, upcoming = 5min, all final = 10min.
const TTL_LIVE_MS = 15_000;
const TTL_SOON_MS = 60_000;
const TTL_UPCOMING_MS = 5 * 60_000;
const TTL_FINAL_MS = 10 * 60_000;
const MULTI_DAY_SCHEDULE_TTL_MS = 5 * 60_000;
const PPV_HOSTS_TTL_MS = 10 * 60_000;

interface EmbedCandidate {
  provider: string;
  title: string;
  url: string;
  label: string;
  quality?: "HD" | "SD";
  language?: string;
}

interface SportsSnapshot {
  expiresAt: number;
  ttlMs: number;
  events: SportsEvent[];
  eventsBySlug: Map<string, SportsEvent>;
  mirrorsBySlug: Map<string, SportsMirror[]>;
}

let snapshotCache: SportsSnapshot | null = null;
let snapshotInFlight: Promise<SportsSnapshot> | null = null;
let ppvHostsCache: { expiresAt: number; list: string[] } | null = null;
let multiDayEspnCache: { expiresAt: number; events: SportsEvent[] } | null = null;

export function computeTieredSportsTtlMs(
  events: Pick<SportsEvent, "status" | "starts_at">[],
  nowMs = Date.now()
): number {
  if (!events || events.length === 0) return TTL_FINAL_MS;
  let hasLive = false;
  let hasStartingSoon = false;
  let hasUpcoming = false;

  for (const ev of events) {
    if (ev.status === "in") {
      hasLive = true;
      break;
    }
    if (ev.status === "pre") {
      hasUpcoming = true;
      const startMs = Date.parse(ev.starts_at);
      if (!Number.isNaN(startMs) && startMs - nowMs <= 60 * 60_000 && startMs - nowMs >= -30 * 60_000) {
        hasStartingSoon = true;
      }
    }
  }

  if (hasLive) return TTL_LIVE_MS;
  if (hasStartingSoon) return TTL_SOON_MS;
  if (hasUpcoming) return TTL_UPCOMING_MS;
  return TTL_FINAL_MS;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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

const KNOWN_LEAGUES = new Set([
  "nba",
  "nfl",
  "nhl",
  "mlb",
  "ufc",
  "boxing",
  "mls",
  "wnba",
  "ncaab",
  "ncaaf",
]);

function hasConflictingLeague(normTitle: string, eventLeague?: string): boolean {
  if (!eventLeague) return false;
  const target = eventLeague.toLowerCase();
  const words = normTitle.split(" ");
  let sawOtherLeague = false;
  for (const w of words) {
    if (!KNOWN_LEAGUES.has(w)) continue;
    if (w === target) return false;
    sawOtherLeague = true;
  }
  return sawOtherLeague;
}

function teamTokens(fullName: string, abbr?: string | null): string[] {
  const tokens = new Set<string>();
  const norm = normalize(fullName);
  if (norm) tokens.add(norm);

  const parts = norm.split(" ").filter(Boolean);
  if (parts.length > 0) {
    const last = parts[parts.length - 1];
    if (last.length >= 3) tokens.add(last);
    if (parts.length >= 2) {
      tokens.add(parts.slice(-2).join(" "));
      const city = parts.slice(0, -1).join(" ");
      if (city.length >= 4) tokens.add(city);
      if (parts[0].length >= 5) tokens.add(parts[0]);
    }
  }
  if (abbr && abbr.length >= 2) {
    tokens.add(normalize(abbr));
  }
  return [...tokens];
}

function matchesTeam(normTitle: string, tokens: string[]): boolean {
  const padded = ` ${normTitle} `;
  return tokens.some((tok) => {
    if (!tok) return false;
    if (tok.length <= 5) {
      return padded.includes(` ${tok} `);
    }
    return normTitle.includes(tok);
  });
}

function matchesEvent(
  candidateTitle: string,
  event: Pick<SportsEvent, "home" | "away" | "home_abbr" | "away_abbr" | "league">
): boolean {
  const normTitle = normalize(candidateTitle);
  if (hasConflictingLeague(normTitle, event.league)) return false;
  const homeTokens = teamTokens(event.home, event.home_abbr);
  const awayTokens = teamTokens(event.away, event.away_abbr);
  return (
    matchesTeam(normTitle, homeTokens) && matchesTeam(normTitle, awayTokens)
  );
}

interface EspnCompetitor {
  homeAway?: string;
  score?: string;
  winner?: boolean;
  records?: Array<{ name?: string; type?: string; summary?: string }>;
  team?: { abbreviation?: string; displayName?: string; logo?: string };
  athlete?: {
    shortName?: string;
    displayName?: string;
    flag?: { href?: string };
  };
}

interface EspnCompetition {
  date?: string;
  competitors?: EspnCompetitor[];
  venue?: { fullName?: string };
  status?: {
    type?: { state?: string; shortDetail?: string; detail?: string };
  };
}

interface EspnEvent {
  id?: string;
  date?: string;
  competitions?: EspnCompetition[];
}

interface LiveOverlayUpdate {
  league: "nba" | "nhl";
  homeAbbr: string;
  awayAbbr: string;
  status: "pre" | "in" | "post";
  statusDetail: string | null;
  homeScore: string | null;
  awayScore: string | null;
}

async function fetchNbaCdnLiveOverlay(): Promise<LiveOverlayUpdate[]> {
  try {
    const res = await fetch(NBA_CDN_SCOREBOARD_URL, {
      cache: "no-store",
      headers: {
        "User-Agent": UA,
        Referer: "https://www.nba.com/",
        Origin: "https://www.nba.com",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(3_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      scoreboard?: {
        games?: Array<{
          gameStatus?: number;
          gameStatusText?: string;
          homeTeam?: { teamTricode?: string; score?: number };
          awayTeam?: { teamTricode?: string; score?: number };
        }>;
      };
    };
    const games = data?.scoreboard?.games ?? [];
    const updates: LiveOverlayUpdate[] = [];
    for (const g of games) {
      const homeAbbr = g.homeTeam?.teamTricode?.trim();
      const awayAbbr = g.awayTeam?.teamTricode?.trim();
      if (!homeAbbr || !awayAbbr) continue;
      const status: "pre" | "in" | "post" =
        g.gameStatus === 2 ? "in" : g.gameStatus === 3 ? "post" : "pre";
      updates.push({
        league: "nba",
        homeAbbr,
        awayAbbr,
        status,
        statusDetail: g.gameStatusText?.trim() || null,
        homeScore: typeof g.homeTeam?.score === "number" ? String(g.homeTeam.score) : null,
        awayScore: typeof g.awayTeam?.score === "number" ? String(g.awayTeam.score) : null,
      });
    }
    return updates;
  } catch {
    return [];
  }
}

async function fetchNhlCdnLiveOverlay(): Promise<LiveOverlayUpdate[]> {
  try {
    const res = await fetch(NHL_CDN_SCOREBOARD_URL, {
      cache: "no-store",
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(3_500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      gamesByDate?: Array<{
        games?: Array<{
          gameState?: string;
          period?: number;
          clock?: { timeRemaining?: string; inIntermission?: boolean };
          homeTeam?: { abbrev?: string; score?: number };
          awayTeam?: { abbrev?: string; score?: number };
        }>;
      }>;
    };
    const updates: LiveOverlayUpdate[] = [];
    for (const day of data?.gamesByDate ?? []) {
      for (const g of day.games ?? []) {
        const homeAbbr = g.homeTeam?.abbrev?.trim();
        const awayAbbr = g.awayTeam?.abbrev?.trim();
        if (!homeAbbr || !awayAbbr) continue;
        const rawState = String(g.gameState || "").toUpperCase();
        const status: "pre" | "in" | "post" =
          rawState === "LIVE" || rawState === "CRIT"
            ? "in"
            : rawState === "FINAL" || rawState === "OFF"
              ? "post"
              : "pre";
        let statusDetail: string | null = null;
        if (status === "in") {
          const per = typeof g.period === "number" && g.period > 0 ? `P${g.period}` : "LIVE";
          const clk = g.clock?.inIntermission
            ? "INT"
            : g.clock?.timeRemaining || "";
          statusDetail = clk ? `${per} ${clk}` : per;
        } else if (status === "post") {
          statusDetail = "Final";
        }
        updates.push({
          league: "nhl",
          homeAbbr,
          awayAbbr,
          status,
          statusDetail,
          homeScore: typeof g.homeTeam?.score === "number" ? String(g.homeTeam.score) : null,
          awayScore: typeof g.awayTeam?.score === "number" ? String(g.awayTeam.score) : null,
        });
      }
    }
    return updates;
  } catch {
    return [];
  }
}

function applyLiveCdnOverlays(
  eventsBySlug: Map<string, SportsEvent>,
  overlays: LiveOverlayUpdate[]
): void {
  if (overlays.length === 0) return;
  const byKey = new Map<string, LiveOverlayUpdate>();
  for (const ov of overlays) {
    byKey.set(
      `${ov.league}:${normalize(ov.homeAbbr)}:${normalize(ov.awayAbbr)}`,
      ov
    );
  }
  for (const ev of eventsBySlug.values()) {
    const leagueKey = ev.league.toLowerCase();
    if (leagueKey !== "nba" && leagueKey !== "nhl") continue;
    if (!ev.home_abbr || !ev.away_abbr) continue;
    const key = `${leagueKey}:${normalize(ev.home_abbr)}:${normalize(ev.away_abbr)}`;
    const match = byKey.get(key);
    if (!match) continue;
    // Only apply today's live overlay to games within +/- 18h of now so we never overwrite a different day's rematch.
    const startMs = Date.parse(ev.starts_at);
    if (!Number.isNaN(startMs) && Math.abs(startMs - Date.now()) > 18 * 60 * 60_000) {
      continue;
    }
    ev.status = match.status;
    if (match.statusDetail) ev.status_detail = match.statusDetail;
    if (match.homeScore !== null) ev.home_score = match.homeScore;
    if (match.awayScore !== null) ev.away_score = match.awayScore;
    if (match.status === "post" && match.homeScore !== null && match.awayScore !== null) {
      const h = Number(match.homeScore);
      const a = Number(match.awayScore);
      if (!Number.isNaN(h) && !Number.isNaN(a) && h !== a) {
        ev.home_winner = h > a;
        ev.away_winner = a > h;
      }
    }
  }
}

async function fetchEspnForOffsets(offsets: number[], includeUfcDefault: boolean): Promise<SportsEvent[]> {
  const tasks: Array<{
    date: string;
    league: string;
    espnPath: string;
    defaultBoard?: boolean;
  }> = [];

  for (const offsetDays of offsets) {
    const date = new Date(Date.now() + offsetDays * 864e5)
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, "");
    for (const [league, espnPath] of Object.entries(ESPN_LEAGUE_PATHS)) {
      tasks.push({ date, league, espnPath });
    }
  }

  if (includeUfcDefault) {
    tasks.push({
      date: new Date().toISOString().slice(0, 10).replace(/-/g, ""),
      league: "ufc",
      espnPath: ESPN_LEAGUE_PATHS.ufc,
      defaultBoard: true,
    });
  }

  const batches = await Promise.all(
    tasks.map(async ({ date, league, espnPath, defaultBoard }) => {
      const url = defaultBoard
        ? `https://site.api.espn.com/apis/site/v2/sports/${espnPath}/scoreboard`
        : `https://site.api.espn.com/apis/site/v2/sports/${espnPath}/scoreboard?dates=${date}`;
      const res = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      }).catch(() => null);
      if (!res?.ok) return null;
      try {
        const json = (await res.json()) as { events?: EspnEvent[] };
        return { date, league, events: json.events ?? [] };
      } catch {
        return null;
      }
    })
  );

  const bySlug = new Map<string, SportsEvent>();

  for (const batch of batches) {
    if (!batch) continue;
    const { date, league, events } = batch;
    for (const e of events) {
      const competitions = e.competitions ?? [];
      const compsToProcess =
        league === "ufc" ? competitions.slice(0, 5) : competitions.slice(0, 1);

      for (const c of compsToProcess) {
        const competitors = c.competitors ?? [];
        const home =
          competitors.find((x) => x.homeAway === "home") ?? competitors[0];
        const away =
          competitors.find((x) => x.homeAway === "away") ?? competitors[1];

        const homeName = home?.team?.displayName || home?.athlete?.displayName;
        const awayName = away?.team?.displayName || away?.athlete?.displayName;
        if (!homeName || !awayName) continue;

        const homeAbbr =
          home?.team?.abbreviation ||
          home?.athlete?.shortName ||
          homeName.split(/\s+/).pop() ||
          homeName;
        const awayAbbr =
          away?.team?.abbreviation ||
          away?.athlete?.shortName ||
          awayName.split(/\s+/).pop() ||
          awayName;

        const getRecord = (comp?: EspnCompetitor): string | null => {
          const recs = comp?.records;
          if (!Array.isArray(recs) || recs.length === 0) return null;
          const total =
            recs.find((r) => r.type === "total" || r.name === "overall") ??
            recs[0];
          return total?.summary?.trim() || null;
        };

        const eventDate =
          (c.date || e.date || "").slice(0, 10).replace(/-/g, "") || date;
        const slug = `${league}-${slugify(homeAbbr)}-${slugify(awayAbbr)}-${eventDate}`;
        const status = c.status?.type?.state ?? "pre";
        const homeScore = home?.score ?? null;
        const awayScore = away?.score ?? null;

        let homeWinner: boolean | null =
          typeof home?.winner === "boolean" ? home.winner : null;
        let awayWinner: boolean | null =
          typeof away?.winner === "boolean" ? away.winner : null;

        if (
          status === "post" &&
          homeWinner === null &&
          awayWinner === null &&
          homeScore !== null &&
          awayScore !== null
        ) {
          const hNum = Number(homeScore);
          const aNum = Number(awayScore);
          if (!Number.isNaN(hNum) && !Number.isNaN(aNum) && hNum !== aNum) {
            homeWinner = hNum > aNum;
            awayWinner = aNum > hNum;
          }
        }

        bySlug.set(slug, {
          id: slug,
          slug,
          league,
          home: homeName,
          away: awayName,
          home_abbr: homeAbbr,
          away_abbr: awayAbbr,
          home_logo: home?.team?.logo || home?.athlete?.flag?.href || null,
          away_logo: away?.team?.logo || away?.athlete?.flag?.href || null,
          home_score: homeScore,
          away_score: awayScore,
          home_record: getRecord(home),
          away_record: getRecord(away),
          home_winner: homeWinner,
          away_winner: awayWinner,
          status_detail:
            c.status?.type?.shortDetail || c.status?.type?.detail || null,
          venue: c.venue?.fullName || null,
          starts_at: c.date || e.date || new Date().toISOString(),
          status,
          mirrors: 0,
        });
      }
    }
  }

  return [...bySlug.values()];
}

async function fetchEspnFixtures(): Promise<SportsEvent[]> {
  const now = Date.now();
  const multiDayPromise =
    multiDayEspnCache && now < multiDayEspnCache.expiresAt
      ? Promise.resolve(multiDayEspnCache.events)
      : fetchEspnForOffsets([-1, 1, 2, 3], false).then((events) => {
          multiDayEspnCache = {
            expiresAt: Date.now() + MULTI_DAY_SCHEDULE_TTL_MS,
            events,
          };
          return events;
        });

  const [todayEvents, multiDayEvents] = await Promise.all([
    fetchEspnForOffsets([0], true),
    multiDayPromise,
  ]);

  // Merge multi-day schedule first, then overwrite with today's freshest board.
  const merged = new Map<string, SportsEvent>();
  for (const ev of multiDayEvents) {
    merged.set(ev.slug, { ...ev });
  }
  for (const ev of todayEvents) {
    merged.set(ev.slug, { ...ev });
  }
  return [...merged.values()];
}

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
  substreams?: PpvSubstream[];
}

interface PpvCategoryBlock {
  category?: string;
  streams?: PpvStreamItem[];
}

function toApiOrigin(domain: string): string | null {
  const cleaned = domain.trim().replace(/\/+$/, "");
  if (!cleaned) return null;
  try {
    const url = new URL(
      cleaned.startsWith("http") ? cleaned : `https://${cleaned}`
    );
    const host = url.hostname.toLowerCase();
    const apiHost = host.startsWith("api.") ? host : `api.${host}`;
    return `https://${apiHost}`;
  } catch {
    return null;
  }
}

function refererForApiOrigin(apiOrigin: string): string {
  try {
    const host = new URL(apiOrigin).hostname.replace(/^api\./i, "");
    return `https://${host}/`;
  } catch {
    return "https://ppv.st/";
  }
}

async function getPpvHosts(): Promise<string[]> {
  if (ppvHostsCache && Date.now() < ppvHostsCache.expiresAt) {
    return ppvHostsCache.list;
  }

  const defaults = DEFAULT_PPV_DOMAINS.map((d) => `https://api.${d}`);
  const merged = new Set<string>();

  for (const base of defaults.slice(0, 3)) {
    const r = await fetch(`${base}/api/ping`, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    }).catch(() => null);
    if (!r?.ok) continue;
    try {
      const { domains = [] } = (await r.json()) as { domains?: string[] };
      for (const d of domains) {
        const origin = toApiOrigin(d);
        if (origin) merged.add(origin);
      }
      if (merged.size > 0) break;
    } catch {
      // try next mirror
    }
  }

  for (const base of defaults) {
    merged.add(base);
  }

  const list = [...merged];
  ppvHostsCache = { expiresAt: Date.now() + PPV_HOSTS_TTL_MS, list };
  return list;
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

const COMBAT_CATEGORY_RE =
  /\b(combat|boxing|mma|ufc|fight|wrestling|wwe|bkfc|kickboxing)\b/i;
const UFC_MMA_TITLE_RE =
  /\b(ufc|mma|bellator|pfl|one championship|cage warriors)\b/i;
const BOXING_TITLE_RE =
  /\b(boxing|boxer|wbc|wba|ibf|wbo|ring magazine|dazn boxing|top rank|matchroom|pbc|bkfc|heavyweight|welterweight|middleweight|lightweight|featherweight)\b/i;

function parsePpvTimestamp(raw?: number | string): number | null {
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

function parseCombatMatchup(title: string, category?: string) {
  let eventNote: string | null = null;
  let core = title.trim();

  const colonIdx = core.indexOf(":");
  if (colonIdx > 0 && colonIdx < core.length - 3) {
    const prefix = core.slice(0, colonIdx).trim();
    const rest = core.slice(colonIdx + 1).trim();
    if (/\b(vs\.?|v\.?|at)\b/i.test(rest)) {
      eventNote = prefix;
      core = rest;
    }
  }

  const vsMatch = core.match(/^(.+?)\s+(?:vs\.?|v\.?)\s+(.+)$/i);
  if (vsMatch) {
    const home = vsMatch[1].trim();
    const away = vsMatch[2].trim();
    const toAbbr = (name: string) =>
      name.split(/\s+/).filter(Boolean).pop()?.slice(0, 12) ||
      name.slice(0, 12);
    return {
      home,
      away,
      homeAbbr: toAbbr(home),
      awayAbbr: toAbbr(away),
      eventNote,
    };
  }

  return {
    home: core,
    away: category?.trim() || "Fight Night",
    homeAbbr: core.slice(0, 14),
    awayAbbr: "CARD",
    eventNote: null,
  };
}

function detectQuality(tag?: string | null, url?: string): "HD" | "SD" {
  const combined = `${tag || ""} ${url || ""}`;
  if (/\bSD\b|540p|480p|360p/i.test(combined)) return "SD";
  return "HD";
}

function formatPpvLabel(sourceTag?: string | null, quality?: "HD" | "SD"): string {
  const cleaned = (sourceTag || "")
    .replace(/^(HD|SD)\s*\|\s*/i, "")
    .trim();
  if (cleaned) {
    return `PPV — ${cleaned}`;
  }
  return quality === "SD" ? "PPV — SD Backup" : "PPV — HD Server";
}

async function fetchPpvData(): Promise<{
  candidates: EmbedCandidate[];
  combatEvents: SportsEvent[];
}> {
  const hosts = await getPpvHosts();
  const attempts: Array<Promise<Record<string, unknown>>> = [
    ...hosts.slice(0, 3).map(async (base) => {
      const res = await fetch(`${base}/api/streams`, {
        headers: {
          "User-Agent": UA,
          Referer: refererForApiOrigin(base),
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
      return parsed;
    }),
    (async () => {
      const fallbackBase = hosts[0] ?? "https://api.ppv.st";
      const relay = await fetch(`https://r.jina.ai/${fallbackBase}/api/streams`, {
        headers: { "X-Return-Format": "text", "X-No-Cache": "true" },
        cache: "no-store",
        signal: AbortSignal.timeout(6_000),
      });
      if (!relay.ok) throw new Error(`Relay HTTP ${relay.status}`);
      const parsed = tryParseJson(await relay.text());
      if (!parsed || !Array.isArray(parsed.streams)) {
        throw new Error("Invalid relay PPV payload");
      }
      return parsed;
    })(),
  ];

  let json: Record<string, unknown> | null = null;
  try {
    json = await Promise.any(attempts);
  } catch {
    json = null;
  }

  if (!json) return { candidates: [], combatEvents: [] };

  const blocks = Array.isArray(json.streams)
    ? (json.streams as PpvCategoryBlock[])
    : [];

  const candidates: EmbedCandidate[] = [];
  const combatEvents: SportsEvent[] = [];
  const now = Date.now();

  for (const block of blocks) {
    const category = block.category ?? "";
    for (const item of block.streams ?? []) {
      const title = (item.title || item.name || "").trim();
      if (!title) continue;

      const fullTitle = item.tag ? `${item.tag} ${title}` : title;
      const lang = (item.locale || "EN").toUpperCase();

      const mainUrl = validHttpUrl(item.iframe ?? item.embed ?? item.url);
      if (mainUrl) {
        const quality = detectQuality(item.source_tag, mainUrl);
        candidates.push({
          provider: "ppv",
          title: fullTitle,
          url: mainUrl,
          label: formatPpvLabel(item.source_tag, quality),
          quality,
          language: lang,
        });
      }

      if (Array.isArray(item.substreams)) {
        for (const sub of item.substreams) {
          const subUrl = validHttpUrl(sub.iframe ?? sub.embed);
          if (!subUrl) continue;
          const quality = detectQuality(sub.source_tag, subUrl);
          candidates.push({
            provider: "ppv",
            title: fullTitle,
            url: subUrl,
            label: formatPpvLabel(sub.source_tag, quality),
            quality,
            language: (sub.locale || lang).toUpperCase(),
          });
        }
      }

      const combined = `${category} ${item.tag ?? ""} ${title}`;
      const isCombat =
        COMBAT_CATEGORY_RE.test(category) ||
        UFC_MMA_TITLE_RE.test(combined) ||
        BOXING_TITLE_RE.test(combined);

      if (isCombat && item.id !== undefined) {
        let league: "ufc" | "boxing" | null = null;
        if (UFC_MMA_TITLE_RE.test(combined)) league = "ufc";
        else if (
          BOXING_TITLE_RE.test(combined) ||
          /\bboxing\b/i.test(category)
        ) {
          league = "boxing";
        }

        if (league) {
          const startMs = parsePpvTimestamp(item.starts_at) ?? now;
          const endMs = parsePpvTimestamp(item.ends_at);
          const status =
            endMs && now > endMs
              ? "post"
              : now >= startMs - 15 * 60_000 &&
                  (!endMs || now <= endMs + 30 * 60_000)
                ? "in"
                : "pre";

          const matchup = parseCombatMatchup(title, item.tag || category);
          const eventDate = new Date(startMs)
            .toISOString()
            .slice(0, 10)
            .replace(/-/g, "");
          const slug = `${league}-${slugify(matchup.homeAbbr)}-${slugify(matchup.awayAbbr)}-${eventDate}`;

          combatEvents.push({
            id: slug,
            slug,
            league,
            home: matchup.home,
            away: matchup.away,
            home_abbr: matchup.homeAbbr,
            away_abbr: matchup.awayAbbr,
            status_detail: matchup.eventNote || item.tag || null,
            starts_at: new Date(startMs).toISOString(),
            status,
            mirrors: 0,
          });
        }
      }
    }
  }

  return { candidates, combatEvents };
}

interface OnDemandSource {
  name?: string;
  embed?: string;
  sd?: number;
  hd?: number;
}

interface OnDemandStream {
  name?: string;
  embed?: string;
  teams?: { home?: { name?: string }; away?: { name?: string } };
  sources?: OnDemandSource[];
}

interface OnDemandCategory {
  streams?: OnDemandStream[];
}

async function fetchOnDemandCandidates(): Promise<EmbedCandidate[]> {
  const res = await fetch(ONDEMAND_API_URL, {
    headers: { Accept: "application/json", "User-Agent": UA },
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  }).catch(() => null);
  if (!res?.ok) return [];

  try {
    const payload = (await res.json()) as {
      success?: boolean;
      streams?: OnDemandCategory[];
    };
    if (payload?.success !== true || !Array.isArray(payload.streams)) {
      return [];
    }

    const candidates: EmbedCandidate[] = [];
    for (const cat of payload.streams) {
      for (const stream of cat.streams ?? []) {
        const title = [
          stream.name?.trim(),
          stream.teams?.home?.name?.trim(),
          stream.teams?.away?.name?.trim(),
        ]
          .filter(Boolean)
          .join(" ");
        if (!title) continue;

        for (const [idx, src] of (stream.sources ?? []).entries()) {
          const url = validHttpUrl(src.embed);
          if (!url) continue;
          const quality: "HD" | "SD" = src.hd ? "HD" : src.sd ? "SD" : "HD";
          const name = src.name?.trim() || `Server ${idx + 1}`;
          candidates.push({
            provider: "damitv",
            title,
            url,
            label: `DamiTV — ${name}`,
            quality,
            language: "EN",
          });
        }

        const mainUrl = validHttpUrl(stream.embed);
        if (mainUrl) {
          candidates.push({
            provider: "damitv",
            title,
            url: mainUrl,
            label: "DamiTV — Main Embed",
            quality: "HD",
            language: "EN",
          });
        }
      }
    }
    return candidates;
  } catch {
    return [];
  }
}

async function buildSnapshot(): Promise<SportsSnapshot> {
  const [espnEvents, nbaOverlays, nhlOverlays, ppvResult, onDemandCandidates] =
    await Promise.all([
      fetchEspnFixtures(),
      fetchNbaCdnLiveOverlay(),
      fetchNhlCdnLiveOverlay(),
      fetchPpvData(),
      fetchOnDemandCandidates(),
    ]);

  const eventsBySlug = new Map<string, SportsEvent>();
  for (const ev of espnEvents) {
    eventsBySlug.set(ev.slug, ev);
  }
  applyLiveCdnOverlays(eventsBySlug, [...nbaOverlays, ...nhlOverlays]);
  for (const combat of ppvResult.combatEvents) {
    if (!eventsBySlug.has(combat.slug)) {
      eventsBySlug.set(combat.slug, combat);
    }
  }

  const allCandidates = [...ppvResult.candidates, ...onDemandCandidates];
  const mirrorsBySlug = new Map<string, SportsMirror[]>();

  for (const ev of eventsBySlug.values()) {
    const matched: SportsMirror[] = [];
    const seenUrls = new Set<string>();

    if (ev.status !== "post") {
      for (const c of allCandidates) {
        if (seenUrls.has(c.url)) continue;
        if (!matchesEvent(c.title, ev)) continue;
        seenUrls.add(c.url);
        matched.push({
          name: c.label,
          label: c.label,
          url: c.url,
          is_hls: false,
          quality: c.quality,
          language: c.language || "EN",
        });
      }
    }

    mirrorsBySlug.set(ev.slug, matched);
    ev.mirrors = matched.length;
  }

  const events = [...eventsBySlug.values()].sort((a, b) => {
    const order = (s: string) => (s === "in" ? 0 : s === "pre" ? 1 : 2);
    const diff = order(a.status) - order(b.status);
    if (diff !== 0) return diff;
    return Date.parse(a.starts_at) - Date.parse(b.starts_at);
  });

  const ttlMs = computeTieredSportsTtlMs(events);

  return {
    expiresAt: Date.now() + ttlMs,
    ttlMs,
    events,
    eventsBySlug,
    mirrorsBySlug,
  };
}

function triggerBackgroundRefresh(): void {
  if (snapshotInFlight) return;
  snapshotInFlight = buildSnapshot()
    .then((snap) => {
      snapshotCache = snap;
      return snap;
    })
    .catch(() => snapshotCache as SportsSnapshot)
    .finally(() => {
      snapshotInFlight = null;
    });
}

async function getSnapshot(): Promise<SportsSnapshot> {
  const now = Date.now();
  if (snapshotCache) {
    if (now < snapshotCache.expiresAt) {
      return snapshotCache;
    }
    // Stale-while-revalidate: serve last good snapshot instantly, refresh in background.
    triggerBackgroundRefresh();
    return snapshotCache;
  }

  if (snapshotInFlight) return snapshotInFlight;

  snapshotInFlight = buildSnapshot()
    .then((snap) => {
      snapshotCache = snap;
      return snap;
    })
    .finally(() => {
      snapshotInFlight = null;
    });

  return snapshotInFlight;
}

export function getSportsSnapshotTtlSeconds(): number {
  if (!snapshotCache) return 15;
  return Math.max(10, Math.round(snapshotCache.ttlMs / 1000));
}

export async function getFallbackSportsEvents(
  league?: string
): Promise<SportsEvent[]> {
  const snap = await getSnapshot();
  const normalized = league?.trim().toLowerCase();
  if (!normalized || normalized === "all") {
    return snap.events;
  }
  return snap.events.filter((e) => e.league.toLowerCase() === normalized);
}

export async function getFallbackSportsEvent(
  slug: string
): Promise<SportsEvent | null> {
  const snap = await getSnapshot();
  const ev = snap.eventsBySlug.get(slug);
  if (!ev) return null;
  const mirrors = snap.mirrorsBySlug.get(slug) ?? [];
  return {
    ...ev,
    mirrors,
  };
}

export async function getFallbackMirrorsForEvent(
  event: Pick<SportsEvent, "slug" | "home" | "away" | "home_abbr" | "away_abbr" | "league" | "status">
): Promise<SportsMirror[]> {
  if (event.status === "post") return [];
  const snap = await getSnapshot();
  const direct = snap.mirrorsBySlug.get(event.slug);
  if (direct && direct.length > 0) return direct;

  // Fallback match by team names if slug differed slightly from backend
  for (const [slug, candidateEvent] of snap.eventsBySlug.entries()) {
    if (
      candidateEvent.league.toLowerCase() === event.league.toLowerCase() &&
      matchesEvent(`${event.home} ${event.away}`, candidateEvent)
    ) {
      return snap.mirrorsBySlug.get(slug) ?? [];
    }
  }
  return [];
}

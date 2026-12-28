import type {
  SportplusEmbedStream,
  SportplusFixture,
  SportplusHighlightItem,
  SportplusMatchDetail,
  SportplusMatchesResponse,
  SportplusSidebarSport,
  SportplusTeam,
  SportplusTournament,
} from "./sportplus";
import {
  extractDamiTvEmbeds,
  extractPpvStEmbeds,
  fetchDamiTvCategories,
  fetchIptvSportsChannels,
  fetchPpvStCategories,
  validHttpUrl,
  type DamiTvCategory,
  type IptvSportsChannel,
} from "./sportsProviders";
import { normalizeTeamName, resolveTeam, type StoredTeam } from "./teams";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Server cache TTL: 30s while any stream is live, 300s otherwise.
const TTL_LIVE_MS = 30_000;
const TTL_OTHER_MS = 300_000;
const HIGHLIGHTS_TTL_MS = 5 * 60_000;

const ESPN_HIGHLIGHT_LEAGUES: Array<{
  espnPath: string;
  sportName: string;
  tournamentName: string;
}> = [
  { espnPath: "basketball/nba", sportName: "Basketball", tournamentName: "NBA" },
  { espnPath: "football/nfl", sportName: "American Football", tournamentName: "NFL" },
  { espnPath: "hockey/nhl", sportName: "Hockey", tournamentName: "NHL" },
  { espnPath: "mma/ufc", sportName: "Fight", tournamentName: "UFC" },
  { espnPath: "soccer/eng.1", sportName: "Football", tournamentName: "Premier League" },
  { espnPath: "soccer/uefa.champions", sportName: "Football", tournamentName: "Champions League" },
  { espnPath: "soccer/esp.1", sportName: "Football", tournamentName: "LaLiga" },
];

interface TheSportsDbResponse {
  teams?: Array<{ strTeamBadge?: string | null }>;
}

interface EspnCompetitor {
  homeAway?: string;
  score?: string;
  winner?: boolean;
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
  status?: {
    type?: { state?: string; shortDetail?: string; detail?: string };
  };
}

interface EspnEvent {
  id?: string;
  date?: string;
  competitions?: EspnCompetition[];
}

interface GlobalSportsSnapshot {
  expiresAt: number;
  ttlMs: number;
  sidebar: SportplusSidebarSport[];
  allFixtures: SportplusFixture[];
  highlights: SportplusHighlightItem[];
  detailsById: Map<number, SportplusMatchDetail>;
}

let snapshotCache: GlobalSportsSnapshot | null = null;
let snapshotInFlight: Promise<GlobalSportsSnapshot> | null = null;
let highlightsCache: { expiresAt: number; items: SportplusHighlightItem[] } | null = null;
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
  return ((h >>> 0) % 900_000) + 100_000;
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

function formatCategoryName(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return "Sports";
  return cleaned
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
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
      {
        headers: { "User-Agent": UA, Accept: "application/json" },
        signal: AbortSignal.timeout(2500),
      }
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

/** Ingest-time resolution: local teams snapshot, stream badge, then cached TheSportsDB badge. */
function resolveTeamInfo(
  name: string,
  streamColor: string | null,
  streamBadge: string | null
): ResolvedTeamInfo {
  const local: StoredTeam | null = resolveTeam(name);
  if (local) {
    return {
      espnId: local.espnId,
      logoUrl: local.logoUrl ? `/api/img/${local.espnId}` : streamBadge,
      color: local.color ?? streamColor,
      altColor: local.altColor,
    };
  }
  const badge = streamBadge ?? externalBadgeCache.get(normalizeTeamName(name)) ?? null;
  return { espnId: null, logoUrl: badge, color: streamColor, altColor: null };
}

function toSportplusTeam(
  name: string,
  streamColor: string | null,
  streamBadge: string | null,
  code?: string | null
): SportplusTeam {
  const info = resolveTeamInfo(name, streamColor, streamBadge);
  return {
    pk_id: hashPositiveInt(`team:${name.toLowerCase()}`),
    name,
    code: code ?? null,
    espnId: info.espnId,
    logoUrl: info.logoUrl,
    color: info.color,
    altColor: info.altColor,
  };
}

function isSoccerCategory(category: string): boolean {
  const c = category.toLowerCase();
  return c.includes("soccer") || c === "football";
}

async function preResolveExternalBadges(categories: DamiTvCategory[]): Promise<void> {
  const missing = new Map<string, string>();
  for (const cat of categories) {
    if (!isSoccerCategory(cat.category || "")) continue;
    for (const item of cat.streams ?? []) {
      const title = (item.name || "").trim();
      if (!title) continue;
      const fallbackSplit = splitTeams(title);
      const home = item.teams?.home?.name?.trim() || fallbackSplit.home;
      const away = item.teams?.away?.name?.trim() || fallbackSplit.away;
      const homeBadge = validHttpUrl(item.teams?.home?.badge);
      const awayBadge = validHttpUrl(item.teams?.away?.badge);
      for (const [name, badge] of [
        [home, homeBadge],
        [away, awayBadge],
      ] as const) {
        if (badge) continue;
        const key = normalizeTeamName(name);
        if (!key || externalBadgeCache.has(key) || resolveTeam(name)) continue;
        missing.set(key, name);
      }
    }
  }
  await Promise.allSettled(
    [...missing.values()].slice(0, 6).map((name) => fetchTheSportsDbBadge(name))
  );
}

async function fetchFinishedHighlights(): Promise<SportplusHighlightItem[]> {
  const now = Date.now();
  if (highlightsCache && now < highlightsCache.expiresAt) {
    return highlightsCache.items;
  }

  // Fetch today's finished scoreboards only to stay well within Cloudflare Worker subrequest limits.
  const dates = [new Date(now).toISOString().slice(0, 10).replace(/-/g, "")];

  const tasks: Array<{
    date: string;
    espnPath: string;
    sportName: string;
    tournamentName: string;
  }> = [];

  for (const date of dates) {
    for (const league of ESPN_HIGHLIGHT_LEAGUES) {
      tasks.push({ date, ...league });
    }
  }

  const batches = await Promise.all(
    tasks.map(async ({ date, espnPath, sportName, tournamentName }) => {
      const url = `https://site.api.espn.com/apis/site/v2/sports/${espnPath}/scoreboard?dates=${date}`;
      const res = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      }).catch(() => null);
      if (!res?.ok) return [];
      try {
        const json = (await res.json()) as { events?: EspnEvent[] };
        const results: SportplusHighlightItem[] = [];
        for (const ev of json.events ?? []) {
          const comps = ev.competitions ?? [];
          const compsToProcess =
            tournamentName === "UFC" ? comps.slice(0, 4) : comps.slice(0, 1);

          for (const comp of compsToProcess) {
            if (comp.status?.type?.state !== "post") continue;
            const competitors = comp.competitors ?? [];
            const home =
              competitors.find((c) => c.homeAway === "home") ?? competitors[0];
            const away =
              competitors.find((c) => c.homeAway === "away") ?? competitors[1];
            const homeName =
              home?.team?.displayName || home?.athlete?.displayName;
            const awayName =
              away?.team?.displayName || away?.athlete?.displayName;
            if (!homeName || !awayName) continue;

            const homeScore = home?.score ?? null;
            const awayScore = away?.score ?? null;
            let homeWinner: boolean | null =
              typeof home?.winner === "boolean" ? home.winner : null;
            let awayWinner: boolean | null =
              typeof away?.winner === "boolean" ? away.winner : null;

            if (
              homeWinner === null &&
              awayWinner === null &&
              homeScore !== null &&
              awayScore !== null
            ) {
              const h = Number(homeScore);
              const a = Number(awayScore);
              if (!Number.isNaN(h) && !Number.isNaN(a) && h !== a) {
                homeWinner = h > a;
                awayWinner = a > h;
              }
            }

            const title = `${homeName} vs ${awayName}`;
            const start = comp.date || ev.date || new Date(now).toISOString();
            const id = `hl-${tournamentName.toLowerCase().replace(/\s+/g, "-")}-${ev.id ?? hashPositiveInt(`${title}:${start}`)}-${homeName.slice(0, 4).toLowerCase()}`;
            const highlightsQuery = `${title} ${tournamentName} full game highlights`;
            const replayQuery = `${title} ${tournamentName} full game replay`;

            results.push({
              id,
              title,
              sport_name: sportName,
              tournament_name: tournamentName,
              home: toSportplusTeam(
                homeName,
                null,
                home?.team?.logo || home?.athlete?.flag?.href || null,
                home?.team?.abbreviation || home?.athlete?.shortName || null
              ),
              away: toSportplusTeam(
                awayName,
                null,
                away?.team?.logo || away?.athlete?.flag?.href || null,
                away?.team?.abbreviation || away?.athlete?.shortName || null
              ),
              home_score: homeScore,
              away_score: awayScore,
              home_winner: homeWinner,
              away_winner: awayWinner,
              status_detail:
                comp.status?.type?.shortDetail || comp.status?.type?.detail || "Final",
              start,
              highlights_url: `https://www.youtube.com/results?search_query=${encodeURIComponent(highlightsQuery)}`,
              replay_url: `https://www.youtube.com/results?search_query=${encodeURIComponent(replayQuery)}`,
            });
          }
        }
        return results;
      } catch {
        return [];
      }
    })
  );

  const deduped = new Map<string, SportplusHighlightItem>();
  for (const item of batches.flat()) {
    deduped.set(item.id, item);
  }
  const sorted = [...deduped.values()].sort(
    (a, b) => Date.parse(b.start) - Date.parse(a.start)
  );
  highlightsCache = {
    expiresAt: Date.now() + HIGHLIGHTS_TTL_MS,
    items: sorted,
  };
  return sorted;
}

function normalizeChannelKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(hd|sd|usa|uk|us|en|tv|channel|network|live)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findMatchingIptvBackups(
  sourceStreams: SportplusEmbedStream[],
  iptvChannels: IptvSportsChannel[],
  fixtureId: number
): SportplusEmbedStream[] {
  if (iptvChannels.length === 0 || sourceStreams.length === 0) return [];
  const sourceKeys = new Set<string>();
  for (const s of sourceStreams) {
    const raw = s.label.replace(/^(?:PPV|DamiTV)\s*[—-]\s*/i, "");
    const key = normalizeChannelKey(raw);
    if (key.length >= 5) sourceKeys.add(key);
  }
  if (sourceKeys.size === 0) return [];

  const matched: SportplusEmbedStream[] = [];
  const seenUrls = new Set<string>();
  for (const ch of iptvChannels) {
    const chKey = normalizeChannelKey(ch.name);
    if (chKey.length < 5) continue;
    let hit = false;
    for (const sk of sourceKeys) {
      if (sk === chKey || (sk.length >= 7 && (chKey.includes(sk) || sk.includes(chKey)))) {
        hit = true;
        break;
      }
    }
    if (!hit || seenUrls.has(ch.url)) continue;
    seenUrls.add(ch.url);
    matched.push({
      label: `IPTV (Ad-Free) — ${ch.name}`,
      url: ch.url,
      quality: ch.quality,
      language: "EN",
      is_hls: true,
      provider: "iptv",
      kind: "failover",
      groupId: `iptv:${fixtureId}`,
    });
    if (matched.length >= 2) break;
  }
  return matched;
}

function buildMatchMergeKey(
  homeName: string,
  awayName: string,
  title: string
): string {
  const h = normalizeTeamName(homeName);
  const a = normalizeTeamName(awayName);
  if (h && a && a !== "live feed" && a !== h) {
    return h < a ? `${h}|${a}` : `${a}|${h}`;
  }
  return normalizeTeamName(title) || h;
}

function normalizeSportCategoryName(raw: string): string {
  const formatted = formatCategoryName(raw);
  const lower = formatted.toLowerCase();
  if (lower === "ice hockey") return "Hockey";
  if (lower === "soccer") return "Football";
  if (lower === "mma" || lower === "boxing" || lower === "combat sports") {
    return "Fight";
  }
  if (lower === "motorsport" || lower === "motorsports" || lower === "racing") {
    return "Motor Sports";
  }
  return formatted;
}

async function buildGlobalSnapshot(): Promise<GlobalSportsSnapshot | null> {
  const [ppvRes, damiRes, highlights, iptvChannels] = await Promise.all([
    fetchPpvStCategories(),
    fetchDamiTvCategories(),
    fetchFinishedHighlights(),
    fetchIptvSportsChannels(60),
  ]);

  if (!ppvRes.ok && !damiRes.ok && iptvChannels.length === 0) return null;
  const now = Date.now();
  await preResolveExternalBadges(damiRes.categories);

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
  const fixtureByMergeKey = new Map<string, SportplusFixture>();

  const registerSportCounts = (
    sportId: number,
    sportName: string,
    tournamentId: number,
    tournamentName: string,
    isLive: boolean
  ) => {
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
  };

  // 1. Primary live-match provider: PPV.st (streamer.st embeds with HD + SD substreams)
  for (const cat of ppvRes.categories) {
    const sportName = normalizeSportCategoryName(cat.category || "Sports");
    const sportId = hashPositiveInt(`sport:${sportName.toLowerCase()}`);

    for (const item of cat.streams ?? []) {
      const title = (item.name || "").trim();
      if (!title) continue;

      const ppvEmbeds = extractPpvStEmbeds(item);
      if (ppvEmbeds.length === 0) continue;

      const fixtureId = hashPositiveInt(`ppv:${item.id ?? `${sportId}:${title}`}`);
      const streamGroupId = `ppv:${fixtureId}`;

      const ppvEmbedStreams: SportplusEmbedStream[] = ppvEmbeds.map((e, idx) => ({
        label: e.label,
        url: e.url,
        quality: e.quality,
        language: e.language,
        is_hls: false,
        provider: "ppv",
        kind: idx === 0 ? "parent" : "variant",
        groupId: streamGroupId,
      }));

      const iptvBackups = findMatchingIptvBackups(
        ppvEmbedStreams,
        iptvChannels,
        fixtureId
      );
      const embedStreams: SportplusEmbedStream[] = [
        ...ppvEmbedStreams,
        ...iptvBackups,
      ];

      const tournamentName = (item.tag || sportName).trim();
      const tournamentId = hashPositiveInt(
        `tourney:${sportId}:${tournamentName.toLowerCase()}`
      );

      const rawStart = parseTimestampMs(item.starts_at);
      const rawEnd = parseTimestampMs(item.ends_at);
      const isAlwaysLive = Boolean(item.always_live) || Boolean(cat.always_live);
      const startMs = rawStart && rawStart > 0 ? rawStart : now;
      const endMs = rawEnd && rawEnd > 0 ? rawEnd : null;
      const effectiveEndMs = endMs ?? startMs + 3 * 60 * 60_000;
      const isLive =
        isAlwaysLive ||
        (now >= startMs - 15 * 60_000 && now <= effectiveEndMs + 20 * 60_000);

      const split = splitTeams(title);
      const homeName = split.home;
      const awayName = split.away;
      const homeColor = sanitizeHexColor(item.colors?.[0]);
      const awayColor = sanitizeHexColor(item.colors?.[1]);

      const fixture: SportplusFixture = {
        id: fixtureId,
        name: title,
        sport_id: sportId,
        tournament_id: tournamentId,
        home: toSportplusTeam(homeName, homeColor, null),
        away: toSportplusTeam(awayName, awayColor, null),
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
        blurhash: typeof item.blurhash === "string" ? item.blurhash : null,
      };

      allFixtures.push(fixture);

      const mergeKey = buildMatchMergeKey(homeName, awayName, title);
      if (mergeKey && !fixtureByMergeKey.has(mergeKey)) {
        fixtureByMergeKey.set(mergeKey, fixture);
      }

      detailsById.set(fixtureId, {
        ...fixture,
        end: endMs ? new Date(endMs).toISOString() : null,
        uri: item.uri_name ?? null,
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

      registerSportCounts(sportId, sportName, tournamentId, tournamentName, isLive);
    }
  }

  // 2. Primary stream provider: DamiTV (prepended ahead of PPV mirrors on matching fixtures, or added standalone)
  for (const cat of damiRes.categories) {
    const sportName = normalizeSportCategoryName(cat.category || "Sports");
    const sportId = hashPositiveInt(`sport:${sportName.toLowerCase()}`);

    for (const item of cat.streams ?? []) {
      const title = (item.name || "").trim();
      if (!title) continue;

      const fixtureId = hashPositiveInt(`damitv:${item.id ?? `${sportId}:${title}`}`);
      const streamGroupId = `damitv:${fixtureId}`;

      const damiEmbeds = extractDamiTvEmbeds(item);
      if (damiEmbeds.length === 0) continue;

      const damiEmbedStreams: SportplusEmbedStream[] = damiEmbeds.map((e, idx) => ({
        label: e.label,
        url: e.url,
        quality: e.quality,
        language: e.language,
        is_hls: false,
        provider: "damitv",
        kind: idx === 0 ? "parent" : "variant",
        groupId: streamGroupId,
      }));

      const fallbackSplit = splitTeams(title);
      const homeName = item.teams?.home?.name?.trim() || fallbackSplit.home;
      const awayName = item.teams?.away?.name?.trim() || fallbackSplit.away;
      const mergeKey = buildMatchMergeKey(homeName, awayName, title);
      const existing = mergeKey ? fixtureByMergeKey.get(mergeKey) : undefined;

      if (existing) {
        const existingStreams = existing.embed_streams ?? [];
        const existingUrls = new Set(existingStreams.map((s) => s.url));
        const newDami = damiEmbedStreams.filter((s) => !existingUrls.has(s.url));
        if (newDami.length > 0) {
          const existingDami = existingStreams.filter((s) => s.provider === "damitv");
          const existingOther = existingStreams
            .filter((s) => s.provider !== "damitv")
            .map((s) => (s.kind === "parent" ? { ...s, kind: "failover" as const } : s));
          const allDami = [...existingDami, ...newDami].map((s, idx) => ({
            ...s,
            kind: idx === 0 ? ("parent" as const) : ("variant" as const),
          }));
          const merged = [...allDami, ...existingOther];
          existing.embed_streams = merged;
          const existingDetail = detailsById.get(existing.id);
          if (existingDetail) existingDetail.embed_streams = merged;
        }
        continue;
      }

      const iptvBackups = findMatchingIptvBackups(
        damiEmbedStreams,
        iptvChannels,
        fixtureId
      );
      const embedStreams: SportplusEmbedStream[] = [
        ...damiEmbedStreams,
        ...iptvBackups,
      ];

      const tournamentName = (item.league || sportName).trim();
      const tournamentId = hashPositiveInt(
        `tourney:${sportId}:${tournamentName.toLowerCase()}`
      );

      const startMs = parseTimestampMs(item.starts_at) ?? now;
      const endMs = parseTimestampMs(item.ends_at);
      const isAlwaysLive = Boolean(item.always_live);
      const effectiveEndMs = endMs ?? startMs + 3 * 60 * 60_000;
      const isLive =
        isAlwaysLive ||
        item.status === "live" ||
        (now >= startMs - 15 * 60_000 && now <= effectiveEndMs + 20 * 60_000);

      const homeColor = sanitizeHexColor(item.teams?.home?.color);
      const awayColor = sanitizeHexColor(item.teams?.away?.color);
      const homeBadge = validHttpUrl(item.teams?.home?.badge);
      const awayBadge = validHttpUrl(item.teams?.away?.badge);

      const fixture: SportplusFixture = {
        id: fixtureId,
        name: title,
        sport_id: sportId,
        tournament_id: tournamentId,
        home: toSportplusTeam(homeName, homeColor, homeBadge),
        away: toSportplusTeam(awayName, awayColor, awayBadge),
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
        blurhash: null,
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
        shard: "damitv-embed",
      });

      registerSportCounts(sportId, sportName, tournamentId, tournamentName, isLive);
    }
  }

  // Add Public IPTV (iptv-org) Ad-Free HLS Sports Channels as secondary live section
  if (iptvChannels.length > 0) {
    const iptvSportName = "IPTV Live";
    const iptvSportId = hashPositiveInt(`sport:${iptvSportName.toLowerCase()}`);

    for (const ch of iptvChannels) {
      const fixtureId = hashPositiveInt(`iptv:${ch.id}:${ch.url}`);
      const tournamentName = ch.group;
      const tournamentId = hashPositiveInt(
        `tourney:${iptvSportId}:${tournamentName.toLowerCase()}`
      );
      const embedStreams: SportplusEmbedStream[] = [
        {
          label: `IPTV (Ad-Free) — ${ch.name}`,
          url: ch.url,
          quality: ch.quality,
          language: "EN",
          is_hls: true,
          provider: "iptv",
          kind: "parent",
          groupId: `iptv:${fixtureId}`,
        },
      ];

      const fixture: SportplusFixture = {
        id: fixtureId,
        name: ch.name,
        sport_id: iptvSportId,
        tournament_id: tournamentId,
        home: toSportplusTeam(ch.name, null, ch.logo),
        away: toSportplusTeam("Live Feed", null, null),
        start: new Date(now).toISOString(),
        status: "live",
        is_live: true,
        time_sec: null,
        score: [],
        home_score: null,
        away_score: null,
        odds: null,
        has_chan: true,
        sport_name: iptvSportName,
        tournament_name: tournamentName,
        embed_streams: embedStreams,
        home_color: null,
        away_color: null,
        poster: ch.logo,
        blurhash: null,
      };

      allFixtures.push(fixture);

      detailsById.set(fixtureId, {
        ...fixture,
        end: null,
        uri: null,
        sport_name: iptvSportName,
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
        shard: "iptv-hls",
      });

      let sportEntry = sportsMap.get(iptvSportId);
      if (!sportEntry) {
        sportEntry = {
          id: iptvSportId,
          name: iptvSportName,
          liveCount: 0,
          upcomingCount: 0,
          tournaments: new Map(),
        };
        sportsMap.set(iptvSportId, sportEntry);
      }
      sportEntry.liveCount += 1;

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
      tourneyEntry.liveCount += 1;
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
        .sort(
          (a, b) =>
            b.liveCount - a.liveCount || b.upcomingCount - a.upcomingCount
        )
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
    highlights,
    detailsById,
  };
}

function emptySnapshot(): GlobalSportsSnapshot {
  return {
    expiresAt: Date.now() + 10_000,
    ttlMs: 10_000,
    sidebar: [],
    allFixtures: [],
    highlights: [],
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

export async function getFallbackSportplusSidebar(): Promise<
  SportplusSidebarSport[]
> {
  const snap = await getGlobalSnapshot();
  return snap.sidebar;
}

export async function getFallbackSportplusMatches(opts?: {
  sportId?: number;
  tournamentId?: number;
}): Promise<SportplusMatchesResponse> {
  const snap = await getGlobalSnapshot();
  let items = snap.allFixtures;
  let highlights = snap.highlights;
  if (opts?.sportId && opts?.tournamentId) {
    items = items.filter(
      (f) => f.sport_id === opts.sportId && f.tournament_id === opts.tournamentId
    );
  } else if (opts?.sportId) {
    items = items.filter((f) => f.sport_id === opts.sportId);
    const sport = snap.sidebar.find((s) => Number(s.id) === opts.sportId);
    if (sport) {
      const target = sport.name.toLowerCase();
      highlights = highlights.filter((h) => h.sport_name.toLowerCase() === target);
    }
  }
  return {
    items,
    highlights,
    shard: "damitv-embed",
    source: "damitv",
  };
}

export async function getFallbackSportplusMatchDetail(
  id: number
): Promise<SportplusMatchDetail | null> {
  const snap = await getGlobalSnapshot();
  return snap.detailsById.get(id) ?? null;
}

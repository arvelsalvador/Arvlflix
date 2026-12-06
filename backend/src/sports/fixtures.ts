import { sportsStore } from './store.js';

export const ESPN_LEAGUE_PATHS: Record<string, string> = {
  nba: 'basketball/nba',
  nfl: 'football/nfl',
  nhl: 'hockey/nhl',
  ufc: 'mma/ufc',
};

const slugify = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

interface EspnCompetitor {
  homeAway?: string;
  score?: string;
  winner?: boolean;
  records?: Array<{
    name?: string;
    type?: string;
    summary?: string;
  }>;
  team?: {
    abbreviation?: string;
    displayName?: string;
    logo?: string;
  };
  athlete?: {
    shortName?: string;
    displayName?: string;
    flag?: { href?: string };
  };
}

interface EspnCompetition {
  date?: string;
  competitors?: EspnCompetitor[];
  venue?: {
    fullName?: string;
  };
  status?: {
    type?: {
      state?: string;
      shortDetail?: string;
      detail?: string;
    };
  };
}

interface EspnEvent {
  id?: string;
  date?: string;
  competitions?: EspnCompetition[];
}

export interface EspnHighlightClip {
  id: string;
  headline: string;
  duration: number | null;
  thumbnail: string | null;
  mp4Url: string;
}

interface EspnSummaryVideo {
  id?: string | number;
  headline?: string;
  duration?: number;
  thumbnail?: string;
  links?: {
    source?: {
      href?: string;
      HD?: { href?: string };
      full?: { href?: string };
      mezzanine?: { href?: string };
      flash?: { href?: string };
    };
  };
}

const highlightsCache = new Map<
  string,
  { expiresAt: number; clips: EspnHighlightClip[] }
>();

const searchClipsCache = new Map<
  string,
  { expiresAt: number; clips: EspnHighlightClip[] }
>();

interface EspnSearchV2Response {
  results?: Array<{
    type?: string;
    contents?: Array<{
      id?: string | number;
      uid?: string;
      displayName?: string;
    }>;
  }>;
}

interface EspnClipDetailResponse {
  videos?: Array<{
    id?: string | number;
    headline?: string;
    duration?: number;
    thumbnail?: string;
    links?: {
      source?: {
        href?: string;
        HD?: { href?: string };
        full?: { href?: string };
        mezzanine?: { href?: string };
        flash?: { href?: string };
      };
    };
  }>;
}

export async function fetchEspnSearchClips(
  query: string,
  limit = 8
): Promise<EspnHighlightClip[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const cacheKey = `${cleanQuery.toLowerCase()}::${limit}`;
  const cached = searchClipsCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.clips;
  }

  const searchRes = await fetch(
    `https://site.api.espn.com/apis/search/v2?query=${encodeURIComponent(cleanQuery)}&limit=${limit}&type=clips`,
    { signal: AbortSignal.timeout(10_000) }
  ).catch(() => null);

  if (!searchRes?.ok) return [];

  try {
    const searchData = (await searchRes.json()) as EspnSearchV2Response;
    const clipIds: string[] = [];
    const seenIds = new Set<string>();

    for (const group of searchData.results ?? []) {
      for (const item of group.contents ?? []) {
        let id = item.id !== undefined ? String(item.id) : '';
        if (!id && typeof item.uid === 'string') {
          const m = item.uid.match(/(\d+)$/);
          if (m) id = m[1];
        }
        if (!id || seenIds.has(id)) continue;
        seenIds.add(id);
        clipIds.push(id);
        if (clipIds.length >= limit) break;
      }
      if (clipIds.length >= limit) break;
    }

    if (clipIds.length === 0) return [];

    const resolved = await Promise.all(
      clipIds.map(async (id): Promise<EspnHighlightClip | null> => {
        const res = await fetch(
          `https://api-app.espn.com/v1/video/clips/${encodeURIComponent(id)}`,
          { signal: AbortSignal.timeout(8_000) }
        ).catch(() => null);
        if (!res?.ok) return null;
        try {
          const data = (await res.json()) as EspnClipDetailResponse;
          const v = data.videos?.[0];
          if (!v) return null;
          const src = v.links?.source;
          const mp4Url =
            src?.HD?.href ||
            src?.full?.href ||
            src?.href ||
            src?.mezzanine?.href ||
            src?.flash?.href;
          if (!mp4Url || !v.headline) return null;
          return {
            id: String(v.id ?? id),
            headline: v.headline,
            duration: typeof v.duration === 'number' ? v.duration : null,
            thumbnail: v.thumbnail ?? null,
            mp4Url,
          };
        } catch {
          return null;
        }
      })
    );

    const seenUrls = new Set<string>();
    const clips: EspnHighlightClip[] = [];
    for (const clip of resolved) {
      if (!clip || seenUrls.has(clip.mp4Url)) continue;
      seenUrls.add(clip.mp4Url);
      clips.push(clip);
    }

    const now = Date.now();
    for (const [k, v] of searchClipsCache.entries()) {
      if (now >= v.expiresAt) searchClipsCache.delete(k);
    }
    searchClipsCache.set(cacheKey, {
      expiresAt: now + 15 * 60 * 1000,
      clips,
    });
    return clips;
  } catch {
    return [];
  }
}

export async function fetchLeagueHighlights(
  league: string,
  limit = 10
): Promise<EspnHighlightClip[]> {
  const norm = league.trim().toLowerCase();
  if (norm === 'boxing') {
    return fetchEspnSearchClips('boxing highlights', limit);
  }
  if (norm === 'ufc') {
    return fetchEspnSearchClips('ufc highlights', limit);
  }
  return [];
}

export async function fetchEventHighlights(
  league: string,
  espnId?: string | null,
  eventHint?: { home?: string; away?: string }
): Promise<EspnHighlightClip[]> {
  const normLeague = league.toLowerCase();
  if (normLeague === 'ufc' || normLeague === 'boxing') {
    const matchupQuery = [eventHint?.home, eventHint?.away, normLeague]
      .filter((s): s is string => Boolean(s && s.trim() && s.trim().toLowerCase() !== 'fight night'))
      .join(' ');
    if (matchupQuery) {
      const matched = await fetchEspnSearchClips(matchupQuery, 8);
      if (matched.length > 0) return matched;
    }
    return fetchLeagueHighlights(normLeague, 8);
  }

  if (!espnId) return [];
  const espnPath = ESPN_LEAGUE_PATHS[normLeague];
  if (!espnPath) return [];

  const cacheKey = `${league}:${espnId}`;
  const cached = highlightsCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.clips;
  }

  const res = await fetch(
    `https://site.api.espn.com/apis/site/v2/sports/${espnPath}/summary?event=${encodeURIComponent(espnId)}`,
    { signal: AbortSignal.timeout(12_000) }
  ).catch(() => null);

  if (!res?.ok) return [];

  try {
    const data = (await res.json()) as {
      videos?: EspnSummaryVideo[];
      article?: { video?: EspnSummaryVideo[] };
    };
    const rawVideos: EspnSummaryVideo[] = [
      ...(data.article?.video ?? []),
      ...(data.videos ?? []),
    ];

    const seenIds = new Set<string>();
    const seenUrls = new Set<string>();
    const clips: EspnHighlightClip[] = [];

    for (const v of rawVideos) {
      const src = v.links?.source;
      const mp4Url =
        src?.HD?.href ||
        src?.full?.href ||
        src?.href ||
        src?.mezzanine?.href ||
        src?.flash?.href;
      if (!mp4Url || !v.headline) continue;

      const id = String(v.id ?? clips.length + 1);
      if (seenIds.has(id) || seenUrls.has(mp4Url)) continue;
      seenIds.add(id);
      seenUrls.add(mp4Url);

      clips.push({
        id,
        headline: v.headline,
        duration: typeof v.duration === 'number' ? v.duration : null,
        thumbnail: v.thumbnail ?? null,
        mp4Url,
      });
    }

    // Put full-game highlight recap first, then all individual plays
    const isGameRecap = (headline: string) =>
      /\b(game highlights|full highlights|game recap)\b/i.test(headline);
    clips.sort((a, b) => {
      const aRecap = isGameRecap(a.headline) ? 0 : 1;
      const bRecap = isGameRecap(b.headline) ? 0 : 1;
      return aRecap - bRecap;
    });

    const now = Date.now();
    for (const [k, v] of highlightsCache.entries()) {
      if (now >= v.expiresAt) highlightsCache.delete(k);
    }
    highlightsCache.set(cacheKey, {
      expiresAt: now + 10 * 60 * 1000,
      clips,
    });
    return clips;
  } catch {
    return [];
  }
}

export async function pullFixtures(): Promise<number> {
  const tasks: Array<{ date: string; league: string; espnPath: string; defaultBoard?: boolean }> = [];
  for (const offsetDays of [-1, 0, 1, 2, 3]) {
    const date = new Date(Date.now() + offsetDays * 864e5)
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, '');
    for (const [league, espnPath] of Object.entries(ESPN_LEAGUE_PATHS)) {
      tasks.push({ date, league, espnPath });
    }
  }
  // Also pull ESPN's default UFC scoreboard (current/next weekend fight card)
  tasks.push({
    date: new Date().toISOString().slice(0, 10).replace(/-/g, ''),
    league: 'ufc',
    espnPath: ESPN_LEAGUE_PATHS.ufc,
    defaultBoard: true,
  });

  const responses = await Promise.all(
    tasks.map(async ({ date, league, espnPath, defaultBoard }) => {
      const url = defaultBoard
        ? `https://site.api.espn.com/apis/site/v2/sports/${espnPath}/scoreboard`
        : `https://site.api.espn.com/apis/site/v2/sports/${espnPath}/scoreboard?dates=${date}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(12_000) }).catch(() => null);
      if (!res?.ok) return null;
      try {
        const json = (await res.json()) as { events?: EspnEvent[] };
        return { date, league, events: json.events ?? [] };
      } catch {
        return null;
      }
    })
  );

  let upserted = 0;
  for (const batch of responses) {
    if (!batch) continue;
    const { date, league, events } = batch;
    for (const e of events) {
      const competitions = e.competitions ?? [];
      const compsToProcess =
        league === 'ufc' ? competitions.slice(0, 5) : competitions.slice(0, 1);

      for (const c of compsToProcess) {
        const competitors = c.competitors ?? [];
        const home =
          competitors.find((x) => x.homeAway === 'home') ?? competitors[0];
        const away =
          competitors.find((x) => x.homeAway === 'away') ?? competitors[1];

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

        const getOverallRecord = (comp?: EspnCompetitor): string | null => {
          const recs = comp?.records;
          if (!Array.isArray(recs) || recs.length === 0) return null;
          const total =
            recs.find((r) => r.type === 'total' || r.name === 'overall') ??
            recs[0];
          return total?.summary?.trim() || null;
        };

        const eventDate = (c.date || e.date || '')
          .slice(0, 10)
          .replace(/-/g, '') || date;
        const eventSlug = `${league}-${slugify(homeAbbr)}-${slugify(awayAbbr)}-${eventDate}`;
        const statusState = c.status?.type?.state ?? 'pre';
        const homeScoreStr = home?.score ?? null;
        const awayScoreStr = away?.score ?? null;
        let homeWinner: boolean | null =
          typeof home?.winner === 'boolean' ? home.winner : null;
        let awayWinner: boolean | null =
          typeof away?.winner === 'boolean' ? away.winner : null;

        if (
          statusState === 'post' &&
          homeWinner === null &&
          awayWinner === null &&
          homeScoreStr !== null &&
          awayScoreStr !== null
        ) {
          const hNum = Number(homeScoreStr);
          const aNum = Number(awayScoreStr);
          if (!Number.isNaN(hNum) && !Number.isNaN(aNum) && hNum !== aNum) {
            homeWinner = hNum > aNum;
            awayWinner = aNum > hNum;
          }
        }

        sportsStore.upsertEvent({
          slug: eventSlug,
          league,
          home: homeName,
          away: awayName,
          home_abbr: homeAbbr,
          away_abbr: awayAbbr,
          home_logo: home?.team?.logo || home?.athlete?.flag?.href || null,
          away_logo: away?.team?.logo || away?.athlete?.flag?.href || null,
          home_score: homeScoreStr,
          away_score: awayScoreStr,
          home_record: getOverallRecord(home),
          away_record: getOverallRecord(away),
          home_winner: homeWinner,
          away_winner: awayWinner,
          status_detail:
            c.status?.type?.shortDetail || c.status?.type?.detail || null,
          venue: c.venue?.fullName || null,
          starts_at: c.date || e.date || new Date().toISOString(),
          status: statusState,
          espn_id: e.id ?? null,
        });
        upserted += 1;
      }
    }
  }

  console.log(
    `[sports:fixtures] synced ${upserted} events (total in store: ${sportsStore.getCounts().events})`
  );
  return upserted;
}

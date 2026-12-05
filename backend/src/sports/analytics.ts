import { ESPN_LEAGUE_PATHS } from './fixtures.js';
import type { SportsEventRow } from './store.js';

export interface MatchTeamAnalytics {
  name: string;
  abbr: string;
  logo: string | null;
  score: string | null;
  record: string | null;
  winner: boolean | null;
  lineScores: string[];
}

export interface MatchStatComparison {
  key: string;
  label: string;
  homeValue: string;
  awayValue: string;
  homeNumeric: number | null;
  awayNumeric: number | null;
  higherIsBetter: boolean;
}

export interface MatchLeaderEntry {
  name: string;
  shortName: string;
  position: string | null;
  headshot: string | null;
  displayValue: string;
}

export interface MatchLeaderCategory {
  category: string;
  homeLeader: MatchLeaderEntry | null;
  awayLeader: MatchLeaderEntry | null;
}

export interface MatchWinProbability {
  homePct: number;
  awayPct: number;
  source: 'predictor' | 'live' | 'final';
}

export interface MatchAnalytics {
  slug: string;
  league: string;
  status: string;
  statusDetail: string | null;
  startsAt: string;
  venue: string | null;
  attendance: number | null;
  broadcast: string | null;
  periods: string[];
  teams: {
    home: MatchTeamAnalytics;
    away: MatchTeamAnalytics;
  };
  winProbability: MatchWinProbability | null;
  teamStats: MatchStatComparison[];
  leaders: MatchLeaderCategory[];
  fetchedAt: string;
}

interface EspnSummaryCompetitor {
  id?: string;
  homeAway?: string;
  winner?: boolean;
  score?: string;
  record?: Array<{ summary?: string; type?: string; displayValue?: string }>;
  linescores?: Array<{ displayValue?: string; value?: number }>;
  team?: {
    id?: string;
    abbreviation?: string;
    displayName?: string;
    logos?: Array<{ href?: string }>;
    logo?: string;
  };
}

interface EspnSummaryBoxTeam {
  homeAway?: string;
  team?: {
    id?: string;
    abbreviation?: string;
    displayName?: string;
  };
  statistics?: Array<{
    name?: string;
    label?: string;
    displayValue?: string;
  }>;
}

interface EspnSummaryLeaderBlock {
  team?: {
    id?: string;
    abbreviation?: string;
  };
  leaders?: Array<{
    name?: string;
    displayName?: string;
    shortDisplayName?: string;
    leaders?: Array<{
      displayValue?: string;
      athlete?: {
        displayName?: string;
        shortName?: string;
        position?: { abbreviation?: string };
        headshot?: { href?: string };
      };
    }>;
  }>;
}

interface EspnSummaryResponse {
  header?: {
    competitions?: Array<{
      date?: string;
      competitors?: EspnSummaryCompetitor[];
      broadcasts?: Array<{ media?: { shortName?: string } }>;
      status?: {
        type?: {
          state?: string;
          shortDetail?: string;
          detail?: string;
        };
      };
    }>;
  };
  gameInfo?: {
    venue?: { fullName?: string };
    attendance?: number;
  };
  boxscore?: {
    teams?: EspnSummaryBoxTeam[];
  };
  predictor?: {
    homeTeam?: { gameProjection?: string | number };
    awayTeam?: { gameProjection?: string | number };
  };
  winprobability?: Array<{
    homeWinPercentage?: number;
  }>;
  leaders?: EspnSummaryLeaderBlock[];
}

const analyticsCache = new Map<
  string,
  { expiresAt: number; data: MatchAnalytics }
>();

const LEAGUE_STAT_CONFIG: Record<
  string,
  Array<{ names: string[]; label: string; higherIsBetter: boolean }>
> = {
  nba: [
    { names: ['fieldGoalPct'], label: 'FG %', higherIsBetter: true },
    { names: ['threePointFieldGoalPct'], label: '3PT %', higherIsBetter: true },
    { names: ['freeThrowPct'], label: 'FT %', higherIsBetter: true },
    { names: ['totalRebounds'], label: 'Rebounds', higherIsBetter: true },
    { names: ['assists'], label: 'Assists', higherIsBetter: true },
    { names: ['steals'], label: 'Steals', higherIsBetter: true },
    { names: ['blocks'], label: 'Blocks', higherIsBetter: true },
    { names: ['turnovers', 'totalTurnovers'], label: 'Turnovers', higherIsBetter: false },
  ],
  nfl: [
    { names: ['totalYards'], label: 'Total Yards', higherIsBetter: true },
    { names: ['netPassingYards', 'passingYards'], label: 'Passing Yards', higherIsBetter: true },
    { names: ['rushingYards'], label: 'Rushing Yards', higherIsBetter: true },
    { names: ['firstDowns'], label: '1st Downs', higherIsBetter: true },
    { names: ['thirdDownEff'], label: '3rd Down Eff', higherIsBetter: true },
    { names: ['possessionTime'], label: 'Possession', higherIsBetter: true },
    { names: ['turnovers'], label: 'Turnovers', higherIsBetter: false },
  ],
  nhl: [
    { names: ['shotsTotal', 'shotsOnGoal', 'shots'], label: 'Shots on Goal', higherIsBetter: true },
    { names: ['hits'], label: 'Hits', higherIsBetter: true },
    { names: ['faceoffPercent', 'faceOffWinPercentage'], label: 'Faceoff %', higherIsBetter: true },
    { names: ['powerPlayGoals'], label: 'Power Play Goals', higherIsBetter: true },
    { names: ['blockedShots'], label: 'Blocked Shots', higherIsBetter: true },
    { names: ['takeaways'], label: 'Takeaways', higherIsBetter: true },
    { names: ['penaltyMinutes'], label: 'Penalty Min', higherIsBetter: false },
  ],
};

function parseNumericStat(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Time format like "32:15" -> total seconds
  const timeMatch = trimmed.match(/^(\d+):(\d{2})$/);
  if (timeMatch) {
    return Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
  }

  // Ratio format like "6-12" or "6/12" -> percentage
  const ratioMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*[-/]\s*(\d+(?:\.\d+)?)$/);
  if (ratioMatch) {
    const made = Number(ratioMatch[1]);
    const att = Number(ratioMatch[2]);
    if (att > 0) return (made / att) * 100;
    return 0;
  }

  // Plain number or percentage like "48.2%" or "112"
  const numMatch = trimmed.match(/-?\d+(?:\.\d+)?/);
  if (!numMatch) return null;
  const parsed = Number(numMatch[0]);
  return Number.isNaN(parsed) ? null : parsed;
}

function buildPeriodLabels(league: string, count: number): string[] {
  const key = league.toLowerCase();
  const regCount = key === 'nhl' ? 3 : 4;
  const prefix = key === 'nhl' ? 'P' : 'Q';
  const labels: string[] = [];

  for (let i = 0; i < count; i++) {
    if (i < regCount) {
      labels.push(`${prefix}${i + 1}`);
    } else {
      const otIndex = i - regCount + 1;
      labels.push(otIndex === 1 ? 'OT' : `${otIndex}OT`);
    }
  }
  return labels;
}

function buildFallbackAnalytics(event: SportsEventRow): MatchAnalytics {
  const homeScore = event.home_score ?? null;
  const awayScore = event.away_score ?? null;
  let homeWinner = event.home_winner ?? null;
  let awayWinner = event.away_winner ?? null;

  if (
    event.status === 'post' &&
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

  let winProbability: MatchWinProbability | null = null;
  if (event.status === 'post' && (homeWinner !== null || awayWinner !== null)) {
    winProbability = {
      homePct: homeWinner ? 100 : awayWinner ? 0 : 50,
      awayPct: awayWinner ? 100 : homeWinner ? 0 : 50,
      source: 'final',
    };
  }

  return {
    slug: event.slug,
    league: event.league,
    status: event.status,
    statusDetail: event.status_detail ?? null,
    startsAt: event.starts_at,
    venue: event.venue ?? null,
    attendance: null,
    broadcast: null,
    periods: [],
    teams: {
      home: {
        name: event.home,
        abbr: event.home_abbr || event.home.slice(0, 3).toUpperCase(),
        logo: event.home_logo ?? null,
        score: homeScore,
        record: event.home_record ?? null,
        winner: homeWinner,
        lineScores: [],
      },
      away: {
        name: event.away,
        abbr: event.away_abbr || event.away.slice(0, 3).toUpperCase(),
        logo: event.away_logo ?? null,
        score: awayScore,
        record: event.away_record ?? null,
        winner: awayWinner,
        lineScores: [],
      },
    },
    winProbability,
    teamStats: [],
    leaders: [],
    fetchedAt: new Date().toISOString(),
  };
}

function extractTeamStats(
  league: string,
  boxTeams: EspnSummaryBoxTeam[] | undefined,
  homeTeamId?: string,
  awayTeamId?: string
): MatchStatComparison[] {
  if (!Array.isArray(boxTeams) || boxTeams.length < 2) return [];

  const homeBox =
    boxTeams.find((t) => t.homeAway === 'home') ??
    (homeTeamId ? boxTeams.find((t) => t.team?.id === homeTeamId) : undefined) ??
    boxTeams[0];
  const awayBox =
    boxTeams.find((t) => t.homeAway === 'away') ??
    (awayTeamId ? boxTeams.find((t) => t.team?.id === awayTeamId) : undefined) ??
    boxTeams.find((t) => t !== homeBox) ??
    boxTeams[1];

  const homeMap = new Map<string, { label: string; value: string }>();
  for (const st of homeBox.statistics ?? []) {
    if (!st.name || st.displayValue === undefined) continue;
    homeMap.set(st.name, {
      label: st.label || st.name,
      value: String(st.displayValue),
    });
  }

  const awayMap = new Map<string, { label: string; value: string }>();
  for (const st of awayBox.statistics ?? []) {
    if (!st.name || st.displayValue === undefined) continue;
    awayMap.set(st.name, {
      label: st.label || st.name,
      value: String(st.displayValue),
    });
  }

  const config = LEAGUE_STAT_CONFIG[league.toLowerCase()] ?? [];
  const results: MatchStatComparison[] = [];

  for (const item of config) {
    let matchedName: string | null = null;
    for (const candidate of item.names) {
      if (homeMap.has(candidate) && awayMap.has(candidate)) {
        matchedName = candidate;
        break;
      }
    }
    if (!matchedName) continue;
    const h = homeMap.get(matchedName)!;
    const a = awayMap.get(matchedName)!;
    results.push({
      key: matchedName,
      label: item.label,
      homeValue: h.value,
      awayValue: a.value,
      homeNumeric: parseNumericStat(h.value),
      awayNumeric: parseNumericStat(a.value),
      higherIsBetter: item.higherIsBetter,
    });
  }

  // Fallback: if league config didn't match enough stats, include top raw stats
  if (results.length < 3) {
    const used = new Set(results.map((r) => r.key));
    for (const [name, h] of homeMap.entries()) {
      if (used.has(name) || results.length >= 8) continue;
      const a = awayMap.get(name);
      if (!a) continue;
      results.push({
        key: name,
        label: h.label,
        homeValue: h.value,
        awayValue: a.value,
        homeNumeric: parseNumericStat(h.value),
        awayNumeric: parseNumericStat(a.value),
        higherIsBetter: !/turnover|penalty|foul/i.test(name),
      });
    }
  }

  return results;
}

function extractLeaders(
  leaderBlocks: EspnSummaryLeaderBlock[] | undefined,
  homeTeamId?: string,
  awayTeamId?: string,
  homeAbbr?: string,
  awayAbbr?: string
): MatchLeaderCategory[] {
  if (!Array.isArray(leaderBlocks) || leaderBlocks.length === 0) return [];

  const isHomeBlock = (b: EspnSummaryLeaderBlock) =>
    (homeTeamId && b.team?.id === homeTeamId) ||
    (homeAbbr &&
      b.team?.abbreviation?.toUpperCase() === homeAbbr.toUpperCase());

  const isAwayBlock = (b: EspnSummaryLeaderBlock) =>
    (awayTeamId && b.team?.id === awayTeamId) ||
    (awayAbbr &&
      b.team?.abbreviation?.toUpperCase() === awayAbbr.toUpperCase());

  const homeBlock = leaderBlocks.find(isHomeBlock) ?? leaderBlocks[0];
  const awayBlock =
    leaderBlocks.find(isAwayBlock) ??
    leaderBlocks.find((b) => b !== homeBlock);

  const byCategory = new Map<string, MatchLeaderCategory>();

  const toEntry = (
    raw?: NonNullable<
      NonNullable<EspnSummaryLeaderBlock['leaders']>[number]['leaders']
    >[number]
  ): MatchLeaderEntry | null => {
    const athlete = raw?.athlete;
    if (!athlete?.displayName || !raw?.displayValue) return null;
    return {
      name: athlete.displayName,
      shortName: athlete.shortName || athlete.displayName,
      position: athlete.position?.abbreviation ?? null,
      headshot: athlete.headshot?.href ?? null,
      displayValue: raw.displayValue,
    };
  };

  for (const cat of homeBlock?.leaders ?? []) {
    const label = cat.shortDisplayName || cat.displayName || cat.name;
    if (!label) continue;
    const entry = toEntry(cat.leaders?.[0]);
    if (!entry) continue;
    byCategory.set(label, {
      category: label,
      homeLeader: entry,
      awayLeader: null,
    });
  }

  for (const cat of awayBlock?.leaders ?? []) {
    const label = cat.shortDisplayName || cat.displayName || cat.name;
    if (!label) continue;
    const entry = toEntry(cat.leaders?.[0]);
    if (!entry) continue;
    const existing = byCategory.get(label);
    if (existing) {
      existing.awayLeader = entry;
    } else {
      byCategory.set(label, {
        category: label,
        homeLeader: null,
        awayLeader: entry,
      });
    }
  }

  return [...byCategory.values()].slice(0, 4);
}

export async function fetchEventAnalytics(
  event: SportsEventRow
): Promise<MatchAnalytics> {
  const fallback = buildFallbackAnalytics(event);
  if (!event.espn_id) return fallback;

  const espnPath = ESPN_LEAGUE_PATHS[event.league.toLowerCase()];
  if (!espnPath) return fallback;

  const cacheKey = `${event.league}:${event.espn_id}`;
  const now = Date.now();
  const cached = analyticsCache.get(cacheKey);
  if (cached && now < cached.expiresAt) {
    return cached.data;
  }

  const res = await fetch(
    `https://site.api.espn.com/apis/site/v2/sports/${espnPath}/summary?event=${encodeURIComponent(event.espn_id)}`,
    { signal: AbortSignal.timeout(12_000) }
  ).catch(() => null);

  if (!res?.ok) return fallback;

  try {
    const data = (await res.json()) as EspnSummaryResponse;
    const comp = data.header?.competitions?.[0];
    const competitors = comp?.competitors ?? [];
    const homeComp =
      competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
    const awayComp =
      competitors.find((c) => c.homeAway === 'away') ?? competitors[1];

    const status = comp?.status?.type?.state ?? event.status;
    const statusDetail =
      comp?.status?.type?.shortDetail ||
      comp?.status?.type?.detail ||
      event.status_detail ||
      null;

    const getRecord = (
      c?: EspnSummaryCompetitor,
      existing?: string | null
    ): string | null => {
      const rec =
        c?.record?.find((r) => r.type === 'total') ?? c?.record?.[0];
      return rec?.summary || rec?.displayValue || existing || null;
    };

    const homeLines = (homeComp?.linescores ?? []).map(
      (l) => l.displayValue ?? (l.value !== undefined ? String(l.value) : '-')
    );
    const awayLines = (awayComp?.linescores ?? []).map(
      (l) => l.displayValue ?? (l.value !== undefined ? String(l.value) : '-')
    );
    const periodCount = Math.max(homeLines.length, awayLines.length);

    const homeScore = homeComp?.score ?? event.home_score ?? null;
    const awayScore = awayComp?.score ?? event.away_score ?? null;

    let homeWinner: boolean | null =
      typeof homeComp?.winner === 'boolean'
        ? homeComp.winner
        : fallback.teams.home.winner;
    let awayWinner: boolean | null =
      typeof awayComp?.winner === 'boolean'
        ? awayComp.winner
        : fallback.teams.away.winner;

    if (
      status === 'post' &&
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

    // Win probability priority: final -> live winprobability -> pre-game predictor
    let winProbability: MatchWinProbability | null = null;
    if (status === 'post' && (homeWinner !== null || awayWinner !== null)) {
      winProbability = {
        homePct: homeWinner ? 100 : awayWinner ? 0 : 50,
        awayPct: awayWinner ? 100 : homeWinner ? 0 : 50,
        source: 'final',
      };
    } else if (
      Array.isArray(data.winprobability) &&
      data.winprobability.length > 0
    ) {
      const latest = data.winprobability[data.winprobability.length - 1];
      if (typeof latest?.homeWinPercentage === 'number') {
        const homePct = Math.round(latest.homeWinPercentage * 1000) / 10;
        const clampedHome = Math.max(0, Math.min(100, homePct));
        winProbability = {
          homePct: clampedHome,
          awayPct: Math.round((100 - clampedHome) * 10) / 10,
          source: 'live',
        };
      }
    } else if (data.predictor) {
      const rawHome = Number(data.predictor.homeTeam?.gameProjection);
      const rawAway = Number(data.predictor.awayTeam?.gameProjection);
      if (!Number.isNaN(rawHome) && rawHome >= 0 && rawHome <= 100) {
        const homePct = Math.round(rawHome * 10) / 10;
        const awayPct = !Number.isNaN(rawAway)
          ? Math.round(rawAway * 10) / 10
          : Math.round((100 - homePct) * 10) / 10;
        winProbability = {
          homePct,
          awayPct,
          source: 'predictor',
        };
      }
    }

    const homeAbbr =
      homeComp?.team?.abbreviation || fallback.teams.home.abbr;
    const awayAbbr =
      awayComp?.team?.abbreviation || fallback.teams.away.abbr;

    const analytics: MatchAnalytics = {
      slug: event.slug,
      league: event.league,
      status,
      statusDetail,
      startsAt: comp?.date || event.starts_at,
      venue: data.gameInfo?.venue?.fullName || event.venue || null,
      attendance:
        typeof data.gameInfo?.attendance === 'number'
          ? data.gameInfo.attendance
          : null,
      broadcast: comp?.broadcasts?.[0]?.media?.shortName ?? null,
      periods: periodCount > 0 ? buildPeriodLabels(event.league, periodCount) : [],
      teams: {
        home: {
          name: homeComp?.team?.displayName || event.home,
          abbr: homeAbbr,
          logo:
            homeComp?.team?.logos?.[0]?.href ||
            homeComp?.team?.logo ||
            event.home_logo ||
            null,
          score: homeScore,
          record: getRecord(homeComp, event.home_record),
          winner: homeWinner,
          lineScores: homeLines,
        },
        away: {
          name: awayComp?.team?.displayName || event.away,
          abbr: awayAbbr,
          logo:
            awayComp?.team?.logos?.[0]?.href ||
            awayComp?.team?.logo ||
            event.away_logo ||
            null,
          score: awayScore,
          record: getRecord(awayComp, event.away_record),
          winner: awayWinner,
          lineScores: awayLines,
        },
      },
      winProbability,
      teamStats: extractTeamStats(
        event.league,
        data.boxscore?.teams,
        homeComp?.team?.id || homeComp?.id,
        awayComp?.team?.id || awayComp?.id
      ),
      leaders: extractLeaders(
        data.leaders,
        homeComp?.team?.id || homeComp?.id,
        awayComp?.team?.id || awayComp?.id,
        homeAbbr,
        awayAbbr
      ),
      fetchedAt: new Date().toISOString(),
    };

    // Prune expired cache entries periodically
    if (analyticsCache.size > 150) {
      for (const [k, v] of analyticsCache.entries()) {
        if (now >= v.expiresAt) analyticsCache.delete(k);
      }
    }

    const ttlMs =
      status === 'in'
        ? 30 * 1000
        : status === 'post'
          ? 30 * 60 * 1000
          : 5 * 60 * 1000;
    analyticsCache.set(cacheKey, {
      expiresAt: now + ttlMs,
      data: analytics,
    });

    return analytics;
  } catch {
    return fallback;
  }
}

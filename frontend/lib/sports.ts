import {
  getFallbackMirrorsForEvent,
  getFallbackSportsEvent,
  getFallbackSportsEvents,
} from "./sportsFallback";

export interface SportsMirror {
  id?: string | number;
  name?: string;
  label?: string;
  url: string;
  is_hls?: boolean;
  quality?: string;
  language?: string;
}

export interface SportsHighlight {
  id: string;
  headline: string;
  duration: number | null;
  thumbnail: string | null;
  mp4Url: string;
}

export interface SportsYoutubeHighlight {
  videoId: string;
  title: string;
  channel: string;
  duration: string | null;
  thumbnail: string;
  published: string | null;
}

export interface SportsEvent {
  id: string | number;
  slug: string;
  league: string;
  home: string;
  away: string;
  home_abbr?: string | null;
  away_abbr?: string | null;
  home_logo?: string | null;
  away_logo?: string | null;
  home_score?: string | null;
  away_score?: string | null;
  home_record?: string | null;
  away_record?: string | null;
  home_winner?: boolean | null;
  away_winner?: boolean | null;
  status_detail?: string | null;
  status: string;
  starts_at: string;
  mirrors: number | SportsMirror[];
  streams?: SportsMirror[];
  highlights?: SportsHighlight[];
  youtube_highlights?: SportsYoutubeHighlight[];
  title?: string;
  venue?: string | null;
}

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
  source: "predictor" | "live" | "final";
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

export interface MatchOutcome {
  winner: "home" | "away" | "draw" | null;
  homeScore: number | null;
  awayScore: number | null;
}

export function getMatchOutcome(event: SportsEvent): MatchOutcome {
  const hNum =
    event.home_score !== null &&
    event.home_score !== undefined &&
    event.home_score !== ""
      ? Number(event.home_score)
      : null;
  const aNum =
    event.away_score !== null &&
    event.away_score !== undefined &&
    event.away_score !== ""
      ? Number(event.away_score)
      : null;
  const homeScore = hNum !== null && !Number.isNaN(hNum) ? hNum : null;
  const awayScore = aNum !== null && !Number.isNaN(aNum) ? aNum : null;

  if (event.status !== "post") {
    return { winner: null, homeScore, awayScore };
  }

  if (event.home_winner === true) return { winner: "home", homeScore, awayScore };
  if (event.away_winner === true) return { winner: "away", homeScore, awayScore };

  if (homeScore !== null && awayScore !== null) {
    if (homeScore > awayScore) return { winner: "home", homeScore, awayScore };
    if (awayScore > homeScore) return { winner: "away", homeScore, awayScore };
    return { winner: "draw", homeScore, awayScore };
  }

  return { winner: null, homeScore, awayScore };
}

export const SPORTS_LEAGUES = [
  { id: "nba", label: "NBA" },
  { id: "nfl", label: "NFL" },
  { id: "nhl", label: "NHL" },
  { id: "ufc", label: "UFC" },
  { id: "boxing", label: "Boxing" },
] as const;

export function getMirrorCount(event: SportsEvent): number {
  if (typeof event.mirrors === "number") return event.mirrors;
  if (Array.isArray(event.mirrors)) return event.mirrors.length;
  if (Array.isArray(event.streams)) return event.streams.length;
  return 0;
}

export function getEventMirrors(event: SportsEvent): SportsMirror[] {
  if (Array.isArray(event.mirrors)) return event.mirrors;
  if (Array.isArray(event.streams)) return event.streams;
  return [];
}

function getSportsApiBaseUrl(): string {
  return (
    process.env.API_URL ||
    process.env.BACKEND_URL ||
    "http://127.0.0.1:3001"
  ).replace(/\/$/, "");
}

const BACKEND_SPORTS_TIMEOUT_MS = 1_800;

export async function getSportsEvents(league?: string): Promise<SportsEvent[]> {
  const apiUrl = getSportsApiBaseUrl();
  const normalizedLeague = league?.trim().toLowerCase();
  const qs =
    normalizedLeague && normalizedLeague !== "all"
      ? `?league=${encodeURIComponent(normalizedLeague)}`
      : "";

  if (apiUrl) {
    try {
      const res = await fetch(`${apiUrl}/api/sports/events${qs}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(BACKEND_SPORTS_TIMEOUT_MS),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          return data;
        }
      }
    } catch {
      // Backend unreachable (e.g. torrent/backend server is down) — fall through to third-party embeds
    }
  }

  return getFallbackSportsEvents(league);
}

export async function getSportsEvent(slug: string): Promise<SportsEvent | null> {
  const apiUrl = getSportsApiBaseUrl();
  if (apiUrl) {
    try {
      const res = await fetch(
        `${apiUrl}/api/sports/events/${encodeURIComponent(slug)}`,
        {
          cache: "no-store",
          signal: AbortSignal.timeout(BACKEND_SPORTS_TIMEOUT_MS),
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === "object") {
          const event = data as SportsEvent;
          const existingMirrors = getEventMirrors(event);
          if (existingMirrors.length > 0 || event.status === "post") {
            return event;
          }
          const fallbackMirrors = await getFallbackMirrorsForEvent(event);
          if (fallbackMirrors.length > 0) {
            return { ...event, mirrors: fallbackMirrors };
          }
          return event;
        }
      }
    } catch {
      // Backend unreachable — fall through to third-party embeds
    }
  }

  return getFallbackSportsEvent(slug);
}

export async function getSportsEventAnalytics(
  slug: string
): Promise<MatchAnalytics | null> {
  const apiUrl = getSportsApiBaseUrl();
  if (!apiUrl) return null;

  try {
    const res = await fetch(
      `${apiUrl}/api/sports/events/${encodeURIComponent(slug)}/analytics`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(BACKEND_SPORTS_TIMEOUT_MS),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === "object" ? (data as MatchAnalytics) : null;
  } catch {
    return null;
  }
}

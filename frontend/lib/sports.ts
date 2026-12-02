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
  status: string;
  starts_at: string;
  mirrors: number | SportsMirror[];
  streams?: SportsMirror[];
  highlights?: SportsHighlight[];
  youtube_highlights?: SportsYoutubeHighlight[];
  title?: string;
  venue?: string;
}

export const SPORTS_LEAGUES = [
  { id: "nba", label: "NBA" },
  { id: "nfl", label: "NFL" },
  { id: "nhl", label: "NHL" },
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

export async function getSportsEvents(league?: string): Promise<SportsEvent[]> {
  const apiUrl = getSportsApiBaseUrl();
  if (!apiUrl) return [];

  const normalizedLeague = league?.trim().toLowerCase();
  const qs =
    normalizedLeague && normalizedLeague !== "all"
      ? `?league=${encodeURIComponent(normalizedLeague)}`
      : "";
  try {
    const res = await fetch(`${apiUrl}/api/sports/events${qs}`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function getSportsEvent(slug: string): Promise<SportsEvent | null> {
  const apiUrl = getSportsApiBaseUrl();
  if (!apiUrl) return null;

  try {
    const res = await fetch(
      `${apiUrl}/api/sports/events/${encodeURIComponent(slug)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === "object" ? (data as SportsEvent) : null;
  } catch {
    return null;
  }
}

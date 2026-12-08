import {
  getFallbackSportplusMatchDetail,
  getFallbackSportplusMatches,
  getFallbackSportplusSidebar,
} from "./sportplusFallback";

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
  status: string;
  is_live: boolean;
  time_sec: number | null;
  score: SportplusPeriodScore[];
  home_score: number | null;
  away_score: number | null;
  odds: SportplusOddsBlock | null;
  has_chan: boolean;
  sport_name?: string | null;
  tournament_name?: string | null;
  embed_streams?: SportplusEmbedStream[];
}

export interface SportplusBookmakerLink {
  id: number | string;
  name: string;
  url: string;
  logo?: string | null;
}

export interface SportplusRegion {
  code: string;
  name: string;
}

export interface SportplusHlsStream {
  id: string;
  label: string;
}

export interface SportplusEmbedStream {
  label: string;
  url: string;
  quality?: "HD" | "SD";
  language?: string;
}

export interface SportplusMatchDetail extends SportplusFixture {
  end: string | null;
  uri: string | null;
  sport_name: string | null;
  tournament_name: string | null;
  main_odds: SportplusOddEntry[];
  bookmaker_links: SportplusBookmakerLink[];
  hls_streams: SportplusHlsStream[];
  embed_streams?: SportplusEmbedStream[];
  regions: SportplusRegion[];
  detected_cc: string | null;
  viewer_cc: string | null;
  in_region: boolean;
  player_available: boolean;
  shard: string;
}

export interface SportplusMatchesResponse {
  items: SportplusFixture[];
  shard: string;
  source: string;
}

function getServerApiBase(): string {
  return (
    process.env.API_URL ||
    process.env.BACKEND_URL ||
    "http://127.0.0.1:3001"
  ).replace(/\/$/, "");
}

const BACKEND_SPORTPLUS_TIMEOUT_MS = 1_800;

export async function getSportplusSidebar(
  lang = "en"
): Promise<SportplusSidebarSport[]> {
  try {
    const res = await fetch(
      `${getServerApiBase()}/api/sports/sportplus/sidebar?lang=${encodeURIComponent(lang)}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(BACKEND_SPORTPLUS_TIMEOUT_MS),
      }
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data as SportplusSidebarSport[];
      }
    }
  } catch {
    // Backend unreachable — fall back to third-party Global Sports embeds
  }
  return getFallbackSportplusSidebar();
}

export async function getSportplusMatchesServer(opts?: {
  sportId?: number;
  tournamentId?: number;
  lang?: string;
}): Promise<SportplusMatchesResponse> {
  const params = new URLSearchParams({ lang: opts?.lang ?? "en" });
  if (opts?.sportId && opts?.tournamentId) {
    params.set("sport_id", String(opts.sportId));
    params.set("tournament_id", String(opts.tournamentId));
  }
  try {
    const res = await fetch(
      `${getServerApiBase()}/api/sports/sportplus/matches?${params.toString()}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(BACKEND_SPORTPLUS_TIMEOUT_MS),
      }
    );
    if (res.ok) {
      const data = (await res.json()) as SportplusMatchesResponse;
      if (Array.isArray(data?.items) && data.items.length > 0) {
        return data;
      }
    }
  } catch {
    // Backend unreachable — fall back to third-party Global Sports embeds
  }
  return getFallbackSportplusMatches({
    sportId: opts?.sportId,
    tournamentId: opts?.tournamentId,
  });
}

export async function getSportplusMatchDetailServer(opts: {
  id: number;
  sportId?: number;
  tournamentId?: number;
  lang?: string;
  pbp?: string | null;
}): Promise<SportplusMatchDetail | null> {
  const params = new URLSearchParams({ lang: opts.lang ?? "en" });
  if (opts.sportId) params.set("sport_id", String(opts.sportId));
  if (opts.tournamentId) params.set("tournament_id", String(opts.tournamentId));
  if (opts.pbp) params.set("pbp", opts.pbp);

  try {
    const res = await fetch(
      `${getServerApiBase()}/api/sports/sportplus/matches/${opts.id}?${params.toString()}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(BACKEND_SPORTPLUS_TIMEOUT_MS),
      }
    );
    if (res.ok) {
      const data = (await res.json()) as SportplusMatchDetail;
      if (data && typeof data === "object") {
        return data;
      }
    }
  } catch {
    // Backend unreachable — fall back to third-party embed detail
  }
  return getFallbackSportplusMatchDetail(opts.id);
}

export async function fetchSportplusSidebarClient(
  lang = "en"
): Promise<SportplusSidebarSport[]> {
  try {
    const res = await fetch(
      `/api/sports/sportplus/sidebar?lang=${encodeURIComponent(lang)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as SportplusSidebarSport[]) : [];
  } catch {
    return [];
  }
}

export async function fetchSportplusMatchesClient(opts?: {
  sportId?: number;
  tournamentId?: number;
  lang?: string;
}): Promise<SportplusMatchesResponse> {
  const params = new URLSearchParams({ lang: opts?.lang ?? "en" });
  if (opts?.sportId && opts?.tournamentId) {
    params.set("sport_id", String(opts.sportId));
    params.set("tournament_id", String(opts.tournamentId));
  }
  try {
    const res = await fetch(`/api/sports/sportplus/matches?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return { items: [], shard: "", source: "empty" };
    return (await res.json()) as SportplusMatchesResponse;
  } catch {
    return { items: [], shard: "", source: "empty" };
  }
}

export async function fetchSportplusMatchDetailClient(opts: {
  id: number;
  sportId: number;
  tournamentId: number;
  lang?: string;
  pbp?: string | null;
}): Promise<SportplusMatchDetail | null> {
  const params = new URLSearchParams({
    sport_id: String(opts.sportId),
    tournament_id: String(opts.tournamentId),
    lang: opts.lang ?? "en",
  });
  if (opts.pbp) params.set("pbp", opts.pbp);
  try {
    const res = await fetch(
      `/api/sports/sportplus/matches/${opts.id}?${params.toString()}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    return (await res.json()) as SportplusMatchDetail;
  } catch {
    return null;
  }
}

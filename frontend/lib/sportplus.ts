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
  /** ESPN team id when resolved from the local teams snapshot. */
  espnId?: string | null;
  /** Crest URL: /api/img/{espnId} for ESPN teams, bare badge URL otherwise. */
  logoUrl?: string | null;
  /** Hex colour without #, e.g. "f42727". */
  color?: string | null;
  altColor?: string | null;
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
  /** Per-team tile colours from the stream payload (fallback when no crest/colour). */
  home_color?: string | null;
  away_color?: string | null;
  poster?: string | null;
  blurhash?: string | null;
  quality?: string | null;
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
  is_hls?: boolean;
  /** Server provider chain order is preserved in array order. */
  provider?: "ppv" | "damitv" | "iptv";
  /** "parent"/"failover" are playable candidates; "variant" = substream of a parent. */
  kind?: "parent" | "variant" | "failover";
  groupId?: string;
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

export interface SportplusHighlightItem {
  id: string;
  title: string;
  sport_name: string;
  tournament_name: string;
  home: SportplusTeam;
  away: SportplusTeam;
  home_score: string | null;
  away_score: string | null;
  home_winner: boolean | null;
  away_winner: boolean | null;
  status_detail: string | null;
  start: string;
  highlights_url: string;
  replay_url: string;
}

export interface SportplusMatchesResponse {
  items: SportplusFixture[];
  highlights?: SportplusHighlightItem[];
  shard: string;
  source: string;
}

export async function getSportplusSidebar(
  lang = "en"
): Promise<SportplusSidebarSport[]> {
  void lang;
  return getFallbackSportplusSidebar();
}

export async function getSportplusMatchesServer(opts?: {
  sportId?: number;
  tournamentId?: number;
  lang?: string;
}): Promise<SportplusMatchesResponse> {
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

import type { SportplusFixture } from "./sportplus";
import {
  getFallbackSportplusMatchDetail,
  getFallbackSportplusMatches,
} from "./sportplusFallback";

export interface SportsMirror {
  id?: string | number;
  name?: string;
  label?: string;
  url: string;
  is_hls?: boolean;
  quality?: string;
  language?: string;
  provider?: "ppv" | "damitv" | "iptv";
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
  status_detail?: string | null;
  status: string;
  starts_at: string;
  mirrors: number | SportsMirror[];
  title?: string;
}

function fixtureToSportsEvent(
  fixture: SportplusFixture,
  includeMirrors: boolean
): SportsEvent {
  const slug = String(fixture.id);
  const mirrors: SportsMirror[] = (fixture.embed_streams ?? []).map((s, idx) => ({
    id: idx + 1,
    name: s.label,
    label: s.label,
    url: s.url,
    is_hls: Boolean(s.is_hls),
    quality: s.quality,
    language: s.language || "EN",
    provider: s.provider,
  }));

  return {
    id: fixture.id,
    slug,
    league: (fixture.tournament_name || fixture.sport_name || "sports").toLowerCase(),
    home: fixture.home.name,
    away: fixture.away.name,
    home_abbr: fixture.home.code ?? null,
    away_abbr: fixture.away.code ?? null,
    home_logo: fixture.home.logoUrl ?? null,
    away_logo: fixture.away.logoUrl ?? null,
    home_score: fixture.home_score !== null ? String(fixture.home_score) : null,
    away_score: fixture.away_score !== null ? String(fixture.away_score) : null,
    status_detail: fixture.is_live ? "LIVE" : null,
    status: fixture.is_live ? "in" : "pre",
    starts_at: fixture.start,
    mirrors: includeMirrors ? mirrors : mirrors.length,
    title: fixture.name,
  };
}

export async function getSportsEvents(league?: string): Promise<SportsEvent[]> {
  const res = await getFallbackSportplusMatches();
  const normalized = league?.trim().toLowerCase();
  const items =
    !normalized || normalized === "all"
      ? res.items
      : res.items.filter(
          (f) =>
            (f.sport_name || "").toLowerCase() === normalized ||
            (f.tournament_name || "").toLowerCase() === normalized
        );
  return items.map((f) => fixtureToSportsEvent(f, false));
}

export async function getSportsEvent(slug: string): Promise<SportsEvent | null> {
  const id = Number(slug);
  if (!Number.isFinite(id)) return null;
  const detail = await getFallbackSportplusMatchDetail(id);
  if (!detail) return null;
  return fixtureToSportsEvent(detail, true);
}

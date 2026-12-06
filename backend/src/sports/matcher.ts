import { resolveEmbeds } from './ppv.js';
import {
  sportsStore,
  type SportsEventRow,
  type SportsSourceCandidateRow,
} from './store.js';

const normalize = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const KNOWN_LEAGUES = new Set([
  'nba',
  'nfl',
  'nhl',
  'mlb',
  'ufc',
  'boxing',
  'mls',
  'wnba',
  'ncaab',
  'ncaaf',
]);

function hasConflictingLeague(normTitle: string, eventLeague?: string): boolean {
  if (!eventLeague) return false;
  const target = eventLeague.toLowerCase();
  const words = normTitle.split(' ');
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

  const parts = norm.split(' ').filter(Boolean);
  if (parts.length > 0) {
    const last = parts[parts.length - 1];
    if (last.length >= 3) tokens.add(last);
    if (parts.length >= 2) {
      tokens.add(parts.slice(-2).join(' '));
      const city = parts.slice(0, -1).join(' ');
      if (city.length >= 4) tokens.add(city);
      if (parts[0].length >= 5) tokens.add(parts[0]);
    }
  }
  if (abbr && abbr.length >= 2) {
    tokens.add(normalize(abbr));
  }
  return [...tokens];
}

function matchesTeam(title: string, tokens: string[]): boolean {
  const padded = ` ${title} `;
  return tokens.some((tok) => {
    if (!tok) return false;
    if (tok.length <= 5) {
      return padded.includes(` ${tok} `);
    }
    return title.includes(tok);
  });
}

function matchesEvent(
  candidateTitle: string,
  event: Pick<SportsEventRow, 'home' | 'away' | 'home_abbr' | 'away_abbr'> & { league?: string }
): boolean {
  const normTitle = normalize(candidateTitle);
  if (hasConflictingLeague(normTitle, event.league)) return false;
  const homeTokens = teamTokens(event.home, event.home_abbr);
  const awayTokens = teamTokens(event.away, event.away_abbr);
  return matchesTeam(normTitle, homeTokens) && matchesTeam(normTitle, awayTokens);
}

export async function matchOne(
  ev: Pick<SportsEventRow, 'slug' | 'home' | 'away' | 'home_abbr' | 'away_abbr'> & {
    league?: string;
  },
  provider?: string,
  preloadedCandidates?: SportsSourceCandidateRow[]
): Promise<number> {
  const candidates = preloadedCandidates ?? sportsStore.getCandidates();
  const hits = candidates.filter(
    (c) =>
      (!provider || c.provider === provider) &&
      matchesEvent(c.title, ev)
  );

  let resolved = 0;
  for (const h of hits) {
    // Skip redundant PPV API calls when we already have a healthy source for this candidate
    if (
      h.provider === 'ppv' &&
      sportsStore.hasActiveSourceForCandidate(ev.slug, h.provider, h.source_id)
    ) {
      continue;
    }

    const embeds =
      h.provider === 'ppv' ? await resolveEmbeds(h.source_id) : [];
    if (embeds.length === 0 && h.embed_url) {
      embeds.push({ url: h.embed_url, label: h.label });
    }
    for (const embed of embeds) {
      sportsStore.upsertSource({
        event_slug: ev.slug,
        provider: h.provider,
        source_id: h.source_id,
        label: embed.label
          ? `${h.provider.toUpperCase()} (${embed.label})`
          : `${h.provider.toUpperCase()} — ${h.title}`,
        embed_url: embed.url,
        health: 80,
        manual: false,
      });
      resolved += 1;
    }
  }

  return resolved;
}

function getMatchableEvents(): SportsEventRow[] {
  const windowEnd = Date.now() + 12 * 60 * 60 * 1000; // now() + 12 hours
  const windowStart = Date.now() - 6 * 60 * 60 * 1000;
  return sportsStore.getEvents().filter((e) => {
    if (e.status === 'in') return true;
    if (e.status === 'post') return false;
    const ts = Date.parse(e.starts_at);
    return Number.isNaN(ts) || (ts >= windowStart && ts <= windowEnd);
  });
}

export async function matchProvider(provider: string): Promise<number> {
  const events = getMatchableEvents();
  const candidates = sportsStore.getCandidates();
  let totalMatched = 0;
  for (const ev of events) {
    totalMatched += await matchOne(ev, provider, candidates);
  }
  return totalMatched;
}

export async function matchAll(): Promise<number> {
  const events = getMatchableEvents();
  const candidates = sportsStore.getCandidates();
  let totalMatched = 0;
  for (const ev of events) {
    totalMatched += await matchOne(ev, undefined, candidates);
  }

  console.log(
    `[sports:match] matched ${totalMatched} sources across ${events.length} active/upcoming events (total sources: ${sportsStore.getCounts().sources})`
  );
  return totalMatched;
}

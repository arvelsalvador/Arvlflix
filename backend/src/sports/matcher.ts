import { resolveEmbeds } from './ppv.js';
import { sportsStore, type SportsEventRow } from './store.js';

const normalize = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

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
    if (tok.length <= 3) {
      return padded.includes(` ${tok} `);
    }
    return title.includes(tok);
  });
}

function matchesEvent(candidateTitle: string, event: SportsEventRow): boolean {
  const normTitle = normalize(candidateTitle);
  const homeTokens = teamTokens(event.home, event.home_abbr);
  const awayTokens = teamTokens(event.away, event.away_abbr);
  return matchesTeam(normTitle, homeTokens) && matchesTeam(normTitle, awayTokens);
}

export async function matchOne(
  ev: Pick<SportsEventRow, 'slug' | 'home' | 'away' | 'home_abbr' | 'away_abbr'>,
  provider?: string
): Promise<number> {
  const candidates = sportsStore.getCandidates();
  const hits = candidates.filter(
    (c) =>
      (!provider || c.provider === provider) &&
      matchesEvent(c.title, ev as SportsEventRow)
  );

  let resolved = 0;
  for (const h of hits) {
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
  let totalMatched = 0;
  for (const ev of events) {
    totalMatched += await matchOne(ev, provider);
  }
  return totalMatched;
}

export async function matchAll(): Promise<number> {
  const events = getMatchableEvents();
  let totalMatched = 0;
  for (const ev of events) {
    totalMatched += await matchOne(ev);
  }

  console.log(
    `[sports:match] matched ${totalMatched} sources across ${events.length} active/upcoming events (total sources: ${sportsStore.getCounts().sources})`
  );
  return totalMatched;
}

import { sportsStore } from './store.js';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

interface PpvStreamItem {
  id?: string | number;
  title?: string;
  name?: string;
  iframe?: string;
  embed?: string;
  url?: string;
  starts_at?: number | string;
  ends_at?: number | string;
  poster?: string;
  tag?: string;
}

interface PpvCategoryBlock {
  category?: string;
  streams?: PpvStreamItem[];
}

export const DEFAULT_PPV_DOMAINS = [
  'ppv.st',
  'ppv.tj',
  'ppvs.pk',
  'ppv.rw',
  'ppv.ms',
  'ppv.bi',
  'ppv.ug',
] as const;

const HOSTS_CACHE_TTL_MS = 10 * 60 * 1000;
let hostsCache: { expiresAt: number; list: string[] } | null = null;

export function toApiOrigin(domain: string): string | null {
  const cleaned = domain.trim().replace(/\/+$/, '');
  if (!cleaned) return null;
  try {
    const url = new URL(cleaned.startsWith('http') ? cleaned : `https://${cleaned}`);
    const host = url.hostname.toLowerCase();
    const apiHost = host.startsWith('api.') ? host : `api.${host}`;
    return `https://${apiHost}`;
  } catch {
    return null;
  }
}

function refererForApiOrigin(apiOrigin: string): string {
  try {
    const host = new URL(apiOrigin).hostname.replace(/^api\./i, '');
    return `https://${host}/`;
  } catch {
    return 'https://ppv.st/';
  }
}

async function hosts(): Promise<string[]> {
  if (hostsCache && Date.now() < hostsCache.expiresAt) {
    return hostsCache.list;
  }

  const defaults = DEFAULT_PPV_DOMAINS.map((d) => `https://api.${d}`);
  const merged = new Set<string>();

  for (const base of defaults) {
    const r = await fetch(`${base}/api/ping`, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(8_000),
    }).catch(() => null);
    if (!r?.ok) continue;
    try {
      const { domains = [] } = (await r.json()) as { domains?: string[] };
      for (const d of domains) {
        const origin = toApiOrigin(d);
        if (origin) merged.add(origin);
      }
      if (merged.size > 0) break;
    } catch {
      // try next mirror
    }
  }

  for (const base of defaults) {
    merged.add(base);
  }

  const list = [...merged];
  hostsCache = { expiresAt: Date.now() + HOSTS_CACHE_TTL_MS, list };
  return list;
}

function tryParseJson(text: string): unknown | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  // r.jina.ai sometimes prepends metadata lines before the JSON body
  const firstBrace = trimmed.indexOf('{');
  if (firstBrace >= 0) {
    try {
      return JSON.parse(trimmed.slice(firstBrace));
    } catch {
      return null;
    }
  }
  return null;
}

// Direct fetch across all PPV API mirrors first; if all fail, relay once via r.jina.ai.
async function getJson(apiPath: string): Promise<Record<string, unknown> | null> {
  const mirrorHosts = await hosts();
  for (const base of mirrorHosts) {
    const r = await fetch(`${base}${apiPath}`, {
      headers: {
        'User-Agent': UA,
        Referer: refererForApiOrigin(base),
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (!r?.ok) continue;
    const text = await r.text();
    const trimmed = text.trimStart();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) continue;
    try {
      return JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      // try next host
    }
  }

  const fallbackBase = mirrorHosts[0] ?? 'https://api.ppv.st';
  const relay = await fetch(`https://r.jina.ai/${fallbackBase}${apiPath}`, {
    headers: { 'X-Return-Format': 'text', 'X-No-Cache': 'true' },
    signal: AbortSignal.timeout(25_000),
  }).catch(() => null);
  if (!relay?.ok) return null;
  const parsed = tryParseJson(await relay.text());
  return parsed && typeof parsed === 'object'
    ? (parsed as Record<string, unknown>)
    : null;
}

const COMBAT_CATEGORY_RE = /\b(combat|boxing|mma|ufc|fight|wrestling|wwe|bkfc|kickboxing)\b/i;
const UFC_MMA_TITLE_RE = /\b(ufc|mma|bellator|pfl|one championship|cage warriors)\b/i;
const BOXING_TITLE_RE =
  /\b(boxing|boxer|wbc|wba|ibf|wbo|ring magazine|dazn boxing|top rank|matchroom|pbc|bkfc|heavyweight|welterweight|middleweight|lightweight|featherweight)\b/i;

function parsePpvTimestamp(raw?: number | string): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw < 1e12 ? raw * 1000 : raw;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const asNum = Number(raw.trim());
    if (Number.isFinite(asNum)) {
      return asNum < 1e12 ? asNum * 1000 : asNum;
    }
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function parseCombatMatchup(title: string, category?: string): {
  home: string;
  away: string;
  homeAbbr: string;
  awayAbbr: string;
  eventNote: string | null;
} {
  let eventNote: string | null = null;
  let core = title.trim();

  const colonIdx = core.indexOf(':');
  if (colonIdx > 0 && colonIdx < core.length - 3) {
    const prefix = core.slice(0, colonIdx).trim();
    const rest = core.slice(colonIdx + 1).trim();
    if (/\b(vs\.?|v\.?|at)\b/i.test(rest)) {
      eventNote = prefix;
      core = rest;
    }
  }

  const vsMatch = core.match(/^(.+?)\s+(?:vs\.?|v\.?)\s+(.+)$/i);
  if (vsMatch) {
    const home = vsMatch[1].trim();
    const away = vsMatch[2].trim();
    const toAbbr = (name: string) =>
      name.split(/\s+/).filter(Boolean).pop()?.slice(0, 12) || name.slice(0, 12);
    return {
      home,
      away,
      homeAbbr: toAbbr(home),
      awayAbbr: toAbbr(away),
      eventNote,
    };
  }

  return {
    home: core,
    away: category?.trim() || 'Fight Night',
    homeAbbr: core.slice(0, 12),
    awayAbbr: 'PPV',
    eventNote,
  };
}

export async function pullCatalogue(): Promise<number> {
  const data = await getJson('/api/streams');
  // Top-level `streams` array of category blocks (fallback to `categories` if ever renamed)
  const cats = (
    Array.isArray(data?.streams)
      ? data.streams
      : Array.isArray(data?.categories)
        ? data.categories
        : []
  ) as PpvCategoryBlock[];

  let n = 0;
  let combatEvents = 0;
  const nowMs = Date.now();

  for (const cat of cats) {
    const catName = cat.category ?? '';
    const isCombatCategory = COMBAT_CATEGORY_RE.test(catName);

    for (const s of cat.streams ?? []) {
      const title = s.title || s.name;
      if (!s.id || !title) continue;
      const sourceId = String(s.id);
      const inlineEmbed = s.iframe ?? s.embed ?? '';

      sportsStore.upsertCandidate('ppv', sourceId, title, inlineEmbed);
      n += 1;

      const isUfc = UFC_MMA_TITLE_RE.test(title) || /\b(ufc|mma)\b/i.test(catName);
      const isBoxing = !isUfc && (isCombatCategory || BOXING_TITLE_RE.test(title));
      if (!isUfc && !isBoxing) continue;

      const league = isUfc ? 'ufc' : 'boxing';
      const slug = `${league}-ppv-${sourceId.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const startMs = parsePpvTimestamp(s.starts_at);
      const endMs = parsePpvTimestamp(s.ends_at);
      const status =
        endMs !== null && endMs < nowMs
          ? 'post'
          : startMs !== null && startMs > nowMs + 15 * 60 * 1000
            ? 'pre'
            : 'in';

      const { home, away, homeAbbr, awayAbbr, eventNote } = parseCombatMatchup(
        title,
        catName || (league === 'ufc' ? 'UFC' : 'Boxing')
      );

      sportsStore.upsertEvent({
        slug,
        league,
        home,
        away,
        home_abbr: homeAbbr,
        away_abbr: awayAbbr,
        status_detail: eventNote || s.tag || (status === 'in' ? 'LIVE PPV' : 'PPV Card'),
        venue: catName || (league === 'ufc' ? 'UFC' : 'Boxing'),
        starts_at: new Date(startMs ?? nowMs).toISOString(),
        status,
        espn_id: null,
      });
      combatEvents += 1;

      if (!sportsStore.hasActiveSourceForCandidate(slug, 'ppv', sourceId)) {
        const embeds = await resolveEmbeds(sourceId);
        if (embeds.length === 0 && inlineEmbed) {
          embeds.push({ url: inlineEmbed, label: s.tag || 'PPV' });
        }
        for (const embed of embeds) {
          sportsStore.upsertSource({
            event_slug: slug,
            provider: 'ppv',
            source_id: sourceId,
            label: embed.label ? `PPV (${embed.label})` : `PPV — ${title}`,
            embed_url: embed.url,
            health: 85,
            manual: false,
          });
        }
      }
    }
  }

  console.log(
    `[sports:catalogue] ${n} candidates (${combatEvents} combat sports PPV events)`
  );
  return n;
}

export interface ResolvedEmbed {
  url: string;
  label?: string;
}

export async function resolveEmbeds(id: string): Promise<ResolvedEmbed[]> {
  const d = await getJson(`/api/streams/${encodeURIComponent(id)}`);
  if (!d) return [];

  const results: ResolvedEmbed[] = [];
  const seen = new Set<string>();
  const add = (url: unknown, label?: unknown) => {
    if (typeof url !== 'string' || !url.startsWith('http') || seen.has(url)) return;
    seen.add(url);
    results.push({
      url,
      label: typeof label === 'string' && label.trim() ? label.trim() : undefined,
    });
  };

  // Current PPV.st shape: { success: true, data: { source_tag, sources: [{ data }], substreams: [{ source_tag, sources: [{ data }] }] } }
  const data = d.data as Record<string, unknown> | undefined;
  if (data && typeof data === 'object') {
    const mainTag = typeof data.source_tag === 'string' ? data.source_tag : undefined;
    if (Array.isArray(data.sources)) {
      for (const s of data.sources as Array<Record<string, unknown>>) {
        add(s?.data ?? s?.url ?? s?.iframe, mainTag || s?.name);
      }
    }
    if (Array.isArray(data.substreams)) {
      for (const sub of data.substreams as Array<Record<string, unknown>>) {
        const subTag = typeof sub?.source_tag === 'string' ? sub.source_tag : undefined;
        if (Array.isArray(sub?.sources)) {
          for (const s of sub.sources as Array<Record<string, unknown>>) {
            add(s?.data ?? s?.url ?? s?.iframe, subTag || s?.name);
          }
        }
      }
    }
  }

  // Fallback for flatter shapes
  const nested = d.stream as Record<string, unknown> | undefined;
  add(d.iframe ?? nested?.iframe ?? d.embed ?? nested?.embed ?? d.url ?? nested?.url);

  return results;
}

export async function resolveEmbed(id: string): Promise<string | null> {
  const all = await resolveEmbeds(id);
  return all[0]?.url ?? null;
}

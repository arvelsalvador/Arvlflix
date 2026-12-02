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
}

interface PpvCategoryBlock {
  category?: string;
  streams?: PpvStreamItem[];
}

const HOSTS_CACHE_TTL_MS = 10 * 60 * 1000;
let hostsCache: { expiresAt: number; list: string[] } | null = null;

async function hosts(): Promise<string[]> {
  if (hostsCache && Date.now() < hostsCache.expiresAt) {
    return hostsCache.list;
  }
  const r = await fetch('https://api.ppv.st/api/ping', {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  let list = ['https://api.ppv.st'];
  if (r?.ok) {
    try {
      const { domains = [] } = (await r.json()) as { domains?: string[] };
      const parsed = domains.map((d) =>
        d.startsWith('http') ? d.replace(/\/$/, '') : `https://${d}`
      );
      if (parsed.length > 0) list = parsed;
    } catch {
      // keep default host
    }
  }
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

// Direct fetch first; if the body isn't JSON (blocked/challenge), relay once via r.jina.ai.
async function getJson(apiPath: string): Promise<Record<string, unknown> | null> {
  for (const base of await hosts()) {
    const r = await fetch(`${base}${apiPath}`, {
      headers: {
        'User-Agent': UA,
        Referer: 'https://ppv.st/',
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

  const relay = await fetch(`https://r.jina.ai/https://api.ppv.st${apiPath}`, {
    headers: { 'X-Return-Format': 'text', 'X-No-Cache': 'true' },
    signal: AbortSignal.timeout(25_000),
  }).catch(() => null);
  if (!relay?.ok) return null;
  const parsed = tryParseJson(await relay.text());
  return parsed && typeof parsed === 'object'
    ? (parsed as Record<string, unknown>)
    : null;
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
  for (const cat of cats) {
    for (const s of cat.streams ?? []) {
      const title = s.title || s.name;
      if (!s.id || !title) continue;
      sportsStore.upsertCandidate(
        'ppv',
        String(s.id),
        title,
        s.iframe ?? s.embed ?? ''
      );
      n += 1;
    }
  }

  console.log(`[sports:catalogue] ${n} candidates`);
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

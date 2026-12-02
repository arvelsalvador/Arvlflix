import { sportsStore } from './store.js';

const API_URL = 'https://ondemand.st/papi/api/streams';
const CACHE_TTL_MS = 60_000;

interface ApiSource {
  id?: string | number;
  name?: string;
  source?: string;
  embed?: string;
  sd?: number;
  hd?: number;
}

interface ApiStream {
  id?: string | number;
  name?: string;
  embed?: string;
  teams?: {
    home?: { name?: string };
    away?: { name?: string };
  };
  sources?: ApiSource[];
}

interface ApiCategory {
  streams?: ApiStream[];
}

let catalogueCache: { expiresAt: number; categories: ApiCategory[] } | null =
  null;
let catalogueRequest: Promise<ApiCategory[]> | null = null;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null;
}

async function fetchCatalogue(): Promise<ApiCategory[]> {
  if (catalogueCache && Date.now() < catalogueCache.expiresAt) {
    return catalogueCache.categories;
  }
  if (catalogueRequest) return catalogueRequest;

  catalogueRequest = (async () => {
    const response = await fetch(API_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`OnDemand API returned HTTP ${response.status}`);
    }

    const payload = asRecord(await response.json());
    if (payload?.success !== true || !Array.isArray(payload.streams)) {
      throw new Error('OnDemand API returned an invalid streams response');
    }

    const categories: ApiCategory[] = payload.streams.flatMap((item) => {
      const record = asRecord(item);
      return record ? [record as ApiCategory] : [];
    });
    catalogueCache = { expiresAt: Date.now() + CACHE_TTL_MS, categories };
    return categories;
  })();

  try {
    return await catalogueRequest;
  } finally {
    catalogueRequest = null;
  }
}

function validEmbed(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

export async function pullOnDemandCatalogue(): Promise<number> {
  const categories = await fetchCatalogue();
  let candidates = 0;

  for (const category of categories) {
    const categoryStreams = Array.isArray(category.streams)
      ? category.streams
      : [];
    for (const streamValue of categoryStreams) {
      const streamRecord = asRecord(streamValue);
      if (!streamRecord) continue;
      const stream = streamRecord as ApiStream;
      if (stream.id === undefined || stream.id === null) continue;

      const home =
        typeof stream.teams?.home?.name === 'string'
          ? stream.teams.home.name.trim()
          : '';
      const away =
        typeof stream.teams?.away?.name === 'string'
          ? stream.teams.away.name.trim()
          : '';
      const name = typeof stream.name === 'string' ? stream.name.trim() : '';
      const title = [name, home, away]
        .filter((part): part is string => Boolean(part))
        .join(' ');
      if (!title) continue;

      const streamId = String(stream.id);
      const seenUrls = new Set<string>();
      const addCandidate = (
        sourceId: string,
        embed: unknown,
        label: string
      ) => {
        const url = validEmbed(embed);
        if (!url || seenUrls.has(url)) return;
        seenUrls.add(url);
        sportsStore.upsertCandidate(
          'damitv',
          `${streamId}:${sourceId}`,
          title,
          url,
          label
        );
        candidates += 1;
      };

      const streamSources = Array.isArray(stream.sources)
        ? stream.sources
        : [];
      for (const [index, sourceValue] of streamSources.entries()) {
        const sourceRecord = asRecord(sourceValue);
        if (!sourceRecord) continue;
        const source = sourceRecord as ApiSource;
        const sourceName =
          typeof source.name === 'string'
            ? source.name.trim() || `Source ${index + 1}`
            : `Source ${index + 1}`;
        const quality = source.hd ? 'HD' : source.sd ? 'SD' : '';
        const sourceId = String(source.id ?? index);
        addCandidate(
          sourceId,
          source.embed,
          `DamiTV — ${sourceName}${quality ? ` (${quality})` : ''}`
        );
      }

      addCandidate('main', stream.embed, 'DamiTV — Main embed');
    }
  }

  console.log(`[sports:damitv] ${candidates} candidates`);
  return candidates;
}

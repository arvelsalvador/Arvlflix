import { resolveEmbed } from './ppv.js';
import { sportsStore } from './store.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0';

export async function probeAll(): Promise<{ probed: number; refreshed: number; pruned: number }> {
  const sources = sportsStore.getAllSources();
  let refreshed = 0;

  for (const s of sources) {
    const ok = await fetch(s.embed_url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(10_000),
    })
      .then((r) => r.ok)
      .catch(() => false);

    if (!ok) {
      const fresh = s.source_id ? await resolveEmbed(s.source_id) : null;
      if (fresh && fresh !== s.embed_url) {
        sportsStore.updateSourceEmbedUrl(s.id, fresh);
        refreshed += 1;
        continue;
      }
      sportsStore.updateSourceHealth(s.id, false);
    } else {
      sportsStore.updateSourceHealth(s.id, true);
    }
  }

  const pruned = sportsStore.pruneDeadSources();
  if (sources.length > 0 || pruned > 0) {
    console.log(
      `[sports:health] probed ${sources.length} sources, refreshed ${refreshed}, pruned ${pruned}`
    );
  }
  return { probed: sources.length, refreshed, pruned };
}

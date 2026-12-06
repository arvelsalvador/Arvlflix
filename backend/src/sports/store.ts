import fs from 'node:fs';
import path from 'node:path';

export interface SportsEventRow {
  id: number;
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
  home_record?: string | null;
  away_record?: string | null;
  home_winner?: boolean | null;
  away_winner?: boolean | null;
  status_detail?: string | null;
  venue?: string | null;
  starts_at: string;
  status: string; // 'pre' | 'in' | 'post'
  espn_id?: string | null;
}

export interface SportsSourceCandidateRow {
  id: number;
  provider: string;
  source_id: string;
  title: string;
  embed_url: string;
  label?: string;
  seen_at: string;
}

export interface SportsSourceRow {
  id: number;
  event_slug: string;
  provider: string;
  source_id: string | null;
  label: string;
  embed_url: string;
  health: number;
  fails: number;
  manual: boolean;
  last_ok_at: string | null;
  created_at: string;
}

interface PersistedData {
  nextEventId: number;
  nextCandidateId: number;
  nextSourceId: number;
  events: SportsEventRow[];
  candidates: SportsSourceCandidateRow[];
  sources: SportsSourceRow[];
}

const DATA_FILE = path.resolve(process.cwd(), 'data', 'sports-store.json');

class SportsStore {
  private nextEventId = 1;
  private nextCandidateId = 1;
  private nextSourceId = 1;
  private eventsBySlug = new Map<string, SportsEventRow>();
  private candidatesByKey = new Map<string, SportsSourceCandidateRow>();
  private sourcesById = new Map<number, SportsSourceRow>();
  private saveTimer: NodeJS.Timeout | null = null;
  private saveInFlight = false;
  private savePending = false;

  constructor() {
    this.load();
    this.pruneStaleData();
  }

  private load(): void {
    try {
      if (!fs.existsSync(DATA_FILE)) return;
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      this.nextEventId = parsed.nextEventId ?? 1;
      this.nextCandidateId = parsed.nextCandidateId ?? 1;
      this.nextSourceId = parsed.nextSourceId ?? 1;
      for (const e of parsed.events ?? []) {
        this.eventsBySlug.set(e.slug, e);
      }
      for (const c of parsed.candidates ?? []) {
        if (!c.source_id) continue;
        this.candidatesByKey.set(`${c.provider}::${c.source_id}`, c);
      }
      for (const s of parsed.sources ?? []) {
        if (!s.embed_url) continue; // skip stale blank rows
        this.sourcesById.set(s.id, {
          ...s,
          source_id: s.source_id ?? null,
        });
      }
    } catch (err) {
      console.warn('[sports:store] Failed to load persisted store, starting fresh:', err);
    }
  }

  private buildPayload(): PersistedData {
    return {
      nextEventId: this.nextEventId,
      nextCandidateId: this.nextCandidateId,
      nextSourceId: this.nextSourceId,
      events: [...this.eventsBySlug.values()],
      candidates: [...this.candidatesByKey.values()],
      sources: [...this.sourcesById.values()],
    };
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.saveAsync();
    }, 500);
  }

  private async saveAsync(): Promise<void> {
    if (this.saveInFlight) {
      this.savePending = true;
      return;
    }
    this.saveInFlight = true;
    try {
      await fs.promises.mkdir(path.dirname(DATA_FILE), { recursive: true });
      const data = JSON.stringify(this.buildPayload());
      await fs.promises.writeFile(DATA_FILE, data, 'utf8');
    } catch (err) {
      console.warn('[sports:store] Failed to persist store:', err);
    } finally {
      this.saveInFlight = false;
      if (this.savePending) {
        this.savePending = false;
        void this.saveAsync();
      }
    }
  }

  public saveNow(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.buildPayload()), 'utf8');
    } catch (err) {
      console.warn('[sports:store] Failed to persist store:', err);
    }
  }

  public upsertEvent(input: Omit<SportsEventRow, 'id'>): SportsEventRow {
    const existing = this.eventsBySlug.get(input.slug);
    if (existing) {
      existing.status = input.status;
      existing.starts_at = input.starts_at;
      if (input.home_logo) existing.home_logo = input.home_logo;
      if (input.away_logo) existing.away_logo = input.away_logo;
      if (input.home_abbr) existing.home_abbr = input.home_abbr;
      if (input.away_abbr) existing.away_abbr = input.away_abbr;
      if (input.home_score !== undefined) existing.home_score = input.home_score;
      if (input.away_score !== undefined) existing.away_score = input.away_score;
      if (input.home_record !== undefined) existing.home_record = input.home_record;
      if (input.away_record !== undefined) existing.away_record = input.away_record;
      if (input.home_winner !== undefined) existing.home_winner = input.home_winner;
      if (input.away_winner !== undefined) existing.away_winner = input.away_winner;
      if (input.status_detail !== undefined) existing.status_detail = input.status_detail;
      if (input.venue !== undefined) existing.venue = input.venue;
      if (input.espn_id) existing.espn_id = input.espn_id;
      this.scheduleSave();
      return existing;
    }
    const row: SportsEventRow = {
      id: this.nextEventId++,
      ...input,
    };
    this.eventsBySlug.set(row.slug, row);
    this.scheduleSave();
    return row;
  }

  public getEvents(league?: string): SportsEventRow[] {
    const allowedLeagues = new Set(['nba', 'nfl', 'nhl', 'ufc', 'boxing']);
    const normalized = league?.trim().toLowerCase();
    const filterLeague = normalized && normalized !== 'all' ? normalized : undefined;
    const cutoff = Date.now() - 36 * 60 * 60 * 1000;
    const all = [...this.eventsBySlug.values()].filter((e) => {
      const evLeague = e.league.toLowerCase();
      if (!allowedLeagues.has(evLeague)) return false;
      if (filterLeague && evLeague !== filterLeague) return false;
      if (e.status === 'post') {
        const ts = Date.parse(e.starts_at);
        if (!Number.isNaN(ts) && ts < cutoff) return false;
      }
      return true;
    });

    // Precompute active mirror counts once to avoid O(N^2 * M) scans inside .sort()
    const mirrorCountBySlug = new Map<string, number>();
    for (const s of this.sourcesById.values()) {
      if (s.health > 0 && s.embed_url) {
        mirrorCountBySlug.set(s.event_slug, (mirrorCountBySlug.get(s.event_slug) ?? 0) + 1);
      }
    }

    return all.sort((a, b) => {
      const aLive = a.status === 'in' ? 0 : a.status === 'pre' ? 1 : 2;
      const bLive = b.status === 'in' ? 0 : b.status === 'pre' ? 1 : 2;
      if (aLive !== bLive) return aLive - bLive;

      if (a.status === 'post' && b.status === 'post') {
        return Date.parse(b.starts_at) - Date.parse(a.starts_at);
      }

      if (a.status === 'in' && b.status === 'in') {
        const aMirrors = mirrorCountBySlug.get(a.slug) ?? 0;
        const bMirrors = mirrorCountBySlug.get(b.slug) ?? 0;
        if ((aMirrors > 0) !== (bMirrors > 0)) return bMirrors - aMirrors;
      }

      return Date.parse(a.starts_at) - Date.parse(b.starts_at);
    });
  }

  public getEventBySlug(slug: string): SportsEventRow | null {
    return this.eventsBySlug.get(slug) ?? null;
  }

  public upsertCandidate(
    provider: string,
    source_id: string,
    title: string,
    embed_url = '',
    label?: string
  ): SportsSourceCandidateRow {
    const key = `${provider}::${source_id}`;
    const existing = this.candidatesByKey.get(key);
    const now = new Date().toISOString();
    if (existing) {
      existing.title = title;
      if (embed_url) existing.embed_url = embed_url;
      if (label) existing.label = label;
      existing.seen_at = now;
      this.scheduleSave();
      return existing;
    }
    const row: SportsSourceCandidateRow = {
      id: this.nextCandidateId++,
      provider,
      source_id,
      title,
      embed_url,
      ...(label ? { label } : {}),
      seen_at: now,
    };
    this.candidatesByKey.set(key, row);
    this.scheduleSave();
    return row;
  }

  public getCandidates(): SportsSourceCandidateRow[] {
    const cutoff = Date.now() - 12 * 60 * 60 * 1000;
    return [...this.candidatesByKey.values()].filter((c) => {
      const ts = Date.parse(c.seen_at);
      return Number.isNaN(ts) || ts >= cutoff;
    });
  }

  public upsertSource(input: {
    event_slug: string;
    provider: string;
    source_id?: string | null;
    label?: string;
    embed_url: string;
    health?: number;
    manual?: boolean;
  }): SportsSourceRow {
    for (const s of this.sourcesById.values()) {
      const sameUrl =
        s.event_slug === input.event_slug && s.embed_url === input.embed_url;

      if (sameUrl) {
        if (input.source_id) s.source_id = input.source_id;
        if (input.manual) s.manual = true;
        if (input.label) s.label = input.label;
        this.scheduleSave();
        return s;
      }
    }
    const row: SportsSourceRow = {
      id: this.nextSourceId++,
      event_slug: input.event_slug,
      provider: input.provider,
      source_id: input.source_id ?? null,
      label: input.label || input.provider.toUpperCase(),
      embed_url: input.embed_url,
      health: input.health ?? (input.manual ? 100 : 80),
      fails: 0,
      manual: Boolean(input.manual),
      last_ok_at: null,
      created_at: new Date().toISOString(),
    };
    this.sourcesById.set(row.id, row);
    this.scheduleSave();
    return row;
  }

  public getAllSources(): SportsSourceRow[] {
    return [...this.sourcesById.values()];
  }

  public getSourceById(id: number): SportsSourceRow | null {
    return this.sourcesById.get(id) ?? null;
  }

  public getSourcesForEvent(slug: string, limit = 8): SportsSourceRow[] {
    return [...this.sourcesById.values()]
      .filter((s) => s.event_slug === slug && s.health > 0 && Boolean(s.embed_url))
      .sort((a, b) => {
        if (a.manual !== b.manual) return a.manual ? -1 : 1;
        return b.health - a.health;
      })
      .slice(0, limit);
  }

  public updateSourceEmbedUrl(id: number, embedUrl: string): void {
    const s = this.sourcesById.get(id);
    if (!s) return;
    s.embed_url = embedUrl;
    s.fails = 0;
    s.last_ok_at = new Date().toISOString();
    this.scheduleSave();
  }

  public updateSourceHealth(id: number, ok: boolean): void {
    const s = this.sourcesById.get(id);
    if (!s) return;
    if (ok) {
      s.health = Math.min(s.health + 10, 100);
      s.fails = 0;
      s.last_ok_at = new Date().toISOString();
    } else {
      s.health = Math.max(s.health - 25, 0);
      s.fails += 1;
    }
    this.scheduleSave();
  }

  public hasActiveSourceForCandidate(
    eventSlug: string,
    provider: string,
    sourceId: string
  ): boolean {
    for (const s of this.sourcesById.values()) {
      if (
        s.event_slug === eventSlug &&
        s.provider === provider &&
        s.source_id === sourceId &&
        s.health > 0 &&
        Boolean(s.embed_url)
      ) {
        return true;
      }
    }
    return false;
  }

  public pruneStaleData(): number {
    const now = Date.now();
    const eventCutoff = now - 72 * 60 * 60 * 1000;
    const candidateCutoff = now - 24 * 60 * 60 * 1000;
    let removed = 0;

    for (const [slug, ev] of this.eventsBySlug.entries()) {
      if (ev.status === 'post') {
        const ts = Date.parse(ev.starts_at);
        if (!Number.isNaN(ts) && ts < eventCutoff) {
          this.eventsBySlug.delete(slug);
          removed += 1;
        }
      }
    }

    for (const [key, c] of this.candidatesByKey.entries()) {
      const ts = Date.parse(c.seen_at);
      if (!Number.isNaN(ts) && ts < candidateCutoff) {
        this.candidatesByKey.delete(key);
        removed += 1;
      }
    }

    for (const [id, s] of this.sourcesById.entries()) {
      if (!s.manual && !this.eventsBySlug.has(s.event_slug)) {
        this.sourcesById.delete(id);
        removed += 1;
      }
    }

    if (removed > 0) this.scheduleSave();
    return removed;
  }

  public pruneDeadSources(): number {
    let removed = 0;
    for (const [id, s] of this.sourcesById.entries()) {
      if (s.health === 0 && s.fails > 5 && !s.manual) {
        this.sourcesById.delete(id);
        removed += 1;
      }
    }
    removed += this.pruneStaleData();
    if (removed > 0) this.scheduleSave();
    return removed;
  }

  public clearNonManualSources(): number {
    let removed = 0;
    for (const [id, s] of this.sourcesById.entries()) {
      if (!s.manual) {
        this.sourcesById.delete(id);
        removed += 1;
      }
    }
    if (removed > 0) this.scheduleSave();
    return removed;
  }

  public getCounts() {
    return {
      events: this.eventsBySlug.size,
      candidates: this.candidatesByKey.size,
      sources: this.sourcesById.size,
    };
  }
}

export const sportsStore = new SportsStore();

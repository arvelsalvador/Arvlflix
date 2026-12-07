import fs from 'node:fs';
import path from 'node:path';

export interface PieceRange {
  start: number;
  end: number;
}

export interface PieceLease {
  start: number;
  end: number;
  criticalStart: number;
  criticalEnd: number;
  expiresAt: number;
}

const DEFAULT_LEASE_TTL_MS = 90_000;

/** Merge sorted or unsorted inclusive piece intervals into minimal disjoint sorted ranges. */
export function mergePieceRanges(ranges: PieceRange[]): PieceRange[] {
  if (ranges.length <= 1) return ranges.map((r) => ({ start: r.start, end: r.end }));
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: PieceRange[] = [{ start: sorted[0].start, end: sorted[0].end }];
  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    const last = merged[merged.length - 1];
    if (curr.start <= last.end + 1) {
      if (curr.end > last.end) last.end = curr.end;
    } else {
      merged.push({ start: curr.start, end: curr.end });
    }
  }
  return merged;
}

/** Return sub-ranges present in `prev` that are no longer covered by `next`. */
export function subtractPieceRanges(prev: PieceRange[], next: PieceRange[]): PieceRange[] {
  if (prev.length === 0) return [];
  const mergedPrev = mergePieceRanges(prev);
  const mergedNext = mergePieceRanges(next);
  if (mergedNext.length === 0) return mergedPrev;

  const dropped: PieceRange[] = [];
  for (const p of mergedPrev) {
    let cursor = p.start;
    for (const n of mergedNext) {
      if (n.end < cursor) continue;
      if (n.start > p.end) break;
      if (n.start > cursor) {
        dropped.push({ start: cursor, end: Math.min(p.end, n.start - 1) });
      }
      cursor = Math.max(cursor, n.end + 1);
      if (cursor > p.end) break;
    }
    if (cursor <= p.end) {
      dropped.push({ start: cursor, end: p.end });
    }
  }
  return dropped;
}

export function isPieceInRanges(piece: number, ranges: PieceRange[]): boolean {
  for (const r of ranges) {
    if (piece >= r.start && piece <= r.end) return true;
  }
  return false;
}

/**
 * Tracks per-viewer lookahead and critical piece windows for each torrent so
 * concurrent viewers at different timestamps never cancel each other's pieces.
 */
export class PieceWindowRegistry {
  private readonly leasesByHash = new Map<string, Map<string, PieceLease>>();

  upsertLease(
    infoHash: string,
    leaseId: string,
    range: Omit<PieceLease, 'expiresAt'>,
    now = Date.now(),
    ttlMs = DEFAULT_LEASE_TTL_MS
  ): {
    prevLookahead: PieceRange[];
    nextLookahead: PieceRange[];
    nextCritical: PieceRange[];
    droppedLookahead: PieceRange[];
  } {
    const prevLookahead = this.getMergedLookaheadRanges(infoHash, now);
    let leases = this.leasesByHash.get(infoHash);
    if (!leases) {
      leases = new Map();
      this.leasesByHash.set(infoHash, leases);
    }
    leases.set(leaseId, {
      ...range,
      expiresAt: now + ttlMs,
    });
    const nextLookahead = this.getMergedLookaheadRanges(infoHash, now);
    const nextCritical = this.getMergedCriticalRanges(infoHash, now);
    const droppedLookahead = subtractPieceRanges(prevLookahead, nextLookahead);
    return { prevLookahead, nextLookahead, nextCritical, droppedLookahead };
  }

  removeLease(
    infoHash: string,
    leaseId: string,
    now = Date.now()
  ): {
    nextLookahead: PieceRange[];
    nextCritical: PieceRange[];
    droppedLookahead: PieceRange[];
  } {
    const prevLookahead = this.getMergedLookaheadRanges(infoHash, now);
    const leases = this.leasesByHash.get(infoHash);
    if (leases) {
      leases.delete(leaseId);
      if (leases.size === 0) {
        this.leasesByHash.delete(infoHash);
      }
    }
    const nextLookahead = this.getMergedLookaheadRanges(infoHash, now);
    const nextCritical = this.getMergedCriticalRanges(infoHash, now);
    const droppedLookahead = subtractPieceRanges(prevLookahead, nextLookahead);
    return { nextLookahead, nextCritical, droppedLookahead };
  }

  getMergedLookaheadRanges(infoHash: string, now = Date.now()): PieceRange[] {
    const leases = this.pruneHash(infoHash, now);
    if (!leases) return [];
    const ranges: PieceRange[] = [];
    for (const l of leases.values()) {
      ranges.push({ start: l.start, end: l.end });
    }
    return mergePieceRanges(ranges);
  }

  getMergedCriticalRanges(infoHash: string, now = Date.now()): PieceRange[] {
    const leases = this.pruneHash(infoHash, now);
    if (!leases) return [];
    const ranges: PieceRange[] = [];
    for (const l of leases.values()) {
      ranges.push({ start: l.criticalStart, end: l.criticalEnd });
    }
    return mergePieceRanges(ranges);
  }

  getPrimaryStartPiece(infoHash: string, now = Date.now()): number | null {
    const ranges = this.getMergedLookaheadRanges(infoHash, now);
    return ranges.length > 0 ? ranges[0].start : null;
  }

  pruneExpired(now = Date.now()): void {
    for (const hash of [...this.leasesByHash.keys()]) {
      this.pruneHash(hash, now);
    }
  }

  clearHash(infoHash: string): void {
    this.leasesByHash.delete(infoHash);
  }

  private pruneHash(infoHash: string, now: number): Map<string, PieceLease> | undefined {
    const leases = this.leasesByHash.get(infoHash);
    if (!leases) return undefined;
    for (const [id, lease] of leases.entries()) {
      if (lease.expiresAt <= now) {
        leases.delete(id);
      }
    }
    if (leases.size === 0) {
      this.leasesByHash.delete(infoHash);
      return undefined;
    }
    return leases;
  }
}

interface FileUsageEntry {
  viewers: number;
  lastUsedAt: number;
}

/**
 * Tracks active viewers per (infoHash, fileIndex) so multiple viewers can watch
 * different episodes in the same multi-file season-pack torrent without collision.
 */
export class ActiveFileRegistry {
  private readonly usageByHash = new Map<string, Map<number, FileUsageEntry>>();
  private readonly defaultIndexByHash = new Map<string, number>();

  markSelected(infoHash: string, fileIndex: number, now = Date.now()): void {
    this.defaultIndexByHash.set(infoHash, fileIndex);
    const files = this.getOrCreate(infoHash);
    const existing = files.get(fileIndex);
    if (existing) {
      existing.lastUsedAt = now;
    } else {
      files.set(fileIndex, { viewers: 0, lastUsedAt: now });
    }
  }

  acquireViewer(infoHash: string, fileIndex: number, now = Date.now()): () => void {
    this.defaultIndexByHash.set(infoHash, fileIndex);
    const files = this.getOrCreate(infoHash);
    const existing = files.get(fileIndex);
    if (existing) {
      existing.viewers += 1;
      existing.lastUsedAt = now;
    } else {
      files.set(fileIndex, { viewers: 1, lastUsedAt: now });
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;
      const currentFiles = this.usageByHash.get(infoHash);
      const entry = currentFiles?.get(fileIndex);
      if (!entry) return;
      entry.viewers = Math.max(0, entry.viewers - 1);
      entry.lastUsedAt = Date.now();
    };
  }

  getActiveViewerCount(infoHash: string, fileIndex?: number): number {
    const files = this.usageByHash.get(infoHash);
    if (!files) return 0;
    if (typeof fileIndex === 'number') {
      return files.get(fileIndex)?.viewers ?? 0;
    }
    let total = 0;
    for (const entry of files.values()) {
      total += entry.viewers;
    }
    return total;
  }

  getTotalActiveViewers(): number {
    let total = 0;
    for (const files of this.usageByHash.values()) {
      for (const entry of files.values()) {
        total += entry.viewers;
      }
    }
    return total;
  }

  getDefaultFileIndex(infoHash: string): number | undefined {
    return this.defaultIndexByHash.get(infoHash);
  }

  /**
   * Returns file indices that must NOT be deselected because they either have
   * active viewers right now or were just requested within `recentGraceMs`.
   */
  getProtectedFileIndices(
    infoHash: string,
    recentGraceMs = 20_000,
    now = Date.now()
  ): Set<number> {
    const protectedSet = new Set<number>();
    const files = this.usageByHash.get(infoHash);
    if (!files) return protectedSet;
    for (const [idx, entry] of files.entries()) {
      if (entry.viewers > 0 || now - entry.lastUsedAt <= recentGraceMs) {
        protectedSet.add(idx);
      }
    }
    return protectedSet;
  }

  clearHash(infoHash: string): void {
    this.usageByHash.delete(infoHash);
    this.defaultIndexByHash.delete(infoHash);
  }

  private getOrCreate(infoHash: string): Map<number, FileUsageEntry> {
    let files = this.usageByHash.get(infoHash);
    if (!files) {
      files = new Map();
      this.usageByHash.set(infoHash, files);
    }
    return files;
  }
}

export interface EvictionCandidate {
  infoHash: string;
  viewers: number;
  lastActivityAt: number;
  isPrefetchOnly: boolean;
  sizeBytes?: number;
}

export interface EvictionPlanOptions {
  excludeHash?: string;
  maxActiveTorrents: number;
  currentActiveTorrents: number;
  /** Number of new slots needed (1 when adding a new torrent, 0 for background disk trim). */
  neededSlots?: number;
  currentCacheBytes?: number;
  maxCacheBytes?: number;
}

export interface EvictionPlanResult {
  evictHashes: string[];
  hasCapacity: boolean;
}

/**
 * Selects idle torrents to evict to satisfy both slot and disk budgets.
 * Never evicts any torrent with active viewers (`viewers > 0`).
 */
export function planIdleEvictions(
  candidates: EvictionCandidate[],
  options: EvictionPlanOptions
): EvictionPlanResult {
  const neededSlots = options.neededSlots ?? 1;
  const maxAllowedAfterEvict = Math.max(0, options.maxActiveTorrents - neededSlots);
  let remainingTorrents = options.currentActiveTorrents;
  let remainingBytes = options.currentCacheBytes ?? 0;
  const maxCacheBytes = options.maxCacheBytes ?? Number.POSITIVE_INFINITY;

  const needsSlotEvict = () => remainingTorrents > maxAllowedAfterEvict;
  const needsDiskEvict = () => remainingBytes > maxCacheBytes;

  if (!needsSlotEvict() && !needsDiskEvict()) {
    return { evictHashes: [], hasCapacity: true };
  }

  const idleCandidates = candidates
    .filter((c) => c.viewers <= 0 && c.infoHash !== options.excludeHash)
    .sort((a, b) => {
      // Evict background prefetches before real watched-then-idle torrents
      if (a.isPrefetchOnly !== b.isPrefetchOnly) {
        return a.isPrefetchOnly ? -1 : 1;
      }
      return a.lastActivityAt - b.lastActivityAt;
    });

  const evictHashes: string[] = [];
  for (const candidate of idleCandidates) {
    if (!needsSlotEvict() && !needsDiskEvict()) break;
    evictHashes.push(candidate.infoHash);
    remainingTorrents = Math.max(0, remainingTorrents - 1);
    remainingBytes = Math.max(0, remainingBytes - Math.max(0, candidate.sizeBytes ?? 0));
  }

  return {
    evictHashes,
    hasCapacity: !needsSlotEvict() && !needsDiskEvict(),
  };
}

/** Safely compute total byte size of a directory tree without blocking the event loop. */
export async function computeDirectorySizeBytesAsync(dirPath: string): Promise<number> {
  let total = 0;
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
  } catch {
    return 0;
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += await computeDirectorySizeBytesAsync(fullPath);
    } else if (entry.isFile()) {
      try {
        const stat = await fs.promises.stat(fullPath);
        total += stat.size;
      } catch {
        // File may have been deleted concurrently
      }
    }
  }
  return total;
}

/** Safely compute total byte size of a directory tree, tolerating concurrent file deletions. */
export function computeDirectorySizeBytes(dirPath: string): number {
  let total = 0;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return 0;
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += computeDirectorySizeBytes(fullPath);
    } else if (entry.isFile()) {
      try {
        total += fs.statSync(fullPath).size;
      } catch {
        // File may have been deleted concurrently
      }
    }
  }
  return total;
}

export interface RateLimiter {
  allow(key: string, now?: number): { allowed: boolean; retryAfterSec: number };
  size(): number;
}

/** Zero-dependency sliding-window per-key rate limiter with bounded memory. */
export function createRateLimiter(options: { windowMs: number; max: number }): RateLimiter {
  const { windowMs, max } = options;
  const hitsByKey = new Map<string, number[]>();

  const pruneAll = (now: number) => {
    const cutoff = now - windowMs;
    for (const [k, stamps] of hitsByKey.entries()) {
      const fresh = stamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        hitsByKey.delete(k);
      } else {
        hitsByKey.set(k, fresh);
      }
    }
  };

  return {
    allow(key: string, now = Date.now()) {
      if (hitsByKey.size > 500) {
        pruneAll(now);
      }
      const cutoff = now - windowMs;
      const existing = hitsByKey.get(key);
      const fresh = existing ? existing.filter((t) => t > cutoff) : [];
      if (fresh.length >= max) {
        hitsByKey.set(key, fresh);
        const oldest = fresh[0] ?? now;
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        return { allowed: false, retryAfterSec };
      }
      fresh.push(now);
      hitsByKey.set(key, fresh);
      return { allowed: true, retryAfterSec: 0 };
    },
    size() {
      return hitsByKey.size;
    },
  };
}

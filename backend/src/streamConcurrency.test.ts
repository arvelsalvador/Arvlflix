import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ActiveFileRegistry,
  PieceWindowRegistry,
  createRateLimiter,
  isPieceInRanges,
  mergePieceRanges,
  planIdleEvictions,
  subtractPieceRanges,
} from './streamConcurrency.js';

test('mergePieceRanges and subtractPieceRanges handle overlapping and disjoint windows', () => {
  const merged = mergePieceRanges([
    { start: 10, end: 20 },
    { start: 1, end: 5 },
    { start: 6, end: 9 },
    { start: 50, end: 60 },
  ]);
  assert.deepEqual(merged, [
    { start: 1, end: 20 },
    { start: 50, end: 60 },
  ]);

  const dropped = subtractPieceRanges(
    [{ start: 1, end: 20 }],
    [{ start: 10, end: 25 }]
  );
  assert.deepEqual(dropped, [{ start: 1, end: 9 }]);
});

test('PieceWindowRegistry preserves concurrent viewers at different timestamps', () => {
  const registry = new PieceWindowRegistry();
  const now = 1000;

  registry.upsertLease(
    'hash1',
    'viewer-a',
    { start: 0, end: 50, criticalStart: 0, criticalEnd: 5 },
    now
  );
  const resB = registry.upsertLease(
    'hash1',
    'viewer-b',
    { start: 200, end: 250, criticalStart: 200, criticalEnd: 205 },
    now
  );

  // Adding viewer B must NOT drop viewer A's window
  assert.deepEqual(resB.droppedLookahead, []);
  assert.deepEqual(resB.nextLookahead, [
    { start: 0, end: 50 },
    { start: 200, end: 250 },
  ]);
  assert.equal(isPieceInRanges(3, resB.nextCritical), true);
  assert.equal(isPieceInRanges(202, resB.nextCritical), true);
  assert.equal(isPieceInRanges(100, resB.nextCritical), false);

  // Removing viewer A only drops viewer A's exclusive range, leaving viewer B intact
  const afterRemoveA = registry.removeLease('hash1', 'viewer-a', now + 100);
  assert.deepEqual(afterRemoveA.droppedLookahead, [{ start: 0, end: 50 }]);
  assert.deepEqual(afterRemoveA.nextLookahead, [{ start: 200, end: 250 }]);
  assert.equal(isPieceInRanges(202, afterRemoveA.nextCritical), true);
  assert.equal(isPieceInRanges(3, afterRemoveA.nextCritical), false);
});

test('PieceWindowRegistry prunes expired leases automatically', () => {
  const registry = new PieceWindowRegistry();
  registry.upsertLease(
    'hash1',
    'stale-viewer',
    { start: 10, end: 20, criticalStart: 10, criticalEnd: 12 },
    1000,
    5000
  );
  assert.equal(registry.getMergedLookaheadRanges('hash1', 5999).length, 1);
  assert.equal(registry.getMergedLookaheadRanges('hash1', 6001).length, 0);
});

test('ActiveFileRegistry protects multiple episodes in the same season pack', () => {
  const files = new ActiveFileRegistry();
  const releaseEp1 = files.acquireViewer('packHash', 0, 1000);
  files.markSelected('packHash', 1, 1000);

  const protectedIndices = files.getProtectedFileIndices('packHash', 20_000, 1500);
  assert.equal(protectedIndices.has(0), true);
  assert.equal(protectedIndices.has(1), true);
  assert.equal(protectedIndices.has(2), false);
  assert.equal(files.getActiveViewerCount('packHash'), 1);
  assert.equal(files.getActiveViewerCount('packHash', 0), 1);
  assert.equal(files.getActiveViewerCount('packHash', 1), 0);

  // Release is idempotent
  releaseEp1();
  releaseEp1();
  assert.equal(files.getActiveViewerCount('packHash'), 0);
  assert.equal(files.getTotalActiveViewers(), 0);
});

test('planIdleEvictions evicts prefetches then oldest idle torrents and NEVER evicts active viewers', () => {
  const candidates = [
    { infoHash: 'active-old', viewers: 2, lastActivityAt: 100, isPrefetchOnly: false, sizeBytes: 1000 },
    { infoHash: 'idle-newer', viewers: 0, lastActivityAt: 500, isPrefetchOnly: false, sizeBytes: 1000 },
    { infoHash: 'idle-oldest', viewers: 0, lastActivityAt: 200, isPrefetchOnly: false, sizeBytes: 1000 },
    { infoHash: 'prefetch-new', viewers: 0, lastActivityAt: 900, isPrefetchOnly: true, sizeBytes: 200 },
  ];

  // Need 1 slot out of max 4 when 4 are active -> evicts prefetch first
  const p1 = planIdleEvictions(candidates, {
    maxActiveTorrents: 4,
    currentActiveTorrents: 4,
    neededSlots: 1,
  });
  assert.deepEqual(p1.evictHashes, ['prefetch-new']);
  assert.equal(p1.hasCapacity, true);

  // Need 2 slots -> evicts prefetch-new then idle-oldest
  const p2 = planIdleEvictions(candidates, {
    maxActiveTorrents: 4,
    currentActiveTorrents: 4,
    neededSlots: 2,
  });
  assert.deepEqual(p2.evictHashes, ['prefetch-new', 'idle-oldest']);
  assert.equal(p2.hasCapacity, true);

  // All slots active -> refuses to evict and reports hasCapacity: false
  const allActive = [
    { infoHash: 'a', viewers: 1, lastActivityAt: 10, isPrefetchOnly: false, sizeBytes: 1000 },
    { infoHash: 'b', viewers: 3, lastActivityAt: 20, isPrefetchOnly: false, sizeBytes: 1000 },
  ];
  const p3 = planIdleEvictions(allActive, {
    maxActiveTorrents: 2,
    currentActiveTorrents: 2,
    neededSlots: 1,
  });
  assert.deepEqual(p3.evictHashes, []);
  assert.equal(p3.hasCapacity, false);
});

test('planIdleEvictions trims idle torrents to stay under disk cache budget', () => {
  const candidates = [
    { infoHash: 'active', viewers: 1, lastActivityAt: 10, isPrefetchOnly: false, sizeBytes: 500 },
    { infoHash: 'idle1', viewers: 0, lastActivityAt: 20, isPrefetchOnly: false, sizeBytes: 600 },
    { infoHash: 'idle2', viewers: 0, lastActivityAt: 30, isPrefetchOnly: false, sizeBytes: 600 },
  ];

  const plan = planIdleEvictions(candidates, {
    maxActiveTorrents: 10,
    currentActiveTorrents: 3,
    neededSlots: 0,
    currentCacheBytes: 1700,
    maxCacheBytes: 1000,
  });

  assert.deepEqual(plan.evictHashes, ['idle1', 'idle2']);
  assert.equal(plan.hasCapacity, true);
});

test('createRateLimiter enforces per-key window limits and resets after window expiry', () => {
  const limiter = createRateLimiter({ windowMs: 10_000, max: 2 });
  assert.equal(limiter.allow('1.2.3.4', 1000).allowed, true);
  assert.equal(limiter.allow('1.2.3.4', 2000).allowed, true);
  const blocked = limiter.allow('1.2.3.4', 3000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSec, 8);
  // Different IP is unaffected
  assert.equal(limiter.allow('5.6.7.8', 3000).allowed, true);
  // After window expires, first IP is allowed again
  assert.equal(limiter.allow('1.2.3.4', 12_000).allowed, true);
});

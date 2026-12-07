import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ProblemReportStore, normalizeCategory } from './reports/store.js';

function createTempStorePath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arvlflix-reports-test-'));
  return path.join(dir, 'reports.json');
}

test('ProblemReportStore creates, lists, resolves, reopens, deletes, and persists reports', () => {
  const filePath = createTempStorePath();
  try {
    const store = new ProblemReportStore({ filePath });

    const first = store.createReport({
      name: 'Alex',
      contact: 'alex@example.com',
      category: 'playback',
      message: 'Movie freezes at 12:30 in Chrome',
      pageUrl: '/movie/12345',
      pageTitle: 'Test Movie',
    });
    const second = store.createReport({
      name: 'Sam',
      contact: '@sam_tg',
      category: 'unknown-cat',
      message: 'Subtitles are out of sync by 3 seconds',
      pageUrl: '/series/tt0944947',
    });

    assert.equal(first.status, 'open');
    assert.equal(second.category, 'other');
    assert.equal(normalizeCategory('subtitles'), 'subtitles');
    assert.deepEqual(store.getCounts(), { total: 2, open: 2, resolved: 0 });
    assert.equal(store.listReports()[0].id, second.id);

    const resolved = store.updateReportStatus(first.id, 'resolved');
    assert.ok(resolved);
    assert.equal(resolved.status, 'resolved');
    assert.ok(resolved.resolvedAt);
    assert.deepEqual(store.getCounts(), { total: 2, open: 1, resolved: 1 });
    assert.equal(store.listReports('open').length, 1);
    assert.equal(store.listReports('resolved').length, 1);

    store.saveNow();

    // Reload from disk and verify persistence
    const reloaded = new ProblemReportStore({ filePath });
    assert.deepEqual(reloaded.getCounts(), { total: 2, open: 1, resolved: 1 });
    assert.equal(reloaded.deleteReport(second.id), true);
    assert.equal(reloaded.deleteReport('does-not-exist'), false);
    assert.deepEqual(reloaded.getCounts(), { total: 1, open: 0, resolved: 1 });
  } finally {
    fs.rmSync(path.dirname(filePath), { recursive: true, force: true });
  }
});

test('ProblemReportStore prunes oldest resolved reports before open reports when cap is exceeded', () => {
  const filePath = createTempStorePath();
  try {
    const store = new ProblemReportStore({ filePath, maxReports: 10 });
    const createdIds: string[] = [];
    for (let i = 0; i < 10; i++) {
      const r = store.createReport({
        name: `User ${i}`,
        message: `Problem number ${i}`,
      });
      createdIds.push(r.id);
    }

    // Mark the oldest report resolved
    store.updateReportStatus(createdIds[0], 'resolved');

    // Adding an 11th report should evict the oldest resolved report (createdIds[0])
    store.createReport({
      name: 'User 10',
      message: 'Problem number 10',
    });

    const ids = store.listReports().map((r) => r.id);
    assert.equal(ids.length, 10);
    assert.equal(ids.includes(createdIds[0]), false);
    assert.equal(ids.includes(createdIds[1]), true);
  } finally {
    fs.rmSync(path.dirname(filePath), { recursive: true, force: true });
  }
});

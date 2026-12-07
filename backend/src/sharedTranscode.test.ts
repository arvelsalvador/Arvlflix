import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import type { ChildProcess } from 'node:child_process';
import {
  SharedTranscodeManager,
  createLiveFileReadStream,
  type LiveFileSource,
} from './sharedTranscode.js';

function readAll(stream: NodeJS.ReadableStream): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on('data', (c: Buffer | Uint8Array) =>
      chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c))
    );
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

test('createLiveFileReadStream serves multiple concurrent readers while file is growing', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arvlflix-live-test-'));
  const filePath = path.join(tmpDir, 'out.mp4');
  const ws = fs.createWriteStream(filePath);

  const source = Object.assign(new EventEmitter(), {
    filePath,
    bytesWritten: 0,
    state: 'running' as 'running' | 'ready' | 'failed',
    errorMessage: null as string | null,
  }) as LiveFileSource & {
    bytesWritten: number;
    state: 'running' | 'ready' | 'failed';
  };

  try {
    const reader1 = readAll(createLiveFileReadStream(source, 8));
    const reader2 = readAll(createLiveFileReadStream(source, 8));

    const parts = ['hello-', 'concurrent-', 'viewers!'];
    for (const part of parts) {
      const buf = Buffer.from(part, 'utf8');
      await new Promise<void>((resolve, reject) => {
        ws.write(buf, (err) => (err ? reject(err) : resolve()));
      });
      source.bytesWritten += buf.length;
      source.emit('progress', source.bytesWritten);
    }

    await new Promise<void>((resolve) => ws.end(() => resolve()));
    source.state = 'ready';
    source.emit('done');

    const [out1, out2] = await Promise.all([reader1, reader2]);
    assert.equal(out1.toString('utf8'), 'hello-concurrent-viewers!');
    assert.equal(out2.toString('utf8'), 'hello-concurrent-viewers!');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('SharedTranscodeManager deduplicates jobs, enforces maxConcurrent, and cleans up on hash removal', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arvlflix-transcode-test-'));
  let spawnCount = 0;
  const spawnedProcs: Array<{ proc: EventEmitter & { stdout: PassThrough; stderr: PassThrough; killed: boolean; kill: () => boolean } }> = [];

  const mockSpawn = (() => {
    spawnCount += 1;
    const proc = Object.assign(new EventEmitter(), {
      stdout: new PassThrough(),
      stderr: new PassThrough(),
      killed: false,
      kill() {
        this.killed = true;
        return true;
      },
    });
    spawnedProcs.push({ proc });
    return proc as unknown as ChildProcess;
  }) as unknown as typeof import('node:child_process').spawn;

  const manager = new SharedTranscodeManager({
    cacheDir: tmpDir,
    maxConcurrent: 1,
    idleAbortGraceMs: 50,
    spawnFn: mockSpawn,
  });

  try {
    const job1 = manager.getOrStartJob({
      key: 'hashA:0:transcode-mp4',
      infoHash: 'hashA',
      fileIndex: 0,
      mode: 'transcode-mp4',
      contentType: 'video/mp4',
      extension: 'mp4',
      ffmpegArgs: [],
    });
    assert.ok(job1);
    assert.equal(spawnCount, 1);

    // Second viewer requesting the exact same key reuses the same FFmpeg job
    const job1Again = manager.getOrStartJob({
      key: 'hashA:0:transcode-mp4',
      infoHash: 'hashA',
      fileIndex: 0,
      mode: 'transcode-mp4',
      contentType: 'video/mp4',
      extension: 'mp4',
      ffmpegArgs: [],
    });
    assert.equal(job1Again, job1);
    assert.equal(spawnCount, 1);

    // Different movie while maxConcurrent=1 is rejected cleanly (returns null)
    const job2 = manager.getOrStartJob({
      key: 'hashB:0:transcode-mp4',
      infoHash: 'hashB',
      fileIndex: 0,
      mode: 'transcode-mp4',
      contentType: 'video/mp4',
      extension: 'mp4',
      ffmpegArgs: [],
    });
    assert.equal(job2, null);

    // Emit bytes & complete job1
    const releaseViewer = manager.attachViewer(job1);
    spawnedProcs[0].proc.stdout.write(Buffer.from('mp4-data-chunk'));
    const gotFirst = await manager.waitForFirstBytes(job1, 2000);
    assert.equal(gotFirst, true);

    spawnedProcs[0].proc.stdout.end();
    spawnedProcs[0].proc.emit('close', 0);

    await new Promise<void>((resolve) => {
      if (job1.state === 'ready') resolve();
      else job1.once('done', () => resolve());
    });
    releaseViewer();

    assert.equal(job1.state, 'ready');
    assert.equal(fs.readFileSync(job1.filePath, 'utf8'), 'mp4-data-chunk');
    assert.equal(manager.getActiveRunningCount(), 0);

    // Cleanup removes cached file
    manager.cleanupForHash('hashA');
    assert.equal(fs.existsSync(job1.filePath), false);
    assert.equal(manager.getJob('hashA:0:transcode-mp4'), undefined);
  } finally {
    manager.cleanupAll();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

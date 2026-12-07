import { spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { Readable, type Transform } from 'node:stream';

export type TranscodeJobState = 'running' | 'ready' | 'failed';

export interface LiveFileSource extends EventEmitter {
  readonly filePath: string;
  readonly bytesWritten: number;
  readonly state: TranscodeJobState;
  readonly errorMessage: string | null;
}

export class SharedTranscodeJob extends EventEmitter implements LiveFileSource {
  readonly key: string;
  readonly infoHash: string;
  readonly fileIndex: number;
  readonly mode: string;
  readonly contentType: string;
  readonly filePath: string;
  readonly createdAt: number;

  bytesWritten = 0;
  state: TranscodeJobState = 'running';
  errorMessage: string | null = null;
  activeViewers = 0;
  lastActivityAt: number;

  proc: ChildProcess | null = null;
  activityPulse: ReturnType<typeof setInterval> | null = null;
  idleAbortTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(opts: {
    key: string;
    infoHash: string;
    fileIndex: number;
    mode: string;
    contentType: string;
    filePath: string;
  }) {
    super();
    this.setMaxListeners(0);
    this.key = opts.key;
    this.infoHash = opts.infoHash;
    this.fileIndex = opts.fileIndex;
    this.mode = opts.mode;
    this.contentType = opts.contentType;
    this.filePath = opts.filePath;
    this.createdAt = Date.now();
    this.lastActivityAt = this.createdAt;
  }
}

/**
 * Streams a growing file on disk from byte 0 while a single writer appends to it.
 * Wakes up on 'progress'/'done'/'failed' events with zero polling and full backpressure.
 */
export function createLiveFileReadStream(
  source: LiveFileSource,
  chunkSize = 64 * 1024
): Readable {
  let offset = 0;
  let fh: fs.promises.FileHandle | null = null;
  let reading = false;
  let waiting = false;
  let closed = false;

  const cleanupWaiters = () => {
    if (!waiting) return;
    waiting = false;
    source.off('progress', onWake);
    source.off('done', onWake);
    source.off('failed', onWake);
  };

  const closeHandle = () => {
    const handle = fh;
    fh = null;
    if (handle) {
      void handle.close().catch(() => {});
    }
  };

  const onWake = () => {
    cleanupWaiters();
    if (!closed) {
      void pump();
    }
  };

  const stream = new Readable({
    read() {
      if (!closed) {
        void pump();
      }
    },
    destroy(err, cb) {
      closed = true;
      cleanupWaiters();
      closeHandle();
      cb(err);
    },
  });

  const pump = async () => {
    if (reading || closed) return;
    reading = true;
    try {
      while (!closed) {
        const available = source.bytesWritten - offset;
        if (available <= 0) {
          if (source.state === 'ready') {
            closeHandle();
            stream.push(null);
            return;
          }
          if (source.state === 'failed') {
            closeHandle();
            stream.destroy(new Error(source.errorMessage || 'Shared transcode job failed'));
            return;
          }
          if (!waiting) {
            waiting = true;
            source.once('progress', onWake);
            source.once('done', onWake);
            source.once('failed', onWake);
          }
          return;
        }

        if (!fh) {
          fh = await fs.promises.open(source.filePath, 'r');
          if (closed) {
            closeHandle();
            return;
          }
        }

        const toRead = Math.min(chunkSize, available);
        const buf = Buffer.allocUnsafe(toRead);
        const { bytesRead } = await fh.read(buf, 0, toRead, offset);
        if (closed) {
          closeHandle();
          return;
        }
        if (bytesRead <= 0) {
          if (source.state === 'ready') {
            closeHandle();
            stream.push(null);
            return;
          }
          if (!waiting) {
            waiting = true;
            source.once('progress', onWake);
            source.once('done', onWake);
            source.once('failed', onWake);
          }
          return;
        }

        offset += bytesRead;
        const slice = bytesRead === toRead ? buf : buf.subarray(0, bytesRead);
        if (!stream.push(slice)) {
          return;
        }
      }
    } catch (err) {
      closeHandle();
      if (!closed) {
        stream.destroy(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      reading = false;
    }
  };

  return stream;
}

export interface StartTranscodeOptions {
  key: string;
  infoHash: string;
  fileIndex: number;
  mode: string;
  contentType: string;
  extension: string;
  ffmpegArgs: string[];
  createTransform?: () => Transform | null;
  onActivity?: () => void;
}

export interface SharedTranscodeManagerOptions {
  cacheDir: string;
  maxConcurrent: number;
  idleAbortGraceMs?: number;
  spawnFn?: typeof spawn;
}

/**
 * Deduplicates FFmpeg remux/transcode jobs per (infoHash, fileIndex, mode) so
 * hundreds of concurrent viewers share one FFmpeg process and disk cache file.
 */
export class SharedTranscodeManager {
  private readonly transcodeDir: string;
  private readonly maxConcurrent: number;
  private readonly idleAbortGraceMs: number;
  private readonly spawnFn: typeof spawn;
  private readonly jobs = new Map<string, SharedTranscodeJob>();

  constructor(opts: SharedTranscodeManagerOptions) {
    this.transcodeDir = path.join(opts.cacheDir, '_transcode');
    this.maxConcurrent = Math.max(1, opts.maxConcurrent);
    this.idleAbortGraceMs = opts.idleAbortGraceMs ?? 30_000;
    this.spawnFn = opts.spawnFn ?? spawn;
  }

  getMaxConcurrent(): number {
    return this.maxConcurrent;
  }

  getActiveRunningCount(): number {
    let count = 0;
    for (const job of this.jobs.values()) {
      if (job.state === 'running') count += 1;
    }
    return count;
  }

  getActiveViewersForHash(infoHash: string): number {
    let count = 0;
    for (const job of this.jobs.values()) {
      if (job.infoHash === infoHash) {
        count += job.activeViewers;
      }
    }
    return count;
  }

  getJob(key: string): SharedTranscodeJob | undefined {
    const existing = this.jobs.get(key);
    if (!existing) return undefined;
    if (existing.state === 'failed') {
      this.jobs.delete(key);
      return undefined;
    }
    if (existing.state === 'ready' && !fs.existsSync(existing.filePath)) {
      this.jobs.delete(key);
      return undefined;
    }
    return existing;
  }

  hasCapacityForKey(key: string): boolean {
    if (this.getJob(key)) return true;
    return this.getActiveRunningCount() < this.maxConcurrent;
  }

  getOrStartJob(opts: StartTranscodeOptions): SharedTranscodeJob | null {
    const existing = this.getJob(opts.key);
    if (existing) {
      existing.lastActivityAt = Date.now();
      if (existing.idleAbortTimer) {
        clearTimeout(existing.idleAbortTimer);
        existing.idleAbortTimer = null;
      }
      return existing;
    }

    if (this.getActiveRunningCount() >= this.maxConcurrent) {
      return null;
    }

    fs.mkdirSync(this.transcodeDir, { recursive: true });
    const safeName = opts.key.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filePath = path.join(this.transcodeDir, `${safeName}.${opts.extension}`);
    try {
      fs.rmSync(filePath, { force: true });
    } catch {
      // Ignore stale file cleanup failure
    }

    const job = new SharedTranscodeJob({
      key: opts.key,
      infoHash: opts.infoHash,
      fileIndex: opts.fileIndex,
      mode: opts.mode,
      contentType: opts.contentType,
      filePath,
    });
    this.jobs.set(opts.key, job);

    const proc = this.spawnFn('ffmpeg', opts.ffmpegArgs, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    job.proc = proc;

    const writeStream = fs.createWriteStream(filePath);
    const transform = opts.createTransform ? opts.createTransform() : null;

    if (opts.onActivity) {
      job.activityPulse = setInterval(() => {
        if (job.state === 'running') {
          opts.onActivity?.();
        }
      }, 30_000);
      job.activityPulse.unref();
    }

    let settled = false;
    let stderrTail = '';

    const stopPulse = () => {
      if (job.activityPulse) {
        clearInterval(job.activityPulse);
        job.activityPulse = null;
      }
      if (job.idleAbortTimer) {
        clearTimeout(job.idleAbortTimer);
        job.idleAbortTimer = null;
      }
    };

    const failJob = (message: string) => {
      if (settled) return;
      settled = true;
      stopPulse();
      job.state = 'failed';
      job.errorMessage = message;
      job.proc = null;
      if (!proc.killed) {
        try {
          proc.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
      writeStream.destroy();
      try {
        fs.rmSync(filePath, { force: true });
      } catch {
        // ignore
      }
      if (this.jobs.get(opts.key) === job) {
        this.jobs.delete(opts.key);
      }
      job.emit('failed', new Error(message));
    };

    const finishJob = () => {
      if (settled) return;
      settled = true;
      stopPulse();
      job.state = 'ready';
      job.proc = null;
      job.lastActivityAt = Date.now();
      job.emit('done');
    };

    proc.stderr?.on('data', (chunk: Buffer | Uint8Array) => {
      const msg = Buffer.from(chunk).toString('utf8').trim();
      if (msg) {
        stderrTail = msg.slice(-400);
      }
    });

    const sourceStream = transform ? proc.stdout!.pipe(transform) : proc.stdout!;

    // Write chunks sequentially and advance bytesWritten only after disk write callback
    // so concurrent readers never read unwritten bytes.
    sourceStream.on('data', (chunk: Buffer | Uint8Array) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      if (buf.length === 0) return;
      const ok = writeStream.write(buf, (err) => {
        if (err) {
          failJob(err.message);
          return;
        }
        job.bytesWritten += buf.length;
        job.lastActivityAt = Date.now();
        job.emit('progress', job.bytesWritten);
      });
      if (!ok) {
        sourceStream.pause();
        writeStream.once('drain', () => {
          if (!settled) sourceStream.resume();
        });
      }
    });

    sourceStream.on('error', (err: Error) => failJob(err.message));
    writeStream.on('error', (err: Error) => failJob(err.message));

    let procExited = false;
    let procCode: number | null = null;
    let sourceEnded = false;

    const maybeComplete = () => {
      if (settled || !procExited || !sourceEnded) return;
      if (procCode === 0 && job.bytesWritten > 0) {
        writeStream.end(() => finishJob());
      } else {
        failJob(
          stderrTail || `ffmpeg exited with code ${procCode ?? 'null'} (bytes=${job.bytesWritten})`
        );
      }
    };

    sourceStream.on('end', () => {
      sourceEnded = true;
      maybeComplete();
    });

    proc.on('error', (err: Error) => {
      failJob(`ffmpeg spawn error: ${err.message}`);
    });

    proc.on('close', (code: number | null) => {
      procExited = true;
      procCode = code;
      maybeComplete();
    });

    return job;
  }

  waitForFirstBytes(job: SharedTranscodeJob, timeoutMs: number): Promise<boolean> {
    if (job.bytesWritten > 0 || job.state === 'ready') return Promise.resolve(true);
    if (job.state === 'failed') return Promise.resolve(false);

    return new Promise((resolve) => {
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        job.off('progress', onProgress);
        job.off('done', onDone);
        job.off('failed', onFailed);
        resolve(ok);
      };
      const onProgress = () => {
        if (job.bytesWritten > 0) finish(true);
      };
      const onDone = () => finish(job.bytesWritten > 0);
      const onFailed = () => finish(false);
      const timer = setTimeout(() => finish(job.bytesWritten > 0), timeoutMs);

      job.on('progress', onProgress);
      job.once('done', onDone);
      job.once('failed', onFailed);
    });
  }

  attachViewer(job: SharedTranscodeJob): () => void {
    job.activeViewers += 1;
    job.lastActivityAt = Date.now();
    if (job.idleAbortTimer) {
      clearTimeout(job.idleAbortTimer);
      job.idleAbortTimer = null;
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;
      job.activeViewers = Math.max(0, job.activeViewers - 1);
      job.lastActivityAt = Date.now();
      if (job.activeViewers === 0 && job.state === 'running' && !job.idleAbortTimer) {
        job.idleAbortTimer = setTimeout(() => {
          job.idleAbortTimer = null;
          if (job.activeViewers === 0 && job.state === 'running') {
            this.abortJob(job, 'Aborted idle transcode job with 0 viewers');
          }
        }, this.idleAbortGraceMs);
        job.idleAbortTimer.unref();
      }
    };
  }

  cleanupForHash(infoHash: string): void {
    for (const [key, job] of [...this.jobs.entries()]) {
      if (job.infoHash !== infoHash) continue;
      if (job.state === 'running') {
        this.abortJob(job, 'Torrent removed');
      } else {
        this.jobs.delete(key);
        try {
          fs.rmSync(job.filePath, { force: true });
        } catch {
          // ignore
        }
      }
    }
  }

  cleanupAll(): void {
    for (const job of [...this.jobs.values()]) {
      if (job.state === 'running') {
        this.abortJob(job, 'Server shutting down');
      }
    }
    this.jobs.clear();
    try {
      fs.rmSync(this.transcodeDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }

  private abortJob(job: SharedTranscodeJob, reason: string): void {
    if (job.activityPulse) {
      clearInterval(job.activityPulse);
      job.activityPulse = null;
    }
    if (job.idleAbortTimer) {
      clearTimeout(job.idleAbortTimer);
      job.idleAbortTimer = null;
    }
    job.state = 'failed';
    job.errorMessage = reason;
    if (job.proc && !job.proc.killed) {
      try {
        job.proc.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
    job.proc = null;
    this.jobs.delete(job.key);
    try {
      fs.rmSync(job.filePath, { force: true });
    } catch {
      // ignore
    }
    job.emit('failed', new Error(reason));
  }
}

import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Request, Response } from 'express';
import type { EspnHighlightClip } from './fixtures.js';

export interface MergedHighlightChapter {
  id: string;
  headline: string;
  startSeconds: number;
  duration: number;
  thumbnail: string | null;
}

export interface MergedHighlightsResult {
  filePath: string;
  totalDuration: number;
  chapters: MergedHighlightChapter[];
  clipCount: number;
  clipKey: string;
}

interface ClipProbe {
  duration: number;
  videoCodec: string | null;
  width: number | null;
  height: number | null;
  audioCodec: string | null;
  sampleRate: string | null;
  channels: number | null;
}

const HIGHLIGHTS_CACHE_DIR = path.join(os.tmpdir(), 'arvlflix-highlights');
const MAX_CLIPS_TO_MERGE = 12;
const MAX_CACHED_MERGES = 12;
const CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000;

const completedCache = new Map<string, MergedHighlightsResult & { cachedAt: number }>();
const inFlight = new Map<string, Promise<MergedHighlightsResult>>();

function pruneMergedCache(): void {
  const now = Date.now();
  for (const [slug, entry] of completedCache.entries()) {
    if (now - entry.cachedAt > CACHE_MAX_AGE_MS) {
      completedCache.delete(slug);
      void fs.promises.rm(entry.filePath, { force: true }).catch(() => {});
    }
  }
  while (completedCache.size > MAX_CACHED_MERGES) {
    const oldestKey = completedCache.keys().next().value;
    if (!oldestKey) break;
    const entry = completedCache.get(oldestKey);
    completedCache.delete(oldestKey);
    if (entry) {
      void fs.promises.rm(entry.filePath, { force: true }).catch(() => {});
    }
  }
}

function safeSlug(slug: string): string {
  return slug.replace(/[^a-z0-9_-]/gi, '_').slice(0, 100) || 'highlights';
}

function runExecFile(
  bin: string,
  args: string[],
  timeoutMs = 120_000
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(
      bin,
      args,
      { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error(`${bin} failed: ${err.message}\n${stderr}`));
          return;
        }
        resolve({ stdout, stderr });
      }
    );
  });
}

async function probeClip(filePath: string, fallbackDuration: number): Promise<ClipProbe> {
  try {
    const { stdout } = await runExecFile(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration:stream=codec_type,codec_name,width,height,sample_rate,channels',
        '-of',
        'json',
        filePath,
      ],
      15_000
    );
    const parsed = JSON.parse(stdout) as {
      format?: { duration?: string };
      streams?: Array<{
        codec_type?: string;
        codec_name?: string;
        width?: number;
        height?: number;
        sample_rate?: string;
        channels?: number;
      }>;
    };
    const vStream = parsed.streams?.find((s) => s.codec_type === 'video');
    const aStream = parsed.streams?.find((s) => s.codec_type === 'audio');
    const parsedDuration = Number(parsed.format?.duration);
    return {
      duration:
        Number.isFinite(parsedDuration) && parsedDuration > 0
          ? parsedDuration
          : fallbackDuration,
      videoCodec: vStream?.codec_name ?? null,
      width: typeof vStream?.width === 'number' ? vStream.width : null,
      height: typeof vStream?.height === 'number' ? vStream.height : null,
      audioCodec: aStream?.codec_name ?? null,
      sampleRate: aStream?.sample_rate ?? null,
      channels: typeof aStream?.channels === 'number' ? aStream.channels : null,
    };
  } catch {
    return {
      duration: fallbackDuration,
      videoCodec: null,
      width: null,
      height: null,
      audioCodec: null,
      sampleRate: null,
      channels: null,
    };
  }
}

async function downloadClip(url: string, destPath: string): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(45_000) });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1024) return false;
    await fs.promises.writeFile(destPath, buf);
    return true;
  } catch {
    return false;
  }
}

function allProbesCompatible(probes: ClipProbe[]): boolean {
  if (probes.length <= 1) return true;
  const first = probes[0];
  if (!first.videoCodec || !first.width || !first.height || !first.audioCodec) {
    return false;
  }
  return probes.every(
    (p) =>
      p.videoCodec === first.videoCodec &&
      p.width === first.width &&
      p.height === first.height &&
      p.audioCodec === first.audioCodec &&
      p.sampleRate === first.sampleRate &&
      p.channels === first.channels
  );
}

async function buildMergedHighlights(
  slug: string,
  clips: EspnHighlightClip[],
  clipKey: string
): Promise<MergedHighlightsResult> {
  await fs.promises.mkdir(HIGHLIGHTS_CACHE_DIR, { recursive: true });
  const baseName = safeSlug(slug);
  const keyHash = crypto.createHash('sha1').update(clipKey).digest('hex').slice(0, 10);
  const finalPath = path.join(HIGHLIGHTS_CACHE_DIR, `${baseName}-${keyHash}.mp4`);
  const tmpOutputPath = path.join(
    HIGHLIGHTS_CACHE_DIR,
    `${baseName}-${keyHash}.${Date.now()}.tmp.mp4`
  );
  const workDir = path.join(
    HIGHLIGHTS_CACHE_DIR,
    `${baseName}-work-${Date.now()}`
  );
  await fs.promises.mkdir(workDir, { recursive: true });

  try {
    const selectedClips = clips.slice(0, MAX_CLIPS_TO_MERGE);

    // Download clips in parallel batches of 6
    const downloaded: Array<{
      clip: EspnHighlightClip;
      localPath: string;
    }> = [];

    const batchSize = 6;
    for (let i = 0; i < selectedClips.length; i += batchSize) {
      const batch = selectedClips.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map(async (clip, offset) => {
          const idx = i + offset;
          const localPath = path.join(
            workDir,
            `clip-${String(idx).padStart(2, '0')}.mp4`
          );
          const ok = await downloadClip(clip.mp4Url, localPath);
          return ok ? { clip, localPath } : null;
        })
      );
      for (const item of results) {
        if (item) downloaded.push(item);
      }
    }

    if (downloaded.length === 0) {
      throw new Error('Failed to download any highlight clips');
    }

    // Probe durations & stream parameters
    const probes = await Promise.all(
      downloaded.map((d) => probeClip(d.localPath, d.clip.duration ?? 0))
    );

    const chapters: MergedHighlightChapter[] = [];
    let cursor = 0;
    for (let i = 0; i < downloaded.length; i++) {
      const dur = probes[i].duration;
      chapters.push({
        id: downloaded[i].clip.id,
        headline: downloaded[i].clip.headline,
        startSeconds: Math.round(cursor * 10) / 10,
        duration: Math.round(dur * 10) / 10,
        thumbnail: downloaded[i].clip.thumbnail,
      });
      cursor += dur;
    }

    if (downloaded.length === 1) {
      await fs.promises.copyFile(downloaded[0].localPath, tmpOutputPath);
    } else {
      const listPath = path.join(workDir, 'concat.txt');
      const listContent = downloaded
        .map((d) => `file '${d.localPath.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
        .join('\n');
      await fs.promises.writeFile(listPath, listContent, 'utf8');

      let mergedWithCopy = false;
      if (allProbesCompatible(probes)) {
        try {
          await runExecFile(
            'ffmpeg',
            [
              '-y',
              '-f',
              'concat',
              '-safe',
              '0',
              '-i',
              listPath,
              '-c',
              'copy',
              '-movflags',
              '+faststart',
              tmpOutputPath,
            ],
            60_000
          );
          mergedWithCopy = true;
        } catch {
          mergedWithCopy = false;
        }
      }

      if (!mergedWithCopy) {
        // Normalize resolution, fps, and audio across all clips and concat into 1 MP4
        const inputArgs: string[] = [];
        const filterParts: string[] = [];
        const concatInputs: string[] = [];

        downloaded.forEach((d, idx) => {
          inputArgs.push('-i', d.localPath);
          filterParts.push(
            `[${idx}:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v${idx}]`
          );
          filterParts.push(
            `[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a${idx}]`
          );
          concatInputs.push(`[v${idx}][a${idx}]`);
        });

        const filterComplex = `${filterParts.join(';')};${concatInputs.join('')}concat=n=${downloaded.length}:v=1:a=1[outv][outa]`;

        await runExecFile(
          'ffmpeg',
          [
            '-y',
            ...inputArgs,
            '-filter_complex',
            filterComplex,
            '-map',
            '[outv]',
            '-map',
            '[outa]',
            '-c:v',
            'libx264',
            '-preset',
            'ultrafast',
            '-crf',
            '24',
            '-c:a',
            'aac',
            '-b:a',
            '128k',
            '-movflags',
            '+faststart',
            tmpOutputPath,
          ],
          180_000
        );
      }
    }

    await fs.promises.rename(tmpOutputPath, finalPath);

    const prevEntry = completedCache.get(slug);
    if (prevEntry && prevEntry.filePath !== finalPath) {
      void fs.promises.rm(prevEntry.filePath, { force: true }).catch(() => {});
    }

    const result: MergedHighlightsResult = {
      filePath: finalPath,
      totalDuration: Math.round(cursor * 10) / 10,
      chapters,
      clipCount: downloaded.length,
      clipKey,
    };
    completedCache.set(slug, { ...result, cachedAt: Date.now() });
    pruneMergedCache();
    return result;
  } finally {
    await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => {});
    await fs.promises.rm(tmpOutputPath, { force: true }).catch(() => {});
  }
}

export async function ensureMergedHighlights(
  slug: string,
  clips: EspnHighlightClip[]
): Promise<MergedHighlightsResult> {
  const clipKey = clips
    .slice(0, MAX_CLIPS_TO_MERGE)
    .map((c) => c.id)
    .join(',');

  const cached = completedCache.get(slug);
  if (cached && cached.clipKey === clipKey && fs.existsSync(cached.filePath)) {
    return cached;
  }

  const running = inFlight.get(slug);
  if (running) return running;

  const job = buildMergedHighlights(slug, clips, clipKey).finally(() => {
    inFlight.delete(slug);
  });
  inFlight.set(slug, job);
  return job;
}

export function streamMergedFile(
  req: Request,
  res: Response,
  filePath: string
): void {
  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
  } catch {
    res.sendStatus(404);
    return;
  }

  const fileSize = stat.size;
  const range = req.headers.range;

  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=3600');

  const pipeFileStream = (opts?: { start?: number; end?: number }) => {
    const stream = fs.createReadStream(filePath, opts);
    stream.on('error', (err) => {
      if (!req.destroyed && !res.destroyed) {
        console.error('[sports:highlights] read stream error:', err.message);
        if (!res.headersSent) res.sendStatus(500);
        else res.end();
      }
    });
    req.on('close', () => stream.destroy());
    stream.pipe(res);
  };

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
      return;
    }

    let start: number;
    let end: number;
    if (!match[1] && match[2]) {
      const suffixLength = Number.parseInt(match[2], 10);
      if (Number.isNaN(suffixLength) || suffixLength <= 0) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      start = Math.max(0, fileSize - suffixLength);
      end = fileSize - 1;
    } else {
      start = Number.parseInt(match[1], 10);
      end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
    }

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
      return;
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    res.setHeader('Content-Length', String(end - start + 1));
    pipeFileStream({ start, end });
    return;
  }

  res.status(200);
  res.setHeader('Content-Length', String(fileSize));
  pipeFileStream();
}

// backend/server.ts
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import WebTorrent, { type Torrent, type TorrentFile } from 'webtorrent';

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const client = new WebTorrent({
  maxConns: 100,
});

const VIDEO_EXTENSIONS = /\.(mp4|mkv|webm|mov|avi|m4v)$/i;
const MAX_CHUNK_SIZE = 4 * 1024 * 1024; // 4 MB per open-ended range chunk for faster startup & seeking

const DEFAULT_TRACKERS: string[] = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://tracker.bittor.pw:1337/announce',
  'udp://public.popcorn-tracker.org:6969/announce',
  'udp://tracker.dler.org:6969/announce',
  'udp://exodus.desync.com:6969/announce',
  'udp://open.demonii.com:1337/announce',
  'http://tracker.opentrackr.org:1337/announce',
  'wss://tracker.openwebtorrent.com',
  'wss://tracker.btorrent.xyz',
];

client.on('error', (err: Error) => {
  console.error('WebTorrent client error:', err.message);
});

app.use(cors());
app.use(express.json());

/**
 * Pick the largest video file in a torrent (falling back to the largest file overall).
 */
function getVideoFile(torrent: Torrent): TorrentFile | null {
  if (!torrent?.files?.length) return null;

  const videoFiles = torrent.files.filter((file) => VIDEO_EXTENSIONS.test(file.name));
  const candidates = videoFiles.length > 0 ? videoFiles : torrent.files;

  return candidates.reduce((largest, file) =>
    file.length > largest.length ? file : largest
  );
}

/**
 * Prioritize only the video file and mark its opening + closing pieces (MP4 moov atom) as critical.
 */
function prioritizeVideoForStreaming(torrent: Torrent, videoFile: TorrentFile): void {
  // Deselect every other file so 100% of bandwidth goes to the video
  for (const file of torrent.files) {
    if (file !== videoFile) {
      file.deselect();
    }
  }

  videoFile.select();

  const pieceLength = torrent.pieceLength;
  if (!pieceLength) return;

  const startPiece = Math.floor(videoFile.offset / pieceLength);
  const endPiece = Math.floor((videoFile.offset + videoFile.length - 1) / pieceLength);

  // Prioritize the first ~8 MB (opening frames + header) and last ~2 MB (MP4 moov atom)
  const headPieces = Math.min(endPiece, startPiece + Math.max(4, Math.ceil((8 * 1024 * 1024) / pieceLength)));
  const tailStart = Math.max(startPiece, endPiece - Math.max(1, Math.ceil((2 * 1024 * 1024) / pieceLength)));

  torrent.critical(startPiece, headPieces);
  if (tailStart > headPieces) {
    torrent.critical(tailStart, endPiece);
  }
}

/**
 * Wait for a torrent's metadata to be ready (with a timeout).
 */
function waitForTorrentReady(torrent: Torrent, timeoutMs = 45000): Promise<Torrent> {
  if (torrent.ready && torrent.files.length > 0) {
    return Promise.resolve(torrent);
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for torrent metadata'));
    }, timeoutMs);

    const onReady = () => {
      cleanup();
      resolve(torrent);
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    const cleanup = () => {
      clearTimeout(timer);
      torrent.off('ready', onReady);
      torrent.off('error', onError);
    };

    torrent.once('ready', onReady);
    torrent.once('error', onError);
  });
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', activeTorrents: client.torrents.length });
});

// Live download stats for a torrent
app.get('/api/status/:infoHash', async (req: Request<{ infoHash: string }>, res: Response) => {
  const torrent = await client.get(req.params.infoHash);
  if (!torrent) {
    return res.status(404).json({ error: 'Torrent not found' });
  }

  return res.json({
    infoHash: torrent.infoHash,
    progress: torrent.progress,
    downloadSpeed: torrent.downloadSpeed,
    uploadSpeed: torrent.uploadSpeed,
    numPeers: torrent.numPeers,
    downloaded: torrent.downloaded,
    length: torrent.length,
    done: torrent.done,
  });
});

interface StreamRequestBody {
  magnetLink?: unknown;
}

// API: Add a magnet link and get the HTTP stream URL
app.post('/api/stream', async (req: Request<unknown, unknown, StreamRequestBody>, res: Response) => {
  const { magnetLink } = req.body ?? {};

  if (!magnetLink || typeof magnetLink !== 'string') {
    return res.status(400).json({ error: 'No magnet link provided' });
  }

  let addedHere = false;
  let torrent: Torrent | null = null;

  try {
    torrent = await client.get(magnetLink);

    // Stop other active torrents so all bandwidth goes to the movie the user just clicked
    for (const active of [...client.torrents]) {
      if (active !== torrent) {
        client.remove(active);
      }
    }

    if (!torrent) {
      addedHere = true;
      torrent = client.add(magnetLink, { announce: DEFAULT_TRACKERS });
    }

    await waitForTorrentReady(torrent, 45000);

    const file = getVideoFile(torrent);
    if (!file) {
      return res.status(404).json({ error: 'No playable file found in torrent' });
    }

    prioritizeVideoForStreaming(torrent, file);

    console.log(`Torrent ready: ${file.name} (${torrent.numPeers} peers)`);

    const streamUrl = `http://localhost:${PORT}/api/video/${torrent.infoHash}`;

    return res.json({
      streamUrl,
      infoHash: torrent.infoHash,
      fileName: file.name,
      fileSize: file.length,
      mimeType: file.type,
    });
  } catch (err: unknown) {
    if (addedHere && torrent && !torrent.ready) {
      client.remove(torrent);
    }
    const message = err instanceof Error ? err.message : 'Failed to prepare torrent stream';
    console.error('Error preparing stream:', message);
    return res.status(500).json({ error: message });
  }
});

// API: Stream video bytes with capped HTTP Range chunks for fast startup & seeking
app.get('/api/video/:infoHash', async (req: Request<{ infoHash: string }>, res: Response) => {
  const { infoHash } = req.params;
  const torrent = await client.get(infoHash);

  if (!torrent) {
    return res.status(404).json({ error: 'Torrent not found. Call POST /api/stream first.' });
  }

  const file = getVideoFile(torrent);
  if (!file) {
    return res.status(404).json({ error: 'No playable file found in torrent' });
  }

  const fileSize = file.length;
  const contentType = file.type || 'video/mp4';
  const range = req.headers.range;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }

    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const requestedEnd = match[2]
      ? Math.min(Number.parseInt(match[2], 10), fileSize - 1)
      : Math.min(start + MAX_CHUNK_SIZE - 1, fileSize - 1);

    if (
      Number.isNaN(start) ||
      Number.isNaN(requestedEnd) ||
      start > requestedEnd ||
      start >= fileSize
    ) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }

    // Prioritize the exact pieces needed for this seek/buffer window
    if (torrent.pieceLength) {
      const pStart = Math.floor((file.offset + start) / torrent.pieceLength);
      const pEnd = Math.floor((file.offset + requestedEnd) / torrent.pieceLength);
      torrent.critical(pStart, pEnd);
    }

    const chunkSize = requestedEnd - start + 1;

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${requestedEnd}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });

    const stream = file.createReadStream({ start, end: requestedEnd });
    stream.on('error', (err: Error) => {
      if (req.destroyed || res.destroyed || err.message === 'Writable stream closed') return;
      console.error('Stream error:', err.message);
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    req.on('close', () => stream.destroy());
    stream.pipe(res);
  } else {
    res.writeHead(200, {
      'Accept-Ranges': 'bytes',
      'Content-Length': fileSize,
      'Content-Type': contentType,
    });

    const stream = file.createReadStream();
    stream.on('error', (err: Error) => {
      if (req.destroyed || res.destroyed || err.message === 'Writable stream closed') return;
      console.error('Stream error:', err.message);
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    req.on('close', () => stream.destroy());
    stream.pipe(res);
  }
});

const server = app.listen(PORT, () => {
  console.log(`ArvlFlix Backend running on http://localhost:${PORT}`);
});

function shutdown(): void {
  console.log('Shutting down ArvlFlix backend...');
  server.close(() => {
    client.destroy(() => {
      process.exit(0);
    });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

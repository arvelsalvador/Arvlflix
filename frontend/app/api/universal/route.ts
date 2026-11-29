// frontend/app/api/universal/route.ts
import { NextResponse } from 'next/server';

export interface EmbedServer {
  name: string;
  url: string;
}

// Selected embed servers
const MOVIE_SERVERS: EmbedServer[] = [
  { name: 'VidSrc V2', url: 'https://vidsrc.xyz/embed/movie' },
  { name: 'VidSrc V1', url: 'https://vidsrc.to/embed/movie' },
  { name: 'VidFast', url: 'https://vidfast.io/embed/movie' },
  { name: 'VidBolt', url: 'https://vidbolt.io/embed/movie' },
  { name: 'VidRush', url: 'https://vidrush.xyz/embed/movie' },
  { name: 'VidMoly', url: 'https://vidmoly.to/embed-movie' },
  { name: 'MappleTV', url: 'https://vidsrc.xyz/embed/movie?tmdb=1' },
];

const TV_SERVERS: EmbedServer[] = [
  { name: 'VidSrc TV V2', url: 'https://vidsrc.xyz/embed/tv' },
  { name: 'VidSrc TV V1', url: 'https://vidsrc.to/embed/tv' },
];

function buildServerUrl(serverUrl: string, imdbId: string): string {
  const [base, query] = serverUrl.split('?');
  const path = `${base}/${encodeURIComponent(imdbId)}`;
  return query ? `${path}?${query}` : path;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const imdbId = searchParams.get('id')?.trim();
  const type = searchParams.get('type') === 'tv' ? 'tv' : 'movie';
  const serverParam = searchParams.get('server');

  if (!imdbId) {
    return NextResponse.json({ error: 'Missing IMDB ID' }, { status: 400 });
  }

  const servers = type === 'tv' ? TV_SERVERS : MOVIE_SERVERS;

  // If the user explicitly picked a server index, return that server directly
  if (serverParam !== null && serverParam !== '' && serverParam !== 'auto') {
    const idx = Number.parseInt(serverParam, 10);
    if (!Number.isNaN(idx) && idx >= 0 && idx < servers.length) {
      const picked = servers[idx];
      return NextResponse.json({
        success: true,
        url: buildServerUrl(picked.url, imdbId),
        server: picked.url,
        serverIndex: idx,
        serverName: picked.name,
      });
    }
  }

  // Otherwise, loop through all matching servers to find the first working link
  for (let i = 0; i < servers.length; i++) {
    const entry = servers[i];
    try {
      const url = buildServerUrl(entry.url, imdbId);

      // Check if the server responds within a short timeout
      const response = await fetch(url, {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(4000),
      });

      if (response.ok) {
        return NextResponse.json({
          success: true,
          url,
          server: entry.url,
          serverIndex: i,
          serverName: entry.name,
        });
      }
    } catch {
      // If this server fails or times out, try the next one
      console.error(`Server failed: ${entry.name} (${entry.url})`);
      continue;
    }
  }

  // Fallback to primary server URL if server-side probes were blocked (e.g. Cloudflare)
  const fallback = servers[0];
  return NextResponse.json({
    success: true,
    url: buildServerUrl(fallback.url, imdbId),
    server: fallback.url,
    serverIndex: 0,
    serverName: fallback.name,
    fallback: true,
  });
}

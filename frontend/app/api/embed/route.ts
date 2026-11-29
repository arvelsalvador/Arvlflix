// frontend/app/api/embed/route.ts
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const imdbId = searchParams.get('id'); // You need the IMDB ID

  if (!imdbId) {
    return NextResponse.json({ error: 'Missing IMDB ID' }, { status: 400 });
  }

  // Vidsrc-V2 (Server 28) Endpoint
  // Note: Some servers need 'movie' or 'tv' prefix
  const baseUrl = 'https://vidsrc.xyz/embed/movie';
  const url = `${baseUrl}/${imdbId}`;

  return NextResponse.json({ embedUrl: url });
}

"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { Movie, StreamStats } from "@/types/movie";
import { formatSpeed, getMagnetLink, pickBestTorrent } from "@/lib/torrent";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";

export default function Home() {
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [infoHash, setInfoHash] = useState<string | null>(null);
  const [streamStats, setStreamStats] = useState<StreamStats | null>(null);
  const [currentMovie, setCurrentMovie] = useState<Movie | null>(null);
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if ((streamLoading || streamError || streamUrl) && playerRef.current) {
      playerRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [streamLoading, streamError, streamUrl]);

  // Poll live download speed & peer count while a video is loaded
  useEffect(() => {
    if (!infoHash) return;

    let active = true;

    const fetchStats = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/status/${infoHash}`);
        if (!res.ok || !active) return;
        const data = await res.json();
        if (active) {
          setStreamStats({
            progress: data.progress ?? 0,
            downloadSpeed: data.downloadSpeed ?? 0,
            numPeers: data.numPeers ?? 0,
          });
        }
      } catch {
        // Ignore transient polling errors
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 2000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [infoHash]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setMovies([]);
    setStreamUrl(null);
    setInfoHash(null);
    setStreamStats(null);
    setCurrentMovie(null);
    setStreamError(null);

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();

      if (!res.ok || !Array.isArray(data)) {
        setError(data?.error || "Failed to fetch movies.");
        return;
      }

      setMovies(data);
    } catch {
      setError("Network error while searching for movies.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelStream = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreamLoading(false);
    setStreamError("Stream loading cancelled.");
  };

  const handlePlay = async (movie: Movie) => {
    const primaryTorrent = pickBestTorrent(movie.torrents);
    if (!primaryTorrent) {
      setStreamError("No torrent available for this movie.");
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setCurrentMovie(movie);
    setStreamUrl(null);
    setInfoHash(null);
    setStreamStats(null);
    setStreamError(null);
    setStreamLoading(true);

    try {
      const magnetLink = getMagnetLink(movie, primaryTorrent);
      const res = await fetch(`${BACKEND_URL}/api/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ magnetLink }),
        signal: controller.signal,
      });

      const data = await res.json();

      if (!res.ok || !data?.streamUrl) {
        setStreamError(data?.error || "Failed to start video stream.");
        return;
      }

      setStreamUrl(data.streamUrl);
      setInfoHash(data.infoHash ?? null);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setStreamError(
        "Could not connect to streaming backend. Make sure backend/src/server.ts is running on port 3001."
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setStreamLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <h1 className="text-4xl font-bold mb-8">ArvlFlix</h1>

      <form onSubmit={handleSearch} className="flex gap-4 mb-12">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for a movie..."
          className="px-4 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500 flex-1"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2 bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {loading && <p className="text-gray-400">Searching...</p>}
      {error && <p className="text-red-400 mb-6">{error}</p>}

      {/* Video Player */}
      {(streamLoading || streamError || streamUrl) && (
        <div ref={playerRef} className="mb-12">
          {currentMovie && (
            <h2 className="text-2xl font-bold mb-4">
              Now Playing: {currentMovie.title_english}
            </h2>
          )}
          {streamLoading && (
            <div className="flex items-center gap-4 mb-4">
              <p className="text-blue-400">
                Connecting to peers and preparing stream...
              </p>
              <button
                type="button"
                onClick={handleCancelStream}
                className="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
          {streamError && <p className="text-red-400 mb-4">{streamError}</p>}
          {streamUrl && (
            <div className="max-w-4xl mx-auto">
              <video
                key={streamUrl}
                controls
                autoPlay
                preload="auto"
                src={streamUrl}
                className="w-full aspect-video bg-black rounded"
              />
              {streamStats && (
                <div className="flex items-center justify-between text-xs text-gray-400 mt-2 px-1">
                  <span>
                    Speed: {formatSpeed(streamStats.downloadSpeed)} &middot;{" "}
                    {streamStats.numPeers} peer
                    {streamStats.numPeers === 1 ? "" : "s"}
                  </span>
                  <span>
                    Downloaded: {(streamStats.progress * 100).toFixed(1)}%
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Movie Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {movies.map((movie) => {
          const primaryTorrent = pickBestTorrent(movie.torrents);
          const isLoadingThis =
            streamLoading && currentMovie?.id === movie.id;

          return (
            <div
              key={movie.id}
              className="bg-gray-800 rounded overflow-hidden shadow-lg flex flex-col"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={movie.large_cover_image}
                alt={movie.title_english}
                className="w-full h-64 object-cover"
              />
              <div className="p-4 flex flex-col flex-1">
                <h2 className="text-xl font-bold">
                  {movie.title_english} ({movie.year})
                </h2>
                <p className="text-sm text-gray-400 mb-2">
                  Rating: {movie.rating}
                </p>
                {primaryTorrent?.quality && (
                  <p className="text-xs text-gray-500 mb-4">
                    {primaryTorrent.quality}
                    {primaryTorrent.size ? ` · ${primaryTorrent.size}` : ""}
                    {typeof primaryTorrent.seeds === "number"
                      ? ` · ${primaryTorrent.seeds} seeds`
                      : ""}
                  </p>
                )}
                {primaryTorrent ? (
                  <button
                    type="button"
                    onClick={() => handlePlay(movie)}
                    disabled={streamLoading}
                    className="block w-full text-center py-2 bg-green-600 rounded hover:bg-green-700 disabled:opacity-50 mt-auto cursor-pointer"
                  >
                    {isLoadingThis ? "Loading Stream..." : "Play Now"}
                  </button>
                ) : (
                  <span className="block w-full text-center py-2 bg-gray-700 text-gray-400 rounded mt-auto">
                    Unavailable
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

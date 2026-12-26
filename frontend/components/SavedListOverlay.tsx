"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMyList } from "@/lib/myList";
import { resolveMovieResolutionSources } from "@/lib/mediaQuality";
import ResolutionBadge from "@/components/ResolutionBadge";
import type { Movie } from "@/types/movie";

interface SavedListOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SavedListOverlay({
  isOpen,
  onClose,
}: SavedListOverlayProps) {
  if (!isOpen) return null;
  return <SavedListDrawer onClose={onClose} />;
}

function SavedListDrawer({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { myList, toggleMyList } = useMyList();

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const handleOpenMovie = (movie: Movie) => {
    try {
      const key = `arvlflix_movie_${movie.id}`;
      const existingRaw = window.sessionStorage.getItem(key);
      let shouldWrite = true;
      if (existingRaw && !(movie.torrents && movie.torrents.length > 0)) {
        const existing = JSON.parse(existingRaw) as Movie;
        if (existing?.torrents && existing.torrents.length > 0) {
          shouldWrite = false;
        }
      }
      if (shouldWrite) {
        window.sessionStorage.setItem(key, JSON.stringify(movie));
      }
    } catch {
      // Ignore sessionStorage errors
    }
    onClose();
    router.push(`/movie/${movie.id}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      data-tv-focus-scope=""
      aria-label="Saved movies"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close saved list"
        onClick={onClose}
        className="animate-arvl-backdrop-in fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity cursor-pointer"
      />

      {/* Slide-over drawer */}
      <div className="animate-arvl-drawer-in relative z-10 flex h-full w-full max-w-md flex-col border-l-[1.7px] border-[var(--arvl-outline-color)] bg-[#080d1e]/95 text-white shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between border-b-[1.7px] border-[var(--arvl-outline-color)] px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <svg
              className="h-4 w-4 sm:h-5 sm:w-5 text-[#4F8BFF]"
              viewBox="0 0 24 24"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
            <h2 className="font-[family-name:var(--font-poppins)] text-base sm:text-lg font-bold tracking-tight text-white">
              Saved Movies
            </h2>
            <span className="rounded-full bg-[#3568FF]/20 px-2 py-0.5 text-[11px] sm:text-xs font-semibold text-[#9AB8FF]">
              {myList.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved movies"
            className="rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {myList.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.04] text-slate-400">
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <p className="mt-4 text-sm font-semibold text-white">
                No saved movies yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Click the bookmark icon on any movie card to save it here for
                quick access.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {myList.map((movie) => {
                const poster =
                  movie.medium_cover_image || movie.large_cover_image;
                return (
                  <li
                    key={movie.id}
                    className="group flex items-center gap-3 rounded-[var(--arvl-radius-md)] bg-white/[0.04] p-2.5 transition hover:bg-white/[0.07]"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenMovie(movie)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      <div className="relative h-16 w-11 shrink-0 overflow-hidden rounded-[var(--arvl-radius-xs)] bg-slate-900">
                        {poster ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={poster}
                            alt={movie.title}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-slate-500">
                            N/A
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white group-hover:text-[#7BA6FF]">
                          {movie.title}
                        </p>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                          {(() => {
                            const savedSources = resolveMovieResolutionSources(movie);
                            return (
                              <ResolutionBadge
                                torrentQuality={savedSources.torrent}
                                embeddedQuality={savedSources.embedded}
                                size="xs"
                              />
                            );
                          })()}
                          {movie.year ? <span className="tabular-nums">{movie.year}</span> : null}
                          {movie.rating ? (
                            <span className="text-amber-400">
                              ★ {movie.rating.toFixed(1)}
                            </span>
                          ) : null}
                        </div>
                        {movie.genres && movie.genres.length > 0 && (
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {movie.genres.slice(0, 3).join(" · ")}
                          </p>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleMyList(movie)}
                      aria-label={`Remove ${movie.title} from saved movies`}
                      title="Remove from saved"
                      className="shrink-0 rounded-[var(--arvl-radius-xs)] p-2 text-slate-400 transition hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                    >
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M18 6 6 18" />
                        <path d="m6 6 12 12" />
                      </svg>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

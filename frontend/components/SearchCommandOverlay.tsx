"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import RatingBadge from "@/components/RatingBadge";
import { consumeModalHistoryEntry } from "@/lib/historyNavigation";
import type { SearchSuggestion } from "@/lib/searchSuggestions";
import { SEARCH_SUGGESTIONS_CONFIG } from "@/lib/searchSuggestionsConfig";

interface SearchCommandOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  historyStateKey?: string;
}

const KIND_BADGE_CLASS: Record<SearchSuggestion["kind"], string> = {
  movie: "bg-white/[0.08] text-slate-300",
  series: "bg-[#3568FF]/25 text-[#9AB5FF]",
  anime: "bg-violet-500/25 text-violet-200",
};

export default function SearchCommandOverlay({
  isOpen,
  onClose,
  historyStateKey,
}: SearchCommandOverlayProps) {
  if (!isOpen) return null;
  return (
    <SearchCommandDialog
      onClose={onClose}
      historyStateKey={historyStateKey}
    />
  );
}

function SearchCommandDialog({
  onClose,
  historyStateKey,
}: {
  onClose: () => void;
  historyStateKey?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestSeqRef = useRef(0);
  const [query, setQuery] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [searchState, setSearchState] = useState<{
    query: string;
    items: SearchSuggestion[];
    error: string | null;
  }>({ query: "", items: [], error: null });
  const [activeIndex, setActiveIndex] = useState(0);

  const trimmedQuery = query.trim();
  const isQueryReady =
    trimmedQuery.length >= SEARCH_SUGGESTIONS_CONFIG.minQueryLength;
  const results =
    isQueryReady && searchState.query === trimmedQuery ? searchState.items : [];
  const error =
    isQueryReady && searchState.query === trimmedQuery ? searchState.error : null;
  const loading = isQueryReady && searchState.query !== trimmedQuery;

  // Auto-focus input and lock body scroll while open
  useEffect(() => {
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Debounced live suggestions from unified movies + series + anime API
  useEffect(() => {
    if (!isQueryReady) return;

    const controller = new AbortController();
    const requestSeq = ++requestSeqRef.current;

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search/suggestions?q=${encodeURIComponent(trimmedQuery)}&limit=${SEARCH_SUGGESTIONS_CONFIG.maxSuggestions}`,
          { signal: controller.signal }
        );

        if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
          return;
        }

        if (!res.ok) {
          const errPayload = await res.json().catch(() => null);
          if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
            return;
          }
          setSearchState({
            query: trimmedQuery,
            items: [],
            error:
              typeof errPayload?.error === "string"
                ? errPayload.error
                : "Could not load search suggestions. Please try again.",
          });
          return;
        }

        const data = await res.json().catch(() => null);
        if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
          return;
        }

        const items: SearchSuggestion[] = Array.isArray(data?.suggestions)
          ? data.suggestions.slice(0, SEARCH_SUGGESTIONS_CONFIG.maxSuggestions)
          : [];

        setSearchState({
          query: trimmedQuery,
          items,
          error: null,
        });
        setActiveIndex(0);
      } catch {
        if (!controller.signal.aborted && requestSeq === requestSeqRef.current) {
          setSearchState({
            query: trimmedQuery,
            items: [],
            error: "Could not load search suggestions. Please try again.",
          });
        }
      }
    }, SEARCH_SUGGESTIONS_CONFIG.debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isQueryReady, trimmedQuery, retryCount]);

  const handleSelect = (item: SearchSuggestion) => {
    const consumedModalEntry = historyStateKey
      ? consumeModalHistoryEntry(historyStateKey)
      : false;
    onClose();
    if (consumedModalEntry) {
      router.replace(item.href);
    } else {
      router.push(item.href);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[activeIndex];
      if (target) handleSelect(target);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-tv-focus-scope=""
      aria-label="Quick search"
      onClick={onClose}
      className="animate-arvl-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-sm px-3 pt-4 sm:px-4 sm:pt-[12vh]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-arvl-popover-in w-full max-w-xl rounded-[var(--arvl-radius-lg)] bg-[#0D1224]/95 border-[1.7px] border-[var(--arvl-outline-color)] shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-2.5 sm:gap-3 px-3.5 py-3 sm:px-4 sm:py-3.5 border-b-[1.7px] border-[var(--arvl-outline-color)]">
          <svg
            className="h-4 w-4 shrink-0 text-[#4F8BFF]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>

          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isQueryReady}
            aria-controls="quick-search-listbox"
            aria-activedescendant={
              results[activeIndex] ? `quick-search-opt-${activeIndex}` : undefined
            }
            data-no-outline="true"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search movies, series and anime..."
            className="w-full bg-transparent text-sm sm:text-base text-white placeholder:text-slate-400 focus:outline-none"
          />

          {loading && (
            <span className="h-4 w-4 shrink-0 rounded-full border-2 border-[#4F8BFF] border-t-transparent animate-spin" />
          )}

          {query && !loading && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="text-xs text-slate-400 hover:text-white px-1.5 py-0.5 rounded hover:bg-white/[0.08] transition cursor-pointer"
            >
              Clear
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-[var(--arvl-radius-xs)] bg-white/[0.06] border-[1.7px] border-[var(--arvl-outline-color)] px-2 py-0.5 text-[10px] font-semibold text-slate-400 hover:text-white transition cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Live Suggestions Body */}
        <div className="max-h-[65dvh] sm:max-h-[60vh] overflow-y-auto p-1.5 sm:p-2">
          {!isQueryReady ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm text-slate-300 font-medium">
                Type at least {SEARCH_SUGGESTIONS_CONFIG.minQueryLength} characters for live suggestions
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Search across movies, TV series and anime instantly
              </p>
            </div>
          ) : loading && results.length === 0 ? (
            <div className="space-y-1.5 p-1" aria-busy="true" aria-label="Loading suggestions">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-14 rounded-[var(--arvl-radius-sm)] arvl-shimmer" />
              ))}
            </div>
          ) : error ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm text-rose-300 font-medium">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setSearchState({ query: "", items: [], error: null });
                  setRetryCount((c) => c + 1);
                }}
                className="mt-3 inline-flex items-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm text-slate-300">
                No results for &ldquo;{trimmedQuery}&rdquo;
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try another title or spelling.
              </p>
            </div>
          ) : (
            <ul id="quick-search-listbox" role="listbox" className="space-y-1">
              {results.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={`${item.kind}-${item.id}`}
                    id={`quick-search-opt-${idx}`}
                    role="option"
                    aria-selected={isActive}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(item)}
                      className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-[var(--arvl-radius-sm)] text-left transition cursor-pointer ${
                        isActive
                          ? "bg-[#3568FF]/20"
                          : "hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="h-12 w-9 shrink-0 rounded-[var(--arvl-radius-tag)] overflow-hidden bg-[#151B30]">
                        {item.poster ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.poster}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-[10px] text-slate-500">
                            ?
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">
                          {item.title}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                          <span
                            className={`px-1.5 py-0.2 rounded-[var(--arvl-radius-tag)] text-[9px] font-bold uppercase tracking-wide ${KIND_BADGE_CLASS[item.kind]}`}
                          >
                            {item.typeLabel}
                          </span>
                          {item.year > 0 && <span>{item.year}</span>}
                          {item.genre && (
                            <span className="truncate">· {item.genre}</span>
                          )}
                        </div>
                      </div>

                      <RatingBadge rating={item.rating} size="sm" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer keyboard hints */}
        <div className="hidden sm:flex items-center justify-between px-4 py-2.5 border-t-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.02] text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded-[var(--arvl-radius-tag)] bg-white/[0.07] text-slate-300 font-sans text-[10px]">
                ↑↓
              </kbd>{" "}
              Navigate
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded-[var(--arvl-radius-tag)] bg-white/[0.07] text-slate-300 font-sans text-[10px]">
                ↵
              </kbd>{" "}
              Open
            </span>
          </div>
          <span>
            <kbd className="px-1.5 py-0.5 rounded-[var(--arvl-radius-tag)] bg-white/[0.07] text-slate-300 font-sans text-[10px]">
              Ctrl K
            </kbd>{" "}
            Quick Search
          </span>
        </div>
      </div>
    </div>
  );
}

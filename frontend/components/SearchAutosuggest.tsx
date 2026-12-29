"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import RatingBadge from "@/components/RatingBadge";
import type { SearchSuggestion } from "@/lib/searchSuggestions";
import { SEARCH_SUGGESTIONS_CONFIG } from "@/lib/searchSuggestionsConfig";

type SearchScope = "all" | "movie" | "series" | "anime";

interface SearchAutosuggestProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onSelect?: (result: SearchSuggestion) => void;
  kind?: SearchScope;
  inputRef?: React.Ref<HTMLInputElement>;
  inputClassName?: string;
  placeholder?: string;
}

const KIND_BADGE_CLASS: Record<SearchSuggestion["kind"], string> = {
  movie: "bg-white/[0.08] text-slate-300",
  series: "bg-[#3568FF]/25 text-[#9AB5FF]",
  anime: "bg-violet-500/25 text-violet-200",
};

export default function SearchAutosuggest({
  value,
  onChange,
  onSubmit,
  onSelect,
  kind = "all",
  inputRef,
  inputClassName,
  placeholder = "Search movies, series and anime...",
}: SearchAutosuggestProps) {
  const id = useId();
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const requestSeqRef = useRef(0);
  const [state, setState] = useState<{
    query: string;
    items: SearchSuggestion[];
    error: string | null;
  }>({ query: "", items: [], error: null });
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);

  const trimmedQuery = value.trim();
  const isQueryReady =
    trimmedQuery.length >= SEARCH_SUGGESTIONS_CONFIG.minQueryLength;
  const visibleSuggestions =
    isQueryReady && state.query === trimmedQuery ? state.items : [];
  const error = isQueryReady && state.query === trimmedQuery ? state.error : null;
  const loading = isQueryReady && state.query !== trimmedQuery;

  useEffect(() => {
    if (!isQueryReady) return;

    const controller = new AbortController();
    const requestSeq = ++requestSeqRef.current;

    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/search/suggestions?q=${encodeURIComponent(trimmedQuery)}&scope=${encodeURIComponent(kind)}&limit=${SEARCH_SUGGESTIONS_CONFIG.maxSuggestions}`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
          return;
        }
        if (!response.ok) {
          setState({
            query: trimmedQuery,
            items: [],
            error: "Could not load suggestions.",
          });
          return;
        }
        const data = await response.json().catch(() => null);
        if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
          return;
        }
        const results: SearchSuggestion[] = Array.isArray(data?.suggestions)
          ? data.suggestions.slice(0, SEARCH_SUGGESTIONS_CONFIG.maxSuggestions)
          : [];
        setState({ query: trimmedQuery, items: results, error: null });
        setActiveIndex(-1);
      } catch {
        if (!controller.signal.aborted && requestSeq === requestSeqRef.current) {
          setState({
            query: trimmedQuery,
            items: [],
            error: "Could not load suggestions.",
          });
        }
      }
    }, SEARCH_SUGGESTIONS_CONFIG.debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isQueryReady, trimmedQuery, kind]);

  const expanded = isOpen && isQueryReady;

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const selectResult = (result: SearchSuggestion) => {
    setIsOpen(false);
    if (onSelect) {
      onSelect(result);
    } else {
      router.push(result.href);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      if (expanded) {
        event.preventDefault();
        setIsOpen(false);
      }
      return;
    }
    if (event.key === "ArrowDown" && visibleSuggestions.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => (index + 1) % visibleSuggestions.length);
      return;
    }
    if (event.key === "ArrowUp" && visibleSuggestions.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) =>
        index <= 0 ? visibleSuggestions.length - 1 : index - 1
      );
      return;
    }
    if (event.key === "Enter") {
      if (expanded && activeIndex >= 0 && visibleSuggestions[activeIndex]) {
        event.preventDefault();
        selectResult(visibleSuggestions[activeIndex]);
      } else {
        event.preventDefault();
        requestSeqRef.current += 1;
        setIsOpen(false);
        onSubmit();
      }
    }
  };

  const listboxId = `${id}-listbox`;

  return (
    <div
      ref={rootRef}
      className={`relative min-w-0 flex-1 ${expanded ? "z-50" : ""}`}
    >
      <input
        type="text"
        ref={inputRef}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listboxId}
        aria-activedescendant={
          activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
        }
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setActiveIndex(-1);
          setIsOpen(true);
        }}
        onFocus={() => {
          if (isQueryReady) setIsOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={
          inputClassName ??
          "min-w-0 w-full h-10 sm:h-[42px] rounded-[var(--arvl-radius-sm)] bg-white/[0.06] border-[1.7px] border-[var(--arvl-outline-color)] px-3 sm:px-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3568FF]"
        }
      />
      {expanded && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-96 overflow-y-auto rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0D1224] p-1.5 shadow-[0_16px_45px_rgba(0,0,0,0.65)]"
        >
          {loading && visibleSuggestions.length === 0 ? (
            <div className="space-y-1.5 p-1" aria-busy="true">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-12 rounded-[var(--arvl-radius-xs)] arvl-shimmer" />
              ))}
            </div>
          ) : error ? (
            <p className="px-3 py-4 text-center text-xs text-rose-300">
              {error}
            </p>
          ) : visibleSuggestions.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-slate-400">
              No results for &ldquo;{trimmedQuery}&rdquo;
            </p>
          ) : (
            <ul>
              {visibleSuggestions.map((result, index) => (
                <li
                  key={`${result.kind}-${result.id}`}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectResult(result)}
                  className={`flex cursor-pointer items-center gap-3 rounded-[var(--arvl-radius-xs)] px-2 py-2 ${
                    index === activeIndex
                      ? "bg-[#3568FF]/20"
                      : "hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="h-12 w-9 shrink-0 overflow-hidden rounded-[var(--arvl-radius-tag)] bg-[#151B30]">
                    {result.poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={result.poster}
                        alt={result.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {result.title}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span
                        className={`px-1.5 py-0.2 rounded-[var(--arvl-radius-tag)] text-[9px] font-bold uppercase tracking-wide ${KIND_BADGE_CLASS[result.kind]}`}
                      >
                        {result.typeLabel}
                      </span>
                      {result.year > 0 && <span>{result.year}</span>}
                      {result.genre && (
                        <span className="truncate">· {result.genre}</span>
                      )}
                    </div>
                  </div>
                  <RatingBadge rating={result.rating} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

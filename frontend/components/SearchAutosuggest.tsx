"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeShow } from "@/types/anime";

type SearchResult = Movie | SeriesShow | AnimeShow;
type SearchKind = "movie" | "series" | "anime";

interface SearchAutosuggestProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onSelect: (result: SearchResult) => void;
  kind?: SearchKind;
  inputRef?: React.Ref<HTMLInputElement>;
  inputClassName?: string;
  placeholder?: string;
}

export default function SearchAutosuggest({
  value,
  onChange,
  onSubmit,
  onSelect,
  kind = "movie",
  inputRef,
  inputClassName,
  placeholder = "Search movies...",
}: SearchAutosuggestProps) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [suggestions, setSuggestions] = useState<SearchResult[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const query = value.trim();
    if (query.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const endpoint = kind === "movie" ? "/api/search" : `/api/${kind}`;
        const response = await fetch(
          `${endpoint}?q=${encodeURIComponent(query)}${kind === "movie" ? "&suggest=1" : "&limit=6"}`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setSuggestions([]);
          setIsOpen(false);
          return;
        }
        const data: unknown = await response.json();
        const results = Array.isArray(data) ? (data as SearchResult[]).slice(0, 6) : [];
        if (controller.signal.aborted) return;
        setSuggestions(results);
        setActiveIndex(-1);
        setIsOpen(results.length > 0);
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
          setIsOpen(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, kind]);

  const visibleSuggestions = value.trim().length >= 2 ? suggestions : [];
  const expanded = isOpen && visibleSuggestions.length > 0;

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const selectResult = (result: SearchResult) => {
    setIsOpen(false);
    onSelect(result);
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
      setActiveIndex((index) => (index <= 0 ? visibleSuggestions.length - 1 : index - 1));
      return;
    }
    if (event.key === "Enter") {
      if (expanded && activeIndex >= 0 && visibleSuggestions[activeIndex]) {
        event.preventDefault();
        selectResult(visibleSuggestions[activeIndex]);
      } else {
        event.preventDefault();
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
        aria-activedescendant={activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => {
          if (suggestions.length > 0) setIsOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={inputClassName ?? "min-w-0 w-full h-10 sm:h-[46px] rounded-[10px] bg-white/[0.06] border border-white/[0.08] px-3 sm:px-4 text-sm sm:text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-[#2F6BFF]/70"}
      />
      {expanded && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`${kind === "anime" ? "Anime" : kind === "series" ? "Series" : "Movie"} suggestions`}
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-80 overflow-y-auto rounded-xl border border-white/[0.12] bg-[#0D1224] p-1.5 shadow-[0_16px_45px_rgba(0,0,0,0.65)]"
        >
          {visibleSuggestions.map((result, index) => {
            const isMovie = kind === "movie";
            const isSeries = kind === "series";
            const title = isMovie
              ? (result as Movie).title_english || (result as Movie).title || "Untitled"
              : isSeries
                ? (result as SeriesShow).name
                : (result as AnimeShow).title;
            const poster = isMovie
              ? (result as Movie).medium_cover_image || (result as Movie).large_cover_image
              : (result as SeriesShow | AnimeShow).poster;
            const genres = result.genres;
            return (
              <li
                key={result.id}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectResult(result)}
                className={`flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 ${
                  index === activeIndex ? "bg-[#2F6BFF]/20" : "hover:bg-white/[0.06]"
                }`}
              >
                <div className="h-12 w-9 shrink-0 overflow-hidden rounded-md bg-[#151B30]">
                  {poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={poster} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">
                    {[result.year > 0 ? result.year : null, genres?.[0]]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

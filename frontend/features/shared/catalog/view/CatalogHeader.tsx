"use client";

import type { FormEvent } from "react";
import SearchAutosuggest from "@/components/SearchAutosuggest";
import type { SearchSuggestion } from "@/lib/searchSuggestions";

export interface CatalogSearchControlsProps {
  searchKind?: "movie" | "series" | "anime";
  searchPlaceholder?: string;
  searchInput: string;
  submittedQuery: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  onSearchExecute: () => void;
  onClearSearch: () => void;
  onSelectSuggestion: (suggestion: SearchSuggestion) => void;
}

export function CatalogSearchControls({
  searchKind = "movie",
  searchPlaceholder,
  searchInput,
  submittedQuery,
  onSearchInputChange,
  onSearchSubmit,
  onSearchExecute,
  onClearSearch,
  onSelectSuggestion,
}: CatalogSearchControlsProps) {
  return (
    <div className="flex w-full items-center gap-2 md:w-auto">
      <form
        onSubmit={onSearchSubmit}
        className="flex flex-1 items-center gap-2 md:w-[380px] lg:w-[420px]"
      >
        <SearchAutosuggest
          kind={searchKind}
          value={searchInput}
          onChange={onSearchInputChange}
          onSubmit={onSearchExecute}
          onSelect={onSelectSuggestion}
          placeholder={searchPlaceholder}
        />
        <button
          type="submit"
          className="h-10 sm:h-[42px] px-3.5 sm:px-4 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] text-sm font-semibold text-white transition cursor-pointer shrink-0"
        >
          Search
        </button>
        {submittedQuery && (
          <button
            type="button"
            onClick={onClearSearch}
            className="h-10 sm:h-[42px] px-2.5 sm:px-3 rounded-[var(--arvl-radius-sm)] bg-white/[0.06] hover:bg-white/[0.12] border-[1.7px] border-[var(--arvl-outline-color)] text-xs sm:text-sm text-slate-300 transition cursor-pointer shrink-0"
          >
            Clear
          </button>
        )}
      </form>
    </div>
  );
}

interface CatalogHeaderProps extends CatalogSearchControlsProps {
  title: string;
  searchTitle: string;
  subtitle: string;
  hideSearch?: boolean;
}

export default function CatalogHeader({
  title,
  searchTitle,
  subtitle,
  hideSearch = false,
  searchKind = "movie",
  searchPlaceholder,
  searchInput,
  submittedQuery,
  onSearchInputChange,
  onSearchSubmit,
  onSearchExecute,
  onClearSearch,
  onSelectSuggestion,
}: CatalogHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 mb-3 sm:mb-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-poppins)] text-[28px] font-black leading-none tracking-tight text-white sm:text-5xl md:text-6xl">
            {submittedQuery ? searchTitle : title}
          </h1>
          <p className="mt-1.5 sm:mt-2.5 text-xs sm:text-sm text-slate-400">
            {submittedQuery ? `Results matching "${submittedQuery}"` : subtitle}
          </p>
        </div>
      </div>

      {!hideSearch && (
        <CatalogSearchControls
          searchKind={searchKind}
          searchPlaceholder={searchPlaceholder}
          searchInput={searchInput}
          submittedQuery={submittedQuery}
          onSearchInputChange={onSearchInputChange}
          onSearchSubmit={onSearchSubmit}
          onSearchExecute={onSearchExecute}
          onClearSearch={onClearSearch}
          onSelectSuggestion={onSelectSuggestion}
        />
      )}
    </div>
  );
}

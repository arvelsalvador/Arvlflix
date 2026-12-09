"use client";

import type { FormEvent } from "react";
import SearchAutosuggest from "@/components/SearchAutosuggest";
import WatchHelpButton, {
  type WatchHelpVariant,
} from "@/components/WatchHelpButton";

interface CatalogHeaderProps<TItem> {
  title: string;
  searchTitle: string;
  subtitle: string;
  searchKind?: "movie" | "series" | "anime";
  helpVariant?: WatchHelpVariant;
  searchPlaceholder?: string;
  searchInput: string;
  submittedQuery: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  onSearchExecute: () => void;
  onClearSearch: () => void;
  onSelectSuggestion: (item: TItem) => void;
}

export default function CatalogHeader<TItem>({
  title,
  searchTitle,
  subtitle,
  searchKind = "movie",
  helpVariant,
  searchPlaceholder,
  searchInput,
  submittedQuery,
  onSearchInputChange,
  onSearchSubmit,
  onSearchExecute,
  onClearSearch,
  onSelectSuggestion,
}: CatalogHeaderProps<TItem>) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 mb-3.5 sm:mb-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-poppins)] text-[28px] font-black leading-none tracking-tight text-white sm:text-5xl md:text-6xl">
            {submittedQuery ? searchTitle : title}
          </h1>
          <p className="mt-1.5 sm:mt-3 text-xs sm:text-sm text-slate-400">
            {submittedQuery ? `Results matching "${submittedQuery}"` : subtitle}
          </p>
        </div>
        {helpVariant && (
          <div className="shrink-0 pt-0.5 md:hidden">
            <WatchHelpButton
              variant={helpVariant}
              className="rounded-full border-white/15 bg-[#0b1630]/60 px-3 py-1.5 text-xs font-semibold backdrop-blur-md"
            />
          </div>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <form
          onSubmit={onSearchSubmit}
          className="flex flex-1 items-center gap-2 md:w-[420px]"
        >
          <SearchAutosuggest
            kind={searchKind}
            value={searchInput}
            onChange={onSearchInputChange}
            onSubmit={onSearchExecute}
            onSelect={(result) => onSelectSuggestion(result as TItem)}
            placeholder={searchPlaceholder}
          />
          <button
            type="submit"
            className="h-10 sm:h-[46px] px-3.5 sm:px-5 rounded-[10px] bg-[#2F6BFF] hover:bg-[#2558DB] text-sm sm:text-base font-semibold text-white transition cursor-pointer shrink-0"
          >
            Search
          </button>
          {submittedQuery && (
            <button
              type="button"
              onClick={onClearSearch}
              className="h-10 sm:h-[46px] px-2.5 sm:px-3 rounded-[10px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs sm:text-sm text-slate-300 transition cursor-pointer shrink-0"
            >
              Clear
            </button>
          )}
        </form>
        {helpVariant && (
          <div className="hidden shrink-0 md:flex">
            <WatchHelpButton
              variant={helpVariant}
              className="h-[46px] rounded-[10px] border-white/12 bg-[#0b1630]/65 px-3.5 text-xs font-semibold backdrop-blur-md"
            />
          </div>
        )}
      </div>
    </div>
  );
}

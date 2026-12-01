"use client";

import type { FormEvent } from "react";
import SearchAutosuggest from "@/components/SearchAutosuggest";

interface CatalogHeaderProps<TItem> {
  title: string;
  searchTitle: string;
  subtitle: string;
  searchKind?: "movie" | "series" | "anime";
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
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="font-[family-name:var(--font-poppins)] text-[30px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
          {submittedQuery ? searchTitle : title}
        </h1>
        <p className="mt-2 text-[13px] text-slate-400 sm:text-sm">
          {submittedQuery ? `Results matching "${submittedQuery}"` : subtitle}
        </p>
      </div>

      <form
        onSubmit={onSearchSubmit}
        className="flex items-center gap-2 md:w-[420px]"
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
          className="h-[46px] px-5 rounded-[10px] bg-[#2F6BFF] hover:bg-[#2558DB] text-base font-semibold text-white transition cursor-pointer"
        >
          Search
        </button>
        {submittedQuery && (
          <button
            type="button"
            onClick={onClearSearch}
            className="h-[46px] px-3 rounded-[10px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-sm text-slate-300 transition cursor-pointer"
          >
            Clear
          </button>
        )}
      </form>
    </div>
  );
}

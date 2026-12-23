"use client";

import { FormEvent, useState } from "react";

interface CatalogSearchFormProps {
  placeholder: string;
  searchQuery: string;
  onSearch: (query: string) => void;
}

export default function CatalogSearchForm({
  placeholder,
  searchQuery,
  onSearch,
}: CatalogSearchFormProps) {
  const [draft, setDraft] = useState({
    syncedQuery: searchQuery,
    value: searchQuery,
  });

  // Automatically stay in sync when searchQuery changes from outside
  const input = draft.syncedQuery === searchQuery ? draft.value : searchQuery;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(input.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <input
        type="text"
        value={input}
        onChange={(e) =>
          setDraft({ syncedQuery: searchQuery, value: e.target.value })
        }
        placeholder={placeholder}
        className="w-48 sm:w-64 rounded-[12px] bg-white/[0.06] border border-white/12 px-4 py-1.5 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2F6BFF]/70"
      />
      <button
        type="submit"
        className="px-4 py-1.5 rounded-[12px] bg-[#2F6BFF] hover:bg-[#2558DB] text-xs font-semibold text-white transition cursor-pointer"
      >
        Search
      </button>
      {searchQuery && (
        <button
          type="button"
          onClick={() => {
            setDraft({ syncedQuery: "", value: "" });
            onSearch("");
          }}
          className="px-3 py-1.5 rounded-[12px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-slate-300 transition cursor-pointer"
        >
          Clear
        </button>
      )}
    </form>
  );
}

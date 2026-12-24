"use client";

import ScrollableFilterRow from "@/components/ScrollableFilterRow";

interface CatalogGenreBarProps<TGenre extends string> {
  genres: readonly TGenre[];
  activeGenre: string;
  isSearchActive: boolean;
  ariaLabel: string;
  onSelectGenre: (genre: TGenre) => void;
}

export default function CatalogGenreBar<TGenre extends string>({
  genres,
  activeGenre,
  isSearchActive,
  ariaLabel,
  onSelectGenre,
}: CatalogGenreBarProps<TGenre>) {
  return (
    <ScrollableFilterRow
      role="tablist"
      ariaLabel={ariaLabel}
      innerClassName="flex flex-nowrap items-center gap-1.5 py-0.5 sm:py-0 sm:flex-wrap sm:overflow-visible sm:gap-2"
    >
      {genres.map((genre) => {
        const active = !isSearchActive && activeGenre === genre;
        return (
          <button
            key={genre}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelectGenre(genre)}
            className={`shrink-0 h-9 px-3.5 sm:h-[42px] sm:px-4 rounded-[var(--arvl-radius-sm)] border-[1.7px] text-[13px] sm:text-[14px] leading-none transition cursor-pointer ${
              active
                ? "border-transparent bg-[#3568FF] text-white font-semibold"
                : "border-[var(--arvl-outline-color)] bg-[#151A2C]/90 text-slate-300 font-medium hover:text-white hover:bg-[#1C2238]"
            }`}
          >
            {genre}
          </button>
        );
      })}
    </ScrollableFilterRow>
  );
}

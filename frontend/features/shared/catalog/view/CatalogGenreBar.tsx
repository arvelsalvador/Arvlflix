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
      className="-mx-3.5 sm:mx-0"
      innerClassName="flex flex-nowrap items-center gap-1.5 px-3.5 py-0.5 sm:px-0 sm:py-0 sm:flex-wrap sm:overflow-visible sm:gap-2.5"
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
            className={`shrink-0 h-8 px-3.5 sm:h-[46px] sm:px-5 rounded-full text-xs sm:text-[15px] leading-none transition cursor-pointer ${
              active
                ? "bg-[#2F6BFF] text-white font-semibold"
                : "bg-[#151A2C]/90 border border-white/[0.08] text-slate-300 font-medium hover:text-white hover:bg-[#1C2238] hover:border-white/20"
            }`}
          >
            {genre}
          </button>
        );
      })}
    </ScrollableFilterRow>
  );
}

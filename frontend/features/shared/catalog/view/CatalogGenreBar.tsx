"use client";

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
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-2.5"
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
            className={`h-[46px] px-5 rounded-full text-[15px] leading-none transition cursor-pointer ${
              active
                ? "bg-[#2F6BFF] text-white font-semibold"
                : "bg-[#151A2C]/90 border border-white/[0.08] text-slate-300 font-medium hover:text-white hover:bg-[#1C2238] hover:border-white/20"
            }`}
          >
            {genre}
          </button>
        );
      })}
    </div>
  );
}

import clsx from "clsx";

interface CatalogPlayDiscProps {
  isLoading?: boolean;
}

export default function CatalogPlayDisc({
  isLoading = false,
}: CatalogPlayDiscProps) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "arvl-play-disc pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out",
        isLoading
          ? "scale-100 opacity-100"
          : "scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100 group-focus-within:scale-100 group-focus-within:opacity-100"
      )}
    >
      {isLoading ? (
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
      ) : (
        <svg className="h-12 w-12 fill-current" viewBox="0 0 24 24">
          <path d="M6 3.6c0-.78.86-1.26 1.53-.86l14.08 8.4a1 1 0 0 1 0 1.72l-14.08 8.4A1 1 0 0 1 6 20.4V3.6z" />
        </svg>
      )}
    </span>
  );
}

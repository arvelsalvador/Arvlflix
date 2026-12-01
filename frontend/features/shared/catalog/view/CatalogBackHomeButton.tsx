interface CatalogBackHomeButtonProps {
  onClick: () => void;
}

export default function CatalogBackHomeButton({
  onClick,
}: CatalogBackHomeButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium bg-white/[0.03] border border-white/15 text-slate-200 hover:bg-white/[0.09] hover:border-white/25 hover:text-white transition cursor-pointer"
    >
      <svg
        className="h-3.5 w-3.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
      Back to Home
    </button>
  );
}
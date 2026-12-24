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
      className="inline-flex items-center justify-center h-10 sm:h-[42px] px-5 sm:px-6 rounded-[var(--arvl-radius-sm)] text-sm sm:text-[15px] font-semibold bg-[#0A1330] border-[1.7px] border-[var(--arvl-outline-color)] text-slate-100 hover:bg-[#3568FF] hover:border-transparent hover:text-white transition cursor-pointer"
    >
      Back to Home
    </button>
  );
}
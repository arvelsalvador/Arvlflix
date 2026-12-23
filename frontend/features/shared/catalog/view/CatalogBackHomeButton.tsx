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
      className="inline-flex items-center justify-center h-10 sm:h-[42px] px-5 sm:px-6 rounded-[12px] text-sm sm:text-[15px] font-semibold bg-[#0A1330] border border-[#1E2D52] text-slate-100 hover:bg-[#2459DB] hover:border-[#6D9BFF] hover:text-white transition cursor-pointer"
    >
      Back to Home
    </button>
  );
}
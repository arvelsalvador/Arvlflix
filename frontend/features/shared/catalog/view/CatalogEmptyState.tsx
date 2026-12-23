"use client";

interface CatalogEmptyStateProps {
  message: string;
  actionLabel?: string;
  actionVariant?: "primary" | "secondary";
  onAction?: () => void;
}

export default function CatalogEmptyState({
  message,
  actionLabel,
  actionVariant = "primary",
  onAction,
}: CatalogEmptyStateProps) {
  const buttonClass =
    actionVariant === "primary"
      ? "mt-5 px-5 py-2 rounded-[12px] bg-[#2F6BFF] hover:bg-[#2558DB] text-white text-sm font-semibold transition cursor-pointer"
      : "mt-4 px-4 py-1.5 rounded-[12px] bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white transition cursor-pointer";

  return (
    <div className="rounded-2xl bg-[#101424]/80 border border-white/[0.08] px-6 py-14 text-center">
      <p
        className={
          actionVariant === "primary"
            ? "text-slate-300 text-sm sm:text-base"
            : "text-slate-300 text-sm"
        }
      >
        {message}
      </p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className={buttonClass}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

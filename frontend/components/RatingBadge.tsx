interface RatingBadgeProps {
  rating?: number | null;
  size?: "sm" | "md";
  className?: string;
}

function getRatingTone(score: number): string {
  if (score >= 7.5) {
    return "bg-emerald-950/75 border-emerald-400/35 text-emerald-300";
  }
  if (score >= 6.0) {
    return "bg-amber-950/70 border-amber-400/35 text-amber-300";
  }
  if (score >= 4.5) {
    return "bg-orange-950/75 border-orange-400/35 text-orange-300";
  }
  return "bg-rose-950/75 border-rose-400/35 text-rose-300";
}

export default function RatingBadge({
  rating,
  size = "sm",
  className = "",
}: RatingBadgeProps) {
  if (typeof rating !== "number" || !Number.isFinite(rating) || rating <= 0) {
    return null;
  }

  const clamped = Math.min(10, Math.max(0, rating));
  const formatted = clamped.toFixed(1);
  const tone = getRatingTone(clamped);
  const sizing =
    size === "md" ? "px-2.5 py-1 text-xs gap-1" : "px-2 py-0.5 text-[10px] gap-0.5";

  return (
    <span
      title={`Rated ${formatted} out of 10`}
      aria-label={`Rated ${formatted} out of 10`}
      className={`inline-flex items-center rounded-full backdrop-blur-md border font-semibold tabular-nums leading-none whitespace-nowrap ${tone} ${sizing} ${className}`}
    >
      <span aria-hidden="true">★</span>
      <span>{formatted}</span>
      <span className="opacity-65 font-medium">/10</span>
    </span>
  );
}

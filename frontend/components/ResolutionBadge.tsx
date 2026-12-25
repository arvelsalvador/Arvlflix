import { parseResolutionTier } from "@/lib/mediaQuality";

interface ResolutionBadgeProps {
  quality?: string | null;
  size?: "xs" | "sm";
  variant?: "inline" | "poster";
  className?: string;
}

export default function ResolutionBadge({
  quality,
  size = "xs",
  variant = "inline",
  className = "",
}: ResolutionBadgeProps) {
  const tier = parseResolutionTier(quality);
  if (!tier) return null;

  const tone =
    variant === "poster"
      ? "bg-[#0B132B]/90 text-white shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
      : "bg-[#0B132B] text-white";
  const sizing =
    variant === "poster"
      ? size === "sm"
        ? "px-2.5 py-1 text-xs sm:px-3 sm:py-1.5 sm:text-[13px] rounded-[7px] tracking-[0.05em]"
        : "px-2.5 py-1 text-[11px] sm:text-xs rounded-[6px] tracking-[0.05em]"
      : size === "sm"
        ? "px-1.5 py-[3px] text-[10px] rounded-[5px] tracking-[0.04em]"
        : "px-1.5 py-[2px] text-[9px] rounded-[5px] tracking-[0.04em]";

  return (
    <span
      title={`${tier} quality`}
      aria-label={`${tier} quality`}
      className={`inline-flex shrink-0 items-center font-bold uppercase leading-none whitespace-nowrap ${tone} ${sizing} ${className}`}
    >
      {tier}
    </span>
  );
}

import {
  formatDualResolution,
  parseResolutionLabel,
  parseResolutionTier,
} from "@/lib/mediaQuality";

interface ResolutionBadgeProps {
  quality?: string | null;
  torrentQuality?: string | null;
  embeddedQuality?: string | null;
  size?: "xs" | "sm";
  variant?: "inline" | "poster";
  className?: string;
}

export default function ResolutionBadge({
  quality,
  torrentQuality,
  embeddedQuality,
  size = "xs",
  variant = "inline",
  className = "",
}: ResolutionBadgeProps) {
  const hasExplicitSources =
    torrentQuality !== undefined || embeddedQuality !== undefined;

  const torrentTier = hasExplicitSources
    ? parseResolutionTier(torrentQuality)
    : null;
  const embeddedTier = hasExplicitSources
    ? parseResolutionTier(embeddedQuality)
    : null;

  const label = hasExplicitSources
    ? formatDualResolution(torrentTier, embeddedTier)
    : parseResolutionLabel(quality);

  if (!label) return null;

  const dualParts = label.includes("/") ? label.split("/") : null;

  let tooltip: string;
  if (hasExplicitSources) {
    if (torrentTier && embeddedTier) {
      tooltip =
        torrentTier === embeddedTier
          ? `${label} quality (Torrent & Embedded)`
          : `Torrent: ${torrentTier} / Embedded: ${embeddedTier}`;
    } else if (torrentTier) {
      tooltip = `${torrentTier} quality (Torrent)`;
    } else {
      tooltip = `${embeddedTier} quality (Embedded)`;
    }
  } else if (dualParts) {
    tooltip = `Torrent: ${dualParts[0]} / Embedded: ${dualParts[1]}`;
  } else {
    tooltip = `${label} quality`;
  }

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
      title={tooltip}
      aria-label={tooltip}
      className={`inline-flex shrink-0 items-center font-bold uppercase leading-none whitespace-nowrap ${tone} ${sizing} ${className}`}
    >
      {dualParts ? (
        <>
          <span>{dualParts[0]}</span>
          <span aria-hidden="true" className="mx-[1px] text-white/55">
            /
          </span>
          <span>{dualParts[1]}</span>
        </>
      ) : (
        label
      )}
    </span>
  );
}

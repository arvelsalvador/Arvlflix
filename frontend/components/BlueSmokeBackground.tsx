import type { CSSProperties } from "react";

interface BlueSmokeBackgroundProps {
  /** Optional extra classes for positioning or height overrides */
  className?: string;
  /** Fade the smoke out smoothly toward the bottom edge (default: true) */
  fadeBottom?: boolean;
}

interface SmokeBlobConfig {
  id: string;
  animationClass: string;
  positionClass: string;
  style: CSSProperties;
}

const SMOKE_BLOBS: SmokeBlobConfig[] = [
  {
    // Top-left royal blue billow behind the ArvlFlix title
    id: "smoke-top-left",
    animationClass: "arvl-smoke-blob-1",
    positionClass: "-top-[18%] -left-[6%] w-[38%] h-[68%]",
    style: {
      background:
        "radial-gradient(ellipse 68% 54% at 45% 45%, rgba(29, 78, 216, 0.65) 0%, rgba(30, 58, 138, 0.34) 38%, transparent 66%)",
      filter: "blur(58px)",
    },
  },
  {
    // Center-right electric blue plume sweeping behind the portrait
    id: "smoke-center-right",
    animationClass: "arvl-smoke-blob-2",
    positionClass: "-top-[14%] left-[38%] w-[36%] h-[72%]",
    style: {
      background:
        "radial-gradient(ellipse 62% 58% at 50% 45%, rgba(59, 130, 246, 0.62) 0%, rgba(37, 99, 235, 0.32) 38%, transparent 66%)",
      filter: "blur(62px)",
    },
  },
  {
    // Top-right dramatic blue smoke wisp
    id: "smoke-top-right",
    animationClass: "arvl-smoke-blob-3",
    positionClass: "-top-[20%] right-[2%] w-[36%] h-[70%]",
    style: {
      background:
        "radial-gradient(ellipse 58% 66% at 55% 42%, rgba(37, 99, 235, 0.68) 0%, rgba(29, 78, 216, 0.32) 38%, transparent 64%)",
      filter: "blur(56px)",
    },
  },
  {
    // Mid-left deep cobalt undercurrent
    id: "smoke-mid-left",
    animationClass: "arvl-smoke-blob-4",
    positionClass: "top-[10%] left-[14%] w-[34%] h-[62%]",
    style: {
      background:
        "radial-gradient(ellipse 70% 50% at 50% 50%, rgba(30, 58, 138, 0.72) 0%, rgba(29, 78, 216, 0.3) 40%, transparent 66%)",
      filter: "blur(68px)",
    },
  },
  {
    // Upper-center bright atmospheric highlight wisp
    id: "smoke-upper-highlight",
    animationClass: "arvl-smoke-blob-5",
    positionClass: "-top-[10%] left-[22%] w-[30%] h-[54%]",
    style: {
      background:
        "radial-gradient(ellipse 60% 48% at 50% 42%, rgba(59, 130, 246, 0.5) 0%, rgba(37, 99, 235, 0.22) 36%, transparent 62%)",
      filter: "blur(48px)",
    },
  },
  {
    // Right-center crossing plume for dynamic screen-blended billowing
    id: "smoke-right-cross",
    animationClass: "arvl-smoke-blob-6",
    positionClass: "top-[6%] right-[16%] w-[32%] h-[58%]",
    style: {
      background:
        "radial-gradient(ellipse 64% 48% at 50% 48%, rgba(59, 130, 246, 0.46) 0%, rgba(29, 78, 216, 0.24) 38%, transparent 64%)",
      filter: "blur(52px)",
    },
  },
];

/**
 * Animated atmospheric blue smoke background matching the ArvlFlix dark navy palette.
 * Place inside a `relative isolate overflow-hidden` container so `z-[-1]` stays
 * behind foreground content while remaining visible above the page backdrop.
 */
export default function BlueSmokeBackground({
  className = "",
  fadeBottom = true,
}: BlueSmokeBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 -z-[1] overflow-hidden select-none ${className}`}
    >
      {/* Dark navy base (#050b1f) that blends cleanly into the lower canvas */}
      <div
        className="absolute inset-0"
        style={{
          background: fadeBottom
            ? "linear-gradient(to bottom, #050b1f 0%, #050b1f 68%, transparent 100%)"
            : "#050b1f",
        }}
      />

      {/* Drifting blurred radial-gradient smoke blobs, masked to fade out toward the bottom */}
      <div
        className={`absolute inset-0 ${
          fadeBottom
            ? "[mask-image:linear-gradient(to_bottom,black_0%,black_50%,transparent_96%)] [-webkit-mask-image:linear-gradient(to_bottom,black_0%,black_50%,transparent_96%)]"
            : ""
        }`}
      >
        {SMOKE_BLOBS.map((blob) => (
          <div
            key={blob.id}
            className={`arvl-smoke-blob ${blob.animationClass} absolute rounded-full ${blob.positionClass}`}
            style={blob.style}
          />
        ))}
      </div>
    </div>
  );
}

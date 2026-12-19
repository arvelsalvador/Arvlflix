"use client";

interface RatingRingProps {
  rating: number;
  size?: number;
}

export default function RatingRing({ rating, size = 46 }: RatingRingProps) {
  const safeRating = Number.isFinite(rating) && rating > 0 ? Math.min(10, rating) : 0;
  const strokeWidth = 3.2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = safeRating > 0 ? safeRating / 10 : 0.72;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center rounded-full bg-[#09112C]"
      style={{ width: size, height: size }}
      aria-label={safeRating > 0 ? `Rated ${safeRating.toFixed(1)} out of 10` : "Not yet rated"}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1D2A58"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#F5B724"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="absolute text-[13px] font-extrabold tracking-tight text-white">
        {safeRating > 0 ? safeRating.toFixed(1) : "NR"}
      </span>
    </div>
  );
}

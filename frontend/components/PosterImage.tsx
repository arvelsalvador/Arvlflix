"use client";

import { useEffect, useRef, useState } from "react";

interface PosterImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
}

export default function PosterImage({
  src,
  fallbackSrc,
  alt,
  className = "",
}: PosterImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const activeSrc =
    failedSrc === src && fallbackSrc && fallbackSrc !== src ? fallbackSrc : src;

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [activeSrc]);

  return (
    <>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 arvl-shimmer"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={activeSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (activeSrc === src && fallbackSrc && fallbackSrc !== src) {
            setFailedSrc(src);
          } else {
            setLoaded(true);
          }
        }}
        className={`${className} transition-opacity duration-300 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </>
  );
}

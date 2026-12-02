"use client";

import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { resolveBackendUrl } from "@/lib/backend";

export interface LivePlayerProps {
  streamId: string | null;
  title?: string;
  proxyBaseUrl?: string;
  proxyPathPrefix?: "/proxy" | "/api/proxy";
}

type PlayerStatus = "idle" | "loading" | "playing" | "error";

export default function LivePlayer({
  streamId,
  title,
  proxyBaseUrl,
  proxyPathPrefix = "/api/proxy",
}: LivePlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [status, setStatus] = useState<PlayerStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamId) {
      setStatus("idle");
      setErrorMessage(null);
      return;
    }

    const proxyPath = `${proxyPathPrefix}/${encodeURIComponent(streamId)}`;
    const proxyUrl = proxyBaseUrl
      ? `${proxyBaseUrl.replace(/\/$/, "")}${proxyPath}`
      : proxyPath;
    const proxiedUrl = resolveBackendUrl(proxyUrl);
    let cancelled = false;
    let networkRetries = 0;

    setStatus("loading");
    setErrorMessage(null);

    const destroyHls = () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };

    const handlePlaying = () => {
      if (!cancelled) setStatus("playing");
    };

    const handleNativeError = () => {
      if (!cancelled) {
        setStatus("error");
        setErrorMessage("HLS Load Error: Unable to play the live stream.");
      }
    };

    video.addEventListener("playing", handlePlaying);

    if (Hls.isSupported()) {
      destroyHls();

      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
        maxBufferLength: 20,
        liveSyncDurationCount: 3,
      });
      hlsRef.current = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (cancelled) return;
        void video.play().catch(() => {
          // Autoplay with audio may be blocked; user can press play
          if (!cancelled) setStatus("playing");
        });
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (cancelled) return;
        const responseCode = data.response?.code;

        if (responseCode === 404) {
          setStatus("error");
          setErrorMessage(`Stream not found (${streamId}).`);
          destroyHls();
          return;
        }

        if (!data.fatal) return;

        switch (data.type) {
          case Hls.ErrorTypes.NETWORK_ERROR:
            if (networkRetries < 2) {
              networkRetries += 1;
              hls.startLoad();
            } else {
              setStatus("error");
              setErrorMessage(
                `HLS Load Error: ${data.details || "Network error loading manifest."}`
              );
              destroyHls();
            }
            break;
          case Hls.ErrorTypes.MEDIA_ERROR:
            hls.recoverMediaError();
            break;
          default:
            setStatus("error");
            setErrorMessage(
              `HLS Load Error: ${data.details || "Fatal playback error."}`
            );
            destroyHls();
            break;
        }
      });

      hls.loadSource(proxiedUrl);
      hls.attachMedia(video);
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      // Native HLS fallback for Safari / iOS
      video.addEventListener("error", handleNativeError);
      video.src = proxiedUrl;
      void video.play().catch(() => {
        if (!cancelled) setStatus("playing");
      });
    } else {
      setStatus("error");
      setErrorMessage("HLS playback is not supported in this browser.");
    }

    return () => {
      cancelled = true;
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("error", handleNativeError);
      destroyHls();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [streamId, proxyBaseUrl, proxyPathPrefix, retryToken]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black shadow-2xl">
      <video
        ref={videoRef}
        controls
        playsInline
        crossOrigin="anonymous"
        muted
        aria-label={title ? `${title} live player` : "Live sports player"}
        className="h-full w-full bg-black object-contain"
      />

      {/* Top-left live badge */}
      {status === "playing" && (
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full bg-black/70 px-3 py-1 backdrop-blur-sm">
          <span className="size-2 animate-pulse rounded-full bg-red-500" />
          <span className="text-[11px] font-bold tracking-wider text-white uppercase">
            Live
          </span>
          {title && (
            <span className="text-[11px] font-medium text-zinc-300">
              · {title}
            </span>
          )}
        </div>
      )}

      {/* Loading overlay */}
      {status === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/80 backdrop-blur-xs">
          <div className="size-10 animate-spin rounded-full border-2 border-white/15 border-t-accent" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            Connecting to {title || streamId}...
          </p>
        </div>
      )}

      {/* Idle overlay */}
      {status === "idle" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink-2/40 p-6 text-center">
          <p className="text-base font-semibold text-white">
            Select a channel to start watching
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            Streams are proxied securely through the local backend.
          </p>
        </div>
      )}

      {/* Error overlay */}
      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/90 p-6 text-center backdrop-blur-sm">
          <span className="rounded-full border border-red-500/30 bg-red-500/15 px-3 py-1 text-[11px] font-semibold tracking-wider text-red-300 uppercase">
            Playback Error
          </span>
          <p className="mt-3 max-w-md text-sm font-medium text-white">
            {errorMessage || "HLS Load Error"}
          </p>
          <button
            type="button"
            onClick={() => setRetryToken((n) => n + 1)}
            className="mt-4 cursor-pointer rounded-full border border-accent bg-accent px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500"
          >
            Retry Stream
          </button>
        </div>
      )}
    </div>
  );
}

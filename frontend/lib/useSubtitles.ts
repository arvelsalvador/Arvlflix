"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  convertSrtToVtt,
  shiftVttTimestamps,
  type SubtitleTrack,
} from "@/lib/subtitles";
import type { SubtitleSize } from "@/components/SubtitleControls";

const SUBTITLE_SIZE_STORAGE_KEY = "arvlflix_sub_size";
const DEFAULT_SUBTITLE_LANG = "en";

interface UseSubtitlesOptions {
  scopeKey: string;
  imdbCode?: string | null;
  season?: number | null;
  episode?: number | null;
  releaseHint?: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  streamUrl: string | null;
}

export function useSubtitles({
  scopeKey,
  imdbCode,
  season,
  episode,
  releaseHint = "",
  videoRef,
  streamUrl,
}: UseSubtitlesOptions) {
  const [externalState, setExternalState] = useState<{
    scopeKey: string;
    tracks: SubtitleTrack[];
    loaded: boolean;
  }>({ scopeKey: "", tracks: [], loaded: false });

  const [torrentState, setTorrentState] = useState<{
    scopeKey: string;
    tracks: SubtitleTrack[];
  }>({ scopeKey: "", tracks: [] });

  const [localSubtitles, setLocalSubtitles] = useState<SubtitleTrack[]>([]);

  // Scoped manual override so switching titles or episodes resets to English default
  const [manualSelection, setManualSelection] = useState<{
    scopeKey: string;
    trackId: string | null;
  } | null>(null);

  const [offsetState, setOffsetState] = useState<{
    scopeKey: string;
    seconds: number;
  }>({ scopeKey: "", seconds: 0 });

  const [subtitleSize, setSubtitleSize] = useState<SubtitleSize>(() => {
    if (typeof window === "undefined") return "md";
    const saved = window.localStorage.getItem(SUBTITLE_SIZE_STORAGE_KEY);
    return saved === "sm" || saved === "md" || saved === "lg" || saved === "xl"
      ? saved
      : "md";
  });

  const [vttState, setVttState] = useState<{
    requestKey: string;
    blobUrl: string | null;
    error: string | null;
    done: boolean;
  }>({ requestKey: "", blobUrl: null, error: null, done: false });

  const vttCacheRef = useRef<Map<string, string>>(new Map());
  const releaseHintRef = useRef(releaseHint);
  useEffect(() => {
    releaseHintRef.current = releaseHint;
  }, [releaseHint]);

  const trimmedImdb = imdbCode?.trim() || "";
  const canFetchExternal = Boolean(trimmedImdb);

  // Fetch OpenSubtitles v3 tracks when an IMDb ID is available
  useEffect(() => {
    if (!canFetchExternal) return;

    let active = true;
    const controller = new AbortController();

    const params = new URLSearchParams({ imdb: trimmedImdb });
    if (typeof season === "number" && season > 0 && typeof episode === "number" && episode > 0) {
      params.set("season", String(season));
      params.set("episode", String(episode));
    }
    const hint = releaseHintRef.current;
    if (hint) {
      params.set("release", hint);
    }

    fetch(`/api/subtitles?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : { subtitles: [] }))
      .then((data: { subtitles?: SubtitleTrack[] }) => {
        if (!active) return;
        setExternalState({
          scopeKey,
          tracks: Array.isArray(data?.subtitles) ? data.subtitles : [],
          loaded: true,
        });
      })
      .catch(() => {
        if (active) {
          setExternalState({ scopeKey, tracks: [], loaded: true });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [canFetchExternal, trimmedImdb, season, episode, scopeKey]);

  const externalSubtitles = useMemo(
    () => (externalState.scopeKey === scopeKey ? externalState.tracks : []),
    [externalState, scopeKey],
  );

  const torrentSubtitles = useMemo(
    () => (torrentState.scopeKey === scopeKey ? torrentState.tracks : []),
    [torrentState, scopeKey],
  );

  const subtitlesLoadingList =
    canFetchExternal &&
    (externalState.scopeKey !== scopeKey || !externalState.loaded);

  const allSubtitles = useMemo(
    () => [...localSubtitles, ...torrentSubtitles, ...externalSubtitles],
    [localSubtitles, torrentSubtitles, externalSubtitles],
  );

  // Default to English ("en") on every title/episode load; fall back to off (null) if no English track exists.
  const defaultEnglishTrackId = useMemo(() => {
    const pickEnglish = (pool: SubtitleTrack[]) =>
      pool.find((t) => t.lang === DEFAULT_SUBTITLE_LANG);
    const best =
      pickEnglish(torrentSubtitles) ?? pickEnglish(allSubtitles) ?? null;
    return best ? best.id : null;
  }, [torrentSubtitles, allSubtitles]);

  const selectedSubtitleId =
    manualSelection && manualSelection.scopeKey === scopeKey
      ? manualSelection.trackId
      : defaultEnglishTrackId;

  const activeSubtitleTrack = useMemo(
    () => allSubtitles.find((t) => t.id === selectedSubtitleId) ?? null,
    [allSubtitles, selectedSubtitleId],
  );

  const subtitleOffset =
    offsetState.scopeKey === scopeKey ? offsetState.seconds : 0;

  const vttRequestKey = activeSubtitleTrack
    ? `${activeSubtitleTrack.id}@${subtitleOffset}`
    : "";

  // Load selected subtitle VTT (cached in memory) and apply sync offset via Blob URL
  useEffect(() => {
    if (!activeSubtitleTrack || !vttRequestKey) return;

    let cancelled = false;
    let createdBlobUrl: string | null = null;
    const controller = new AbortController();

    const loadTrack = async () => {
      let rawVtt = vttCacheRef.current.get(activeSubtitleTrack.id);

      if (!rawVtt) {
        try {
          const res = await fetch(activeSubtitleTrack.url, {
            signal: controller.signal,
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const text = await res.text();
          rawVtt = convertSrtToVtt(text);
          vttCacheRef.current.set(activeSubtitleTrack.id, rawVtt);
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
          if (!cancelled) {
            setVttState({
              requestKey: vttRequestKey,
              blobUrl: null,
              error:
                "Could not load this subtitle track — try another variant or load a local .srt.",
              done: true,
            });
          }
          return;
        }
      }

      if (cancelled || !rawVtt) return;
      const shifted = shiftVttTimestamps(rawVtt, subtitleOffset);
      const blob = new Blob([shifted], { type: "text/vtt;charset=utf-8" });
      createdBlobUrl = URL.createObjectURL(blob);
      setVttState({
        requestKey: vttRequestKey,
        blobUrl: createdBlobUrl,
        error: null,
        done: true,
      });
    };

    void loadTrack();

    return () => {
      cancelled = true;
      controller.abort();
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [activeSubtitleTrack, subtitleOffset, vttRequestKey]);

  const activeVttUrl =
    vttRequestKey && vttState.requestKey === vttRequestKey
      ? vttState.blobUrl
      : null;

  const subtitleTrackLoading = Boolean(
    vttRequestKey && (vttState.requestKey !== vttRequestKey || !vttState.done),
  );

  const subtitleError =
    vttRequestKey && vttState.requestKey === vttRequestKey
      ? vttState.error
      : null;

  const enableActiveTextTrack = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.textTracks) return;
    for (let i = 0; i < video.textTracks.length; i++) {
      video.textTracks[i].mode = activeVttUrl ? "showing" : "disabled";
    }
  }, [videoRef, activeVttUrl]);

  useEffect(() => {
    enableActiveTextTrack();
  }, [enableActiveTextTrack, streamUrl]);

  const setTorrentSubtitles = useCallback(
    (tracks: SubtitleTrack[]) => {
      setTorrentState({ scopeKey, tracks });
    },
    [scopeKey],
  );

  const handleSelectSubtitle = useCallback(
    (trackId: string | null) => {
      setManualSelection({ scopeKey, trackId });
      setOffsetState({ scopeKey, seconds: 0 });
    },
    [scopeKey],
  );

  const setSubtitleOffset = useCallback(
    (nextOffset: number) => {
      setOffsetState({ scopeKey, seconds: nextOffset });
    },
    [scopeKey],
  );

  const handleChangeSubtitleSize = useCallback(
    (nextSize: SubtitleSize) => {
      setSubtitleSize(nextSize);
      try {
        window.localStorage.setItem(SUBTITLE_SIZE_STORAGE_KEY, nextSize);
      } catch {
        // ignore storage errors
      }
      const video = videoRef.current;
      if (video?.textTracks && activeVttUrl) {
        requestAnimationFrame(() => {
          for (let i = 0; i < video.textTracks.length; i++) {
            if (video.textTracks[i].mode === "showing") {
              video.textTracks[i].mode = "hidden";
              video.textTracks[i].mode = "showing";
            }
          }
        });
      }
    },
    [videoRef, activeVttUrl],
  );

  const handleUploadSubtitle = useCallback(
    async (file: File) => {
      try {
        const rawText = await file.text();
        const vtt = convertSrtToVtt(rawText);
        const id = `local_${Date.now()}`;
        vttCacheRef.current.set(id, vtt);
        const cleanName = file.name.replace(/\.(srt|vtt)$/i, "");
        const track: SubtitleTrack = {
          id,
          lang: "en",
          langLabel: cleanName.slice(0, 18) || "Custom",
          label: cleanName || "Custom Subtitle",
          url: "",
          source: "local",
          releaseName: file.name,
        };
        setLocalSubtitles((prev) => [track, ...prev]);
        setManualSelection({ scopeKey, trackId: id });
        setOffsetState({ scopeKey, seconds: 0 });
      } catch {
        setVttState({
          requestKey: vttRequestKey || "upload_err",
          blobUrl: null,
          error: "Could not read that subtitle file.",
          done: true,
        });
      }
    },
    [scopeKey, vttRequestKey],
  );

  return {
    allSubtitles,
    selectedSubtitleId,
    activeSubtitleTrack,
    activeVttUrl,
    subtitlesLoadingList,
    subtitleTrackLoading,
    subtitleError,
    subtitleOffset,
    subtitleSize,
    enableActiveTextTrack,
    setTorrentSubtitles,
    handleSelectSubtitle,
    setSubtitleOffset,
    handleChangeSubtitleSize,
    handleUploadSubtitle,
  };
}

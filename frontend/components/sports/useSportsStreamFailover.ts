"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SportplusEmbedStream } from "@/lib/sportplus";
import type { StreamProbeResult } from "@/lib/sportsStreamHealth";
import { isHlsStream } from "./sportsUtils";

interface FailoverState {
  key: string;
  activeIndex: number;
  failedIndices: number[];
  failureReasons: Record<number, string>;
  notice: string | null;
  reloadNonce: number;
}

function initialState(key: string): FailoverState {
  return {
    key,
    activeIndex: 0,
    failedIndices: [],
    failureReasons: {},
    notice: null,
    reloadNonce: 0,
  };
}

function findNextUntriedIndex(
  total: number,
  current: number,
  failed: ReadonlySet<number>
): number | null {
  for (let offset = 1; offset <= total; offset++) {
    const candidate = (current + offset) % total;
    if (!failed.has(candidate)) return candidate;
  }
  return null;
}

export function useSportsStreamFailover(
  mirrors: readonly SportplusEmbedStream[],
  selectionKey: string,
  enabled: boolean
) {
  const [rawState, setRawState] = useState<FailoverState>(() =>
    initialState(selectionKey)
  );
  const mirrorsRef = useRef(mirrors);
  useEffect(() => {
    mirrorsRef.current = mirrors;
  }, [mirrors]);

  const state = useMemo(
    () => (rawState.key === selectionKey ? rawState : initialState(selectionKey)),
    [rawState, selectionKey]
  );

  const mirrorSignature = useMemo(
    () => mirrors.map((m) => m.url).join("|"),
    [mirrors]
  );

  // Pre-flight probe HLS streams only so dead .m3u8 feeds are skipped immediately.
  // Third-party iframe embeds are skipped here because server-side fetches lack
  // browser cookies/Referer and often get 403/503 from WAFs even when the iframe plays fine.
  useEffect(() => {
    if (!enabled || mirrors.length === 0) return;

    const hlsList = mirrors
      .filter((m) => isHlsStream(m))
      .map((m) => ({ url: m.url, is_hls: true }));
    if (hlsList.length === 0) return;

    const controller = new AbortController();

    fetch("/api/sports/probe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ streams: hlsList }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { results?: Record<string, StreamProbeResult> } | null) => {
        if (controller.signal.aborted || !payload?.results) return;
        const results = payload.results;
        const currentMirrors = mirrorsRef.current;

        setRawState((prev) => {
          const base = prev.key === selectionKey ? prev : initialState(selectionKey);
          const failedSet = new Set(base.failedIndices);
          const reasons = { ...base.failureReasons };

          currentMirrors.forEach((m, idx) => {
            const probe = results[m.url];
            if (probe && !probe.ok) {
              failedSet.add(idx);
              reasons[idx] = probe.reason || "Stream unavailable";
            }
          });

          let nextActive = base.activeIndex;
          let notice = base.notice;

          if (failedSet.has(nextActive)) {
            const replacement = findNextUntriedIndex(
              currentMirrors.length,
              nextActive,
              failedSet
            );
            if (replacement !== null) {
              const oldLabel =
                currentMirrors[nextActive]?.label || `Server ${nextActive + 1}`;
              const newLabel =
                currentMirrors[replacement]?.label || `Server ${replacement + 1}`;
              nextActive = replacement;
              notice = `${oldLabel} unavailable — switched to ${newLabel}`;
            }
          }

          return {
            ...base,
            activeIndex: nextActive,
            failedIndices: [...failedSet],
            failureReasons: reasons,
            notice,
          };
        });
      })
      .catch(() => {});

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, selectionKey, mirrorSignature]);

  const reportFailure = useCallback(
    (failedIndex: number, reason = "Stream timed out or unavailable") => {
      const currentMirrors = mirrorsRef.current;
      if (currentMirrors.length === 0) return;

      setRawState((prev) => {
        const base = prev.key === selectionKey ? prev : initialState(selectionKey);
        const failedSet = new Set(base.failedIndices);
        failedSet.add(failedIndex);
        const reasons = { ...base.failureReasons, [failedIndex]: reason };

        let nextActive = base.activeIndex;
        let notice = base.notice;

        if (base.activeIndex === failedIndex) {
          const replacement = findNextUntriedIndex(
            currentMirrors.length,
            failedIndex,
            failedSet
          );
          if (replacement !== null) {
            const oldLabel =
              currentMirrors[failedIndex]?.label || `Server ${failedIndex + 1}`;
            const newLabel =
              currentMirrors[replacement]?.label || `Server ${replacement + 1}`;
            nextActive = replacement;
            notice = `${oldLabel} failed — switched to ${newLabel}`;
          } else {
            notice = null;
          }
        }

        return {
          ...base,
          activeIndex: nextActive,
          failedIndices: [...failedSet],
          failureReasons: reasons,
          notice,
        };
      });
    },
    [selectionKey]
  );

  const selectMirror = useCallback(
    (index: number) => {
      setRawState((prev) => {
        const base = prev.key === selectionKey ? prev : initialState(selectionKey);
        const failedIndices = base.failedIndices.filter((i) => i !== index);
        const failureReasons = { ...base.failureReasons };
        delete failureReasons[index];
        return {
          ...base,
          activeIndex: index,
          failedIndices,
          failureReasons,
          notice: null,
          reloadNonce: base.activeIndex === index ? base.reloadNonce + 1 : base.reloadNonce,
        };
      });
    },
    [selectionKey]
  );

  const reloadCurrent = useCallback(() => {
    setRawState((prev) => {
      const base = prev.key === selectionKey ? prev : initialState(selectionKey);
      const failedIndices = base.failedIndices.filter((i) => i !== base.activeIndex);
      const failureReasons = { ...base.failureReasons };
      delete failureReasons[base.activeIndex];
      return {
        ...base,
        failedIndices,
        failureReasons,
        notice: null,
        reloadNonce: base.reloadNonce + 1,
      };
    });
  }, [selectionKey]);

  const retryAll = useCallback(() => {
    setRawState((prev) => {
      const base = prev.key === selectionKey ? prev : initialState(selectionKey);
      return {
        ...base,
        activeIndex: 0,
        failedIndices: [],
        failureReasons: {},
        notice: null,
        reloadNonce: base.reloadNonce + 1,
      };
    });
  }, [selectionKey]);

  const allFailed =
    mirrors.length > 0 && state.failedIndices.length >= mirrors.length;

  return {
    activeIndex: state.activeIndex,
    failedIndices: state.failedIndices,
    failureReasons: state.failureReasons,
    notice: state.notice,
    reloadNonce: state.reloadNonce,
    allFailed,
    reportFailure,
    selectMirror,
    reloadCurrent,
    retryAll,
  };
}

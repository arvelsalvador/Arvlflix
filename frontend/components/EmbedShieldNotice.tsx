"use client";

import { useSyncExternalStore } from "react";

export const EMBED_SANDBOX =
  "allow-scripts allow-same-origin allow-forms allow-presentation";

const POPUP_SHIELD_STORAGE_KEY = "arvlflix_popup_shield";
const POPUP_SHIELD_EVENT = "arvlflix:popup-shield-change";

function subscribePopupShield(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(POPUP_SHIELD_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(POPUP_SHIELD_EVENT, callback);
  };
}

function getPopupShieldSnapshot(): boolean {
  try {
    return window.localStorage.getItem(POPUP_SHIELD_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function usePopupShield() {
  const popupShield = useSyncExternalStore(
    subscribePopupShield,
    getPopupShieldSnapshot,
    () => false
  );

  const togglePopupShield = () => {
    const next = !getPopupShieldSnapshot();
    try {
      window.localStorage.setItem(POPUP_SHIELD_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(POPUP_SHIELD_EVENT));
  };

  return { popupShield, togglePopupShield };
}

interface EmbedShieldNoticeProps {
  popupShield: boolean;
  onTogglePopupShield: () => void;
  adFreeAlternative?: string;
}

export default function EmbedShieldNotice({
  popupShield,
  onTogglePopupShield,
  adFreeAlternative = "Torrent",
}: EmbedShieldNoticeProps) {
  return (
    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-400/20 bg-amber-500/[0.07] px-3.5 py-2 text-xs text-amber-100/90">
      <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
        <svg
          className="h-4 w-4 shrink-0 text-amber-300 mt-0.5 sm:mt-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
        <p className="leading-snug text-[11.5px] text-amber-100/85">
          <strong className="font-semibold text-amber-200">
            External embed:
          </strong>{" "}
          Third-party servers sometimes show ads.{" "}
          {popupShield
            ? "Popup Shield is on — many embed servers block sandboxed iframes; turn it off if the player refuses to load."
            : "Popup Shield is off so embed players can load (turn on to try blocking pop-ups on compatible servers)."}{" "}
          Use <strong className="text-white">{adFreeAlternative}</strong> for
          ad-free playback.
        </p>
      </div>

      <button
        type="button"
        onClick={onTogglePopupShield}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
          popupShield
            ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
            : "border-white/15 bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            popupShield ? "bg-emerald-400" : "bg-slate-400"
          }`}
        />
        <span>Popup Shield: {popupShield ? "On" : "Off"}</span>
      </button>
    </div>
  );
}

"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type WatchHelpVariant = "movie" | "series" | "anime" | "sports";
type HelpLang = "en" | "tl";

interface WatchHelpButtonProps {
  variant: WatchHelpVariant;
  className?: string;
}

type HelpCategory = "all" | "sources" | "controls" | "fixes";

interface HelpItem {
  id: string;
  category: Exclude<HelpCategory, "all">;
  title: string;
  badge?: string;
  badgeTone?: "emerald" | "blue" | "amber" | "purple" | "slate";
  description: string;
  tip?: string;
  icon: ReactNode;
  iconTone: "emerald" | "blue" | "amber" | "purple";
}

const HELP_LANG_STORAGE_KEY = "arvlflix_help_lang";

const VARIANT_LABELS: Record<HelpLang, Record<WatchHelpVariant, string>> = {
  en: {
    movie: "Movies",
    series: "Series",
    anime: "Anime",
    sports: "Live Sports",
  },
  tl: {
    movie: "Pelikula",
    series: "Serye",
    anime: "Anime",
    sports: "Live Sports",
  },
};

const UI_COPY: Record<
  HelpLang,
  {
    modalTitle: string;
    modalSubtitle: string;
    tipLabel: string;
    troubleshootTitle: string;
    troubleshootSports: string;
    troubleshootMedia: string;
    tabsMedia: Array<{ id: HelpCategory; label: string }>;
    tabsSports: Array<{ id: HelpCategory; label: string }>;
  }
> = {
  en: {
    modalTitle: "Playback Guide",
    modalSubtitle: "What each button and server option does",
    tipLabel: "Tip:",
    troubleshootTitle: "Video won't play?",
    troubleshootSports:
      "1) Try another mirror → 2) Switch Player (JW / Clappr) → 3) Toggle Popup Shield Off or use Open in new tab ↗.",
    troubleshootMedia:
      "1) Try a green No-Ads server → 2) Switch to Torrent mode → 3) On backup servers, toggle Popup Shield Off.",
    tabsMedia: [
      { id: "all", label: "All" },
      { id: "sources", label: "Sources & Shield" },
      { id: "controls", label: "Controls" },
    ],
    tabsSports: [
      { id: "all", label: "All" },
      { id: "sources", label: "Mirrors & Shield" },
      { id: "controls", label: "Player" },
      { id: "fixes", label: "Schedule" },
    ],
  },
  tl: {
    modalTitle: "Gabay sa Panonood",
    modalSubtitle: "Paliwanag sa bawat button at server",
    tipLabel: "Tip:",
    troubleshootTitle: "Ayaw mag-play ang video?",
    troubleshootSports:
      "1) Subukan ang ibang mirror → 2) Palitan ang Player (JW / Clappr) → 3) I-Off ang Popup Shield o pindutin ang Open in new tab ↗.",
    troubleshootMedia:
      "1) Piliin ang berdeng No-Ads server → 2) Lumipat sa Torrent mode → 3) Sa backup server, i-Off muna ang Popup Shield.",
    tabsMedia: [
      { id: "all", label: "Lahat" },
      { id: "sources", label: "Sources at Shield" },
      { id: "controls", label: "Mga Control" },
    ],
    tabsSports: [
      { id: "all", label: "Lahat" },
      { id: "sources", label: "Mirrors at Shield" },
      { id: "controls", label: "Player" },
      { id: "fixes", label: "Schedule" },
    ],
  },
};

const ICON_TONE_CLASSES: Record<HelpItem["iconTone"], string> = {
  emerald: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
  blue: "border-[#4F8BFF]/35 bg-[#4F8BFF]/15 text-[#8AB4FF]",
  amber: "border-amber-400/30 bg-amber-500/15 text-amber-300",
  purple: "border-purple-400/30 bg-purple-500/15 text-purple-300",
};

const BADGE_TONE_CLASSES: Record<
  NonNullable<HelpItem["badgeTone"]>,
  string
> = {
  emerald: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
  blue: "border-[#4F8BFF]/30 bg-[#4F8BFF]/15 text-[#8AB4FF]",
  amber: "border-amber-400/30 bg-amber-500/15 text-amber-200",
  purple: "border-purple-400/30 bg-purple-500/15 text-purple-200",
  slate: "border-white/15 bg-white/[0.06] text-slate-300",
};

function getHelpItems(variant: WatchHelpVariant, lang: HelpLang): HelpItem[] {
  const isTl = lang === "tl";

  if (variant === "sports") {
    return [
      {
        id: "mirrors",
        category: "sources",
        title: isTl
          ? "Mga Live Mirror at Ad-Free HLS"
          : "Live Mirrors & Ad-Free HLS",
        badge: isTl ? "Unang Pinipili" : "Auto-Prioritized",
        badgeTone: "emerald",
        description: isTl
          ? "Bawat live na laban ay pwedeng may iba't ibang stream mirror. Awtomatikong inuuna ang mga walang ads na HLS mirror. Kapag nag-buffer o nag-lag, pindutin lang ang ibang mirror sa ibaba ng player."
          : "Each live match can have multiple stream mirrors. Ad-free proxied HLS mirrors are automatically placed first. If a stream buffers or freezes, simply tap another mirror button below the player.",
        tip: isTl
          ? "Mas tipid sa data at mas smooth ang SD mirrors kapag mabagal ang internet."
          : "SD mirrors use less data and can be smoother on slower connections.",
        iconTone: "emerald",
        icon: (
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path d="M8 21h8" />
            <path d="M12 17v4" />
          </svg>
        ),
      },
      {
        id: "shield",
        category: "sources",
        title: "Popup Shield",
        badge: isTl ? "Harang sa Pop-Ups" : "Blocks Pop-Ups",
        badgeTone: "emerald",
        description: isTl
          ? "Pinoprotektahan ka laban sa mga pop-up ads at biglaang paglipat ng tab sa mga external iframe mirror. Panatilihing On hangga't maaari."
          : "Protects you from pop-up ads and unwanted redirects on external iframe mirrors by sandboxing the player. Keep it On whenever possible.",
        tip: isTl
          ? "Kapag ayaw mag-play ng mirror o may sandbox error, i-Off muna ang Popup Shield — kung may magbukas na ad tab, isara lang iyon at bumalik dito."
          : "If an iframe mirror refuses to play or shows a sandbox error, toggle Popup Shield Off — if clicking opens an ad tab, just close that tab and return here.",
        iconTone: "emerald",
        icon: (
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        ),
      },
      {
        id: "engine",
        category: "controls",
        title: isTl
          ? "Player Engine (JW / Clappr) at New Tab"
          : "Player Engine (JW / Clappr) & New Tab",
        badge: isTl ? "Pang-Ayos ng Video" : "Playback Fix",
        badgeTone: "blue",
        description: isTl
          ? "May dalawang player engine (JW at Clappr) ang mga external mirror. Kapag itim lang ang screen o walang tunog, lumipat sa JW o Clappr, o gamitin ang Open in new tab ↗."
          : "External mirrors support two player engines (JW and Clappr). If you see a black screen or hear no audio, switch between JW and Clappr or use Open in new tab ↗.",
        iconTone: "blue",
        icon: (
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" />
          </svg>
        ),
      },
      {
        id: "timing",
        category: "fixes",
        title: isTl
          ? "Oras ng Laban, Highlights at Analytics"
          : "Tip-Off Timing, Highlights & Analytics",
        badge: isTl ? "Iskedyul" : "Schedule",
        badgeTone: "slate",
        description: isTl
          ? "Kusang bumubukas ang live stream 15–30 minuto bago magsimula ang laban. Kapag tapos na ang laro, awtomatikong lalabas ang YouTube highlights at kumpletong Match Analytics sa ibaba."
          : "Live video feeds unlock automatically 15–30 minutes before tip-off. Once a match ends, the player switches to YouTube full-game highlights, and full Match Analytics stay available below.",
        iconTone: "purple",
        icon: (
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 3v18h18" />
            <path d="M18 17V9" />
            <path d="M13 17V5" />
            <path d="M8 17v-3" />
          </svg>
        ),
      },
    ];
  }

  const isEpisodic = variant === "series" || variant === "anime";

  return [
    {
      id: "shield",
      category: "sources",
      title: "Popup Shield",
      badge: isTl ? "Harang sa Ads" : "Blocks Ads & Redirects",
      badgeTone: "emerald",
      description: isTl
        ? "Hinaharang nito ang mga pop-up ads at biglaang paglipat ng tab sa mga Embed server. Ang berdeng No-Ads main servers ay gumagana nang maayos kahit naka-On ang Popup Shield."
        : "Blocks pop-up ads and forced redirects inside Embed players. Green No-Ads main servers work smoothly with Popup Shield On.",
      tip: isTl
        ? "Kapag may sandbox error o ayaw mag-play ng backup server, i-Off muna ang Popup Shield (isara lang ang lalabas na ad tab), o lumipat sa berdeng No-Ads server o Torrent."
        : "If a backup server shows a sandbox error or won't start, turn Popup Shield Off (just close any ad tab that opens), or switch to a green No-Ads server or Torrent.",
      iconTone: "emerald",
      icon: (
        <svg
          className="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      ),
    },
    {
      id: "torrent-vs-embed",
      category: "sources",
      title: "Torrent vs. Embed",
      badge: isTl ? "2 Paraan ng Panonood" : "2 Watch Modes",
      badgeTone: "blue",
      description: isTl
        ? "Mabilis mag-start ang Embed gamit ang mga web server. Ang Torrent naman ay walang ads, malinaw (1080p / 720p / 4K), at may kumpletong kontrol sa subtitles."
        : "Embed starts instantly from external web servers. Torrent streams ad-free directly through peers in high quality (1080p / 720p / 4K) with full subtitle controls.",
      tip: isTl
        ? "Sa Torrent mode, mas maraming seeds = mas mabilis mag-load at mas smooth i-forward."
        : "In Torrent mode, higher seed count = faster startup and smoother seeking.",
      iconTone: "blue",
      icon: (
        <svg
          className="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M16 3h5v5" />
          <path d="M4 20 21 3" />
          <path d="M21 16v5h-5" />
          <path d="M15 15 21 21" />
          <path d="M4 4l5 5" />
        </svg>
      ),
    },
    {
      id: "servers",
      category: "sources",
      title: isTl ? "Mga Server at Kalidad (Quality)" : "Servers & Quality Picker",
      badge: isTl ? "Berde = Walang Ads" : "Green = No-Ads",
      badgeTone: "emerald",
      description: isTl
        ? "Sa Embed mode, ang mga berdeng server (No-Ads) ay malinis na main source, at ang gray ay backup servers. Kapag mabagal o ayaw mag-load ng isa, pumili lang ng ibang server."
        : "In Embed mode, green-bordered servers (No-Ads) are clean main sources and gray buttons are backup servers. If one server buffers or fails, tap another server button.",
      tip: isTl
        ? "Sa Torrent mode, pwede ka ring pumili ng ibang resolution (hal. 720p o 1080p) kung mabagal mag-buffer."
        : "In Torrent mode, you can also switch resolutions if a high-bitrate file is slow to buffer.",
      iconTone: "emerald",
      icon: (
        <svg
          className="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="4" width="20" height="6" rx="2" />
          <rect x="2" y="14" width="20" height="6" rx="2" />
          <path d="M6 7h.01" />
          <path d="M6 17h.01" />
        </svg>
      ),
    },
    {
      id: "focus",
      category: "controls",
      title: "Focus Mode",
      badge: isTl ? "Cinema View" : "Cinema View",
      badgeTone: "purple",
      description: isTl
        ? "Pinapadilim nito ang paligid ng video player para walang istorbo sa panonood. Pindutin ang Exit Focus o ang Esc key para bumalik sa normal."
        : "Dims everything around the video player so you can watch without distractions. Tap Exit Focus or press the Esc key anytime to return to normal view.",
      iconTone: "purple",
      icon: (
        <svg
          className="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      ),
    },
    {
      id: "autoplay",
      category: "controls",
      title: "Auto Play",
      badge: isTl ? "Awtomatiko" : "Hands-Free",
      badgeTone: "slate",
      description: isTl
        ? isEpisodic
          ? "Kapag naka-On, kusang magpe-play ang video pagkabukas mo ng palabas o kapag lumipat ka ng ibang episode."
          : "Kapag naka-On, kusang magpe-play ang pelikula pagkabukas mo ng page."
        : isEpisodic
          ? "When turned On, playback starts automatically as soon as you open the show or select another episode."
          : "When turned On, playback starts automatically as soon as you open a movie page.",
      iconTone: "blue",
      icon: (
        <svg
          className="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="m10 8 6 4-6 4V8Z" fill="currentColor" />
        </svg>
      ),
    },
    {
      id: "subtitles",
      category: "controls",
      title: "Subtitles (CC)",
      badge: isTl ? "Sync at Upload" : "Sync & Upload",
      badgeTone: "blue",
      description: isTl
        ? "Pumili ng subtitle, i-adjust ang timing kung nauuna o nahuhuli ang text, palakihin o paliitin ang font, o mag-upload ng sariling .srt / .vtt file."
        : "Pick bundled or online subtitles, shift subtitle timing forward/backward if captions are out of sync, adjust text size, or upload your own .srt / .vtt file.",
      tip: isTl
        ? "Gumagana ang custom CC sa Torrent mode; sa Embed mode, gamitin ang sariling CC button sa loob ng video player."
        : "Custom CC controls apply to Torrent playback; Embed servers use their own built-in CC button inside the player.",
      iconTone: "amber",
      icon: (
        <svg
          className="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M7 15h4" />
          <path d="M15 15h2" />
          <path d="M7 11h2" />
          <path d="M13 11h4" />
        </svg>
      ),
    },
  ];
}

function readStoredLang(): HelpLang {
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem(HELP_LANG_STORAGE_KEY) === "tl"
      ? "tl"
      : "en";
  } catch {
    return "en";
  }
}

export default function WatchHelpButton({
  variant,
  className = "",
}: WatchHelpButtonProps) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<HelpCategory>("all");
  const [lang, setLang] = useState<HelpLang>("en");

  const handleSelectLang = (next: HelpLang) => {
    setLang(next);
    try {
      window.localStorage.setItem(HELP_LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const copy = UI_COPY[lang];
  const items = getHelpItems(variant, lang);
  const visibleItems =
    category === "all"
      ? items
      : items.filter((item) => item.category === category);

  const filterTabs =
    variant === "sports" ? copy.tabsSports : copy.tabsMedia;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setLang(readStoredLang());
          setCategory("all");
          setOpen(true);
        }}
        title="How player controls, Popup Shield, and servers work"
        aria-label="Open playback help guide"
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-[#4F8BFF]/55 hover:bg-[#4F8BFF]/15 hover:text-white ${className}`}
      >
        <svg
          className="size-3.5 shrink-0 text-[#7BA8FF]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <path d="M12 17h.01" />
        </svg>
        <span>Help</span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${VARIANT_LABELS[lang][variant]} ${copy.modalTitle}`}
            onClick={() => setOpen(false)}
            className="animate-arvl-backdrop-in fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-3 py-10 backdrop-blur-xs sm:px-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-arvl-popover-in flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#081229]/95 text-white shadow-[0_20px_60px_rgba(0,0,0,0.7)] backdrop-blur-xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2.5 border-b border-white/[0.08] px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-[#4F8BFF]/35 bg-[#4F8BFF]/15 text-[#7BA8FF]">
                    <svg
                      className="size-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                      <path d="M12 17h.01" />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-sm sm:text-base font-bold text-white">
                        {copy.modalTitle}
                      </h2>
                      <span className="rounded-md border border-[#4F8BFF]/25 bg-[#13254d]/80 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#7BA8FF] uppercase">
                        {VARIANT_LABELS[lang][variant]}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-slate-400">
                      {copy.modalSubtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Language Toggle: English / Tagalog */}
                  <div
                    role="group"
                    aria-label="Guide language"
                    className="inline-flex items-center rounded-lg border border-white/12 bg-white/[0.05] p-0.5 text-[11px] font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectLang("en")}
                      aria-pressed={lang === "en"}
                      className={`cursor-pointer rounded-md px-2 py-1 transition ${
                        lang === "en"
                          ? "bg-[#4F8BFF] text-white shadow-[0_0_10px_rgba(79,139,255,0.4)]"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectLang("tl")}
                      aria-pressed={lang === "tl"}
                      className={`cursor-pointer rounded-md px-2 py-1 transition ${
                        lang === "tl"
                          ? "bg-[#4F8BFF] text-white shadow-[0_0_10px_rgba(79,139,255,0.4)]"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      Tagalog
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close playback guide"
                    className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
                  >
                    <svg
                      className="size-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M18 6 6 18" />
                      <path d="m6 6 12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter help topics"
                className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.07] bg-[#060e21]/80 px-4 py-2.5 sm:px-5"
              >
                {filterTabs.map((tab) => {
                  const isActive = category === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setCategory(tab.id)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        isActive
                          ? "bg-[#4F8BFF] text-white shadow-[0_0_12px_rgba(79,139,255,0.4)]"
                          : "border border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Guide Items */}
              <div className="flex-1 space-y-2.5 overflow-y-auto p-4 sm:p-5">
                {visibleItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-white/[0.08] bg-[#0b1733]/75 p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg border ${ICON_TONE_CLASSES[item.iconTone]}`}
                      >
                        {item.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xs sm:text-sm font-bold text-white">
                            {item.title}
                          </h3>
                          {item.badge && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                BADGE_TONE_CLASSES[item.badgeTone ?? "slate"]
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                          {item.description}
                        </p>
                        {item.tip && (
                          <p className="mt-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-[11px] leading-snug text-slate-400">
                            <span className="font-semibold text-slate-200">
                              {copy.tipLabel}
                            </span>{" "}
                            {item.tip}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Troubleshooting Footer */}
              <div className="border-t border-white/[0.08] bg-[#060e21]/90 px-4 py-3 sm:px-5">
                <p className="text-[11px] leading-snug text-slate-300">
                  <span className="font-bold text-amber-300">
                    {copy.troubleshootTitle}
                  </span>{" "}
                  {variant === "sports"
                    ? copy.troubleshootSports
                    : copy.troubleshootMedia}
                </p>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

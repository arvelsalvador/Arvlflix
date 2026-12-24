"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type WatchHelpVariant =
  | "home"
  | "movies-catalog"
  | "series-catalog"
  | "anime-catalog"
  | "movie"
  | "series"
  | "anime"
  | "sports"
  | "sports-hub"
  | "global-fixtures"
  | "watch-mode"
  | "resolution-torrent"
  | "resolution-embed";
export type HelpLang = "en" | "tl";

export const HELP_LANG_STORAGE_KEY = "arvlflix_help_lang";
export const HELP_LANG_CHANGE_EVENT = "arvlflix-help-lang-change";

interface WatchHelpButtonProps {
  variant: WatchHelpVariant;
  className?: string;
  nav?: boolean;
}

type HelpCategory =
  | "all"
  | "sources"
  | "controls"
  | "fixes"
  | "results"
  | "navigation"
  | "watching"
  | "odds"
  | "options"
  | "best-choice";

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

const VARIANT_LABELS: Record<HelpLang, Record<WatchHelpVariant, string>> = {
  en: {
    home: "Home",
    "movies-catalog": "Movies",
    "series-catalog": "Series",
    "anime-catalog": "Anime",
    movie: "Movies",
    series: "Series",
    anime: "Anime",
    sports: "Live Sports",
    "sports-hub": "Sports Hub",
    "global-fixtures": "Global Fixtures",
    "watch-mode": "Watch Mode",
    "resolution-torrent": "Torrent Quality",
    "resolution-embed": "Embed Quality",
  },
  tl: {
    home: "Home",
    "movies-catalog": "Mga Pelikula",
    "series-catalog": "Mga Serye",
    "anime-catalog": "Anime",
    movie: "Pelikula",
    series: "Serye",
    anime: "Anime",
    sports: "Live Sports",
    "sports-hub": "Sports Hub",
    "global-fixtures": "Global Fixtures",
    "watch-mode": "Paraan ng Panonood",
    "resolution-torrent": "Kalidad (Torrent)",
    "resolution-embed": "Kalidad (Embed)",
  },
};

const BUTTON_META: Record<
  WatchHelpVariant,
  { title: string; ariaLabel: string }
> = {
  home: {
    title: "How Low end devices, Saved Movies, Search, and Home sections work",
    ariaLabel: "Open Homepage help guide",
  },
  "movies-catalog": {
    title: "How Movie genres, sorting, ratings, and Saved Movies work",
    ariaLabel: "Open Movies catalog help guide",
  },
  "series-catalog": {
    title: "How Series genres, sorting, Continue Watching, and Auto Next work",
    ariaLabel: "Open Series catalog help guide",
  },
  "anime-catalog": {
    title: "How Anime filters, genres, Sub/Dub servers, and Auto Next work",
    ariaLabel: "Open Anime catalog help guide",
  },
  movie: {
    title: "How player controls and servers work",
    ariaLabel: "Open playback help guide",
  },
  series: {
    title: "How player controls and servers work",
    ariaLabel: "Open playback help guide",
  },
  anime: {
    title: "How player controls and servers work",
    ariaLabel: "Open playback help guide",
  },
  sports: {
    title: "How live mirrors and player controls work",
    ariaLabel: "Open live sports playback help guide",
  },
  "sports-hub": {
    title: "How Live Sports, the Trophy button, stats, and filters work",
    ariaLabel: "Open Live Sports help guide",
  },
  "global-fixtures": {
    title: "How Global Fixtures, live scores, odds, and Match Center work",
    ariaLabel: "Open Global Fixtures help guide",
  },
  "watch-mode": {
    title: "Learn the difference between Torrent and Embed and which is best for you",
    ariaLabel: "Open Torrent vs Embed help guide",
  },
  "resolution-torrent": {
    title: "Learn what each Torrent resolution and seed count means and which to pick",
    ariaLabel: "Open Torrent resolution help guide",
  },
  "resolution-embed": {
    title: "Learn what each Embed resolution means and which is best for your internet",
    ariaLabel: "Open Embed resolution help guide",
  },
};

const UI_COPY: Record<
  HelpLang,
  {
    modalTitle: string;
    modalSubtitle: string;
    tipLabel: string;
    troubleshootTitle: string;
    quickTipTitle: string;
    troubleshootSports: string;
    troubleshootMedia: string;
    quickTipSportsHub: string;
    quickTipGlobalFixtures: string;
    quickTipHome: string;
    quickTipCatalog: string;
    quickTipWatchMode: string;
    quickTipResolutionTorrent: string;
    quickTipResolutionEmbed: string;
    tabsHome: Array<{ id: HelpCategory; label: string }>;
    tabsCatalog: Array<{ id: HelpCategory; label: string }>;
    tabsMedia: Array<{ id: HelpCategory; label: string }>;
    tabsSports: Array<{ id: HelpCategory; label: string }>;
    tabsSportsHub: Array<{ id: HelpCategory; label: string }>;
    tabsGlobalFixtures: Array<{ id: HelpCategory; label: string }>;
    tabsPicker: Array<{ id: HelpCategory; label: string }>;
  }
> = {
  en: {
    modalTitle: "Help",
    modalSubtitle: "Helpdesk for information",
    tipLabel: "Tip:",
    troubleshootTitle: "Video won't play?",
    quickTipTitle: "Quick tip:",
    troubleshootSports:
      "1) Try another mirror → 2) Switch Player (JW / Clappr) → 3) Use Open in new tab ↗.",
    troubleshootMedia:
      "1) Try a green No-Ads server → 2) Try another embed server.",
    quickTipSportsHub:
      "Tap the golden Trophy button (or right sidebar on desktop) for Win/Loss results, or tap any matchup card to watch live or highlights.",
    quickTipGlobalFixtures:
      "Pick Top Live or any sport → toggle the red live pill for active games → tap Watch to open Match Center (scores auto-refresh every 20–30s).",
    quickTipHome:
      "Turn on Low end devices if your phone or browser lags, press Ctrl+K anytime to search everything, or tap the bookmark icon to view your Saved Movies.",
    quickTipCatalog:
      "Combine genre pills with sort filters to find hits faster, or type at least 2 letters in the search bar for instant live suggestions.",
    quickTipWatchMode:
      "Not sure? Pick Torrent for ad-free HD/4K and custom subtitles, or pick Embed if you want instant start on slower internet. You can switch anytime.",
    quickTipResolutionTorrent:
      "720p HD is the safest pick for smooth playback. Only pick 1080p or 4K if you have fast Wi-Fi/fiber and good seed count.",
    quickTipResolutionEmbed:
      "720p HD is recommended for most connections. Pick 480p SD on slow mobile data, or Auto Quality if your signal goes up and down.",
    tabsHome: [
      { id: "all", label: "All" },
      { id: "controls", label: "Top Bar & App" },
      { id: "navigation", label: "Sections & Live" },
    ],
    tabsCatalog: [
      { id: "all", label: "All" },
      { id: "navigation", label: "Filters & Sort" },
      { id: "controls", label: "Tools & Saving" },
    ],
    tabsMedia: [
      { id: "all", label: "All" },
      { id: "sources", label: "Sources" },
      { id: "controls", label: "Controls" },
    ],
    tabsSports: [
      { id: "all", label: "All" },
      { id: "sources", label: "Mirrors" },
      { id: "controls", label: "Player" },
      { id: "fixes", label: "Schedule" },
    ],
    tabsSportsHub: [
      { id: "all", label: "All" },
      { id: "results", label: "Trophy & Stats" },
      { id: "navigation", label: "Filters & Search" },
      { id: "watching", label: "Watching" },
    ],
    tabsGlobalFixtures: [
      { id: "all", label: "All" },
      { id: "navigation", label: "Browse & Filter" },
      { id: "odds", label: "Scores & Odds" },
      { id: "watching", label: "Match Center" },
    ],
    tabsPicker: [
      { id: "all", label: "All" },
      { id: "options", label: "What Each Means" },
      { id: "best-choice", label: "Best Choice For You" },
    ],
  },
  tl: {
    modalTitle: "Help",
    modalSubtitle: "Helpdesk para sa impormasyon",
    tipLabel: "Tip:",
    troubleshootTitle: "Ayaw mag-play ang video?",
    quickTipTitle: "Mabilis na tip:",
    troubleshootSports:
      "1) Subukan ang ibang mirror → 2) Palitan ang Player (JW / Clappr) → 3) Pindutin ang Open in new tab ↗.",
    troubleshootMedia:
      "1) Piliin ang berdeng No-Ads server → 2) Subukan ang ibang embed server.",
    quickTipSportsHub:
      "Pindutin ang gintong Trophy button (o ang kanang sidebar sa desktop) para sa Win/Loss results, o kahit anong laro para manood ng live o highlights.",
    quickTipGlobalFixtures:
      "Piliin ang Top Live o isang sport → pindutin ang pulang live pill para sa mga live na laro → pindutin ang Watch para buksan ang Match Center (kusang nag-a-update bawat 20–30s).",
    quickTipHome:
      "I-on ang Low end devices kung nagla-lag ang phone o browser mo, pindutin ang Ctrl+K para mag-search agad, o ang bookmark icon para makita ang mga naka-save mong movie.",
    quickTipCatalog:
      "Pagsamahin ang genre pills at sort filters para mas mabilis makahanap ng papanoorin, o mag-type ng kahit 2 letra sa search bar para sa mabilisang suggestions.",
    quickTipWatchMode:
      "Hindi sigurado? Piliin ang Torrent para sa walang ads at malinaw na HD/4K, o Embed kung gusto mo ng mabilis na start kahit mabagal ang internet. Pwede kang lumipat anumang oras.",
    quickTipResolutionTorrent:
      "720p HD ang pinaka-safe at smooth sa karamihan ng internet. Pumili lang ng 1080p o 4K kung mabilis ang Wi-Fi/fiber mo at maraming seeds.",
    quickTipResolutionEmbed:
      "720p HD ang inirerekomenda sa karamihan. Piliin ang 480p SD kung mabagal o naka-mobile data, o Auto Quality kung pabago-bago ang signal.",
    tabsHome: [
      { id: "all", label: "Lahat" },
      { id: "controls", label: "Top Bar at App" },
      { id: "navigation", label: "Mga Seksyon" },
    ],
    tabsCatalog: [
      { id: "all", label: "Lahat" },
      { id: "navigation", label: "Filter at Sort" },
      { id: "controls", label: "Tools at Save" },
    ],
    tabsMedia: [
      { id: "all", label: "Lahat" },
      { id: "sources", label: "Mga Source" },
      { id: "controls", label: "Mga Control" },
    ],
    tabsSports: [
      { id: "all", label: "Lahat" },
      { id: "sources", label: "Mga Mirror" },
      { id: "controls", label: "Player" },
      { id: "fixes", label: "Schedule" },
    ],
    tabsSportsHub: [
      { id: "all", label: "Lahat" },
      { id: "results", label: "Trophy at Stats" },
      { id: "navigation", label: "Filter at Search" },
      { id: "watching", label: "Panonood" },
    ],
    tabsGlobalFixtures: [
      { id: "all", label: "Lahat" },
      { id: "navigation", label: "Hanap at Filter" },
      { id: "odds", label: "Score at Odds" },
      { id: "watching", label: "Match Center" },
    ],
    tabsPicker: [
      { id: "all", label: "Lahat" },
      { id: "options", label: "Ano ang Bawat Isa" },
      { id: "best-choice", label: "Pinakamainam sa Iyo" },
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

  if (variant === "home") {
    return [
      {
        id: "low-end-mode",
        category: "controls",
        title: isTl ? "Low end devices (⚡)" : "Low end devices (⚡)",
        badge: isTl ? "Mas Mabilis" : "Performance",
        badgeTone: "blue",
        description: isTl
          ? "Binabawasan nito ang mga background effect, blur, animation, at auto-refresh para maging mas smooth at walang lag sa lumang phone, laptop, o mabagal na browser."
          : "Reduces background smoke, blur effects, animations, and background polling so older phones, laptops, and slower browsers run smoothly without lag.",
        tip: isTl
          ? "I-on ito kung bumabagal ang scroll o umiinit ang phone habang nagba-browse."
          : "Turn this On if scrolling feels choppy or your device heats up while browsing.",
        iconTone: "blue",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
          </svg>
        ),
      },
      {
        id: "saved-movies",
        category: "controls",
        title: isTl ? "Saved Movies (Bookmark Icon)" : "Saved Movies (Bookmark Icon)",
        badge: isTl ? "Watchlist Mo" : "Your Watchlist",
        badgeTone: "purple",
        description: isTl
          ? "Binubuksan ng bookmark icon sa kanang itaas ang listahan ng mga pelikulang naka-save mo para panoorin mamaya. Naka-store ito mismo sa device mo — walang kailangang account."
          : "Tap the bookmark icon in the top-right bar to open your personal Saved Movies watchlist. Everything is saved locally on your device — no sign-up required.",
        tip: isTl
          ? "May asul na numero sa bookmark icon na nagpapakita kung ilan ang naka-save mo."
          : "The blue number badge on the bookmark icon shows how many titles you have saved.",
        iconTone: "purple",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
        ),
      },
      {
        id: "quick-search",
        category: "controls",
        title: isTl ? "Search Bar at Quick Search (Ctrl+K)" : "Search Bar & Quick Search (Ctrl+K)",
        badge: isTl ? "Mabilisang Hanap" : "Instant Search",
        badgeTone: "blue",
        description: isTl
          ? "Mag-type ng kahit 2 letra sa search bar para makakita agad ng live suggestions, o pindutin ang magnifying glass icon (o Ctrl+K) para maghanap sa Movies, Series, at Anime nang sabay."
          : "Type at least 2 letters in the hero search bar for live suggestions, or click the magnifying glass icon (or press Ctrl+K) to search Movies, Series, and Anime together.",
        iconTone: "blue",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        ),
      },
      {
        id: "download-app-btn",
        category: "controls",
        title: isTl ? "Download App" : "Download App",
        badge: isTl ? "Phone / TV" : "Phone / TV",
        badgeTone: "emerald",
        description: isTl
          ? "Sa Android phone, diretsong dina-download ang APK. Sa PC o laptop, nagpapakita ng QR code at link para sa TV app at phone app."
          : "On Android phones, downloads the APK directly. On desktop or laptop, opens QR codes and links for both the TV app and phone app.",
        iconTone: "emerald",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v12" />
            <path d="m7 10 5 5 5-5" />
            <path d="M5 21h14" />
          </svg>
        ),
      },
      {
        id: "brave-browser-home",
        category: "controls",
        title: isTl ? "Brave Browser (Rekomendado)" : "Brave Browser (Recommended)",
        badge: isTl ? "Walang Pop-Up" : "Blocks Ads",
        badgeTone: "amber",
        description: isTl
          ? "Buksan ang ArvlFlix sa Brave Browser para mas mabilis ang performance at awtomatikong maharang ang mga pop-up ads mula sa mga video server."
          : "Open ArvlFlix in Brave Browser to maximize streaming performance and automatically block pop-up ads from external video servers.",
        iconTone: "amber",
        icon: (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src="/icons/brave-logo.webp"
            alt=""
            width={18}
            height={18}
            className="size-4 object-contain"
          />
        ),
      },
      {
        id: "live-sports-bar",
        category: "navigation",
        title: isTl ? "Pulang Live Sports Bar" : "Live Sports Indicator Bar",
        badge: "LIVE",
        badgeTone: "amber",
        description: isTl
          ? "Lumalabas kapag may live na NBA, NFL, o NHL game ngayon. Pindutin ang Watch live → para dumiretso agad sa live sports page."
          : "Appears whenever NBA, NFL, or NHL games are live right now. Tap Watch live → to jump straight to the live streams.",
        iconTone: "amber",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" />
          </svg>
        ),
      },
      {
        id: "continue-watching",
        category: "navigation",
        title: isTl ? "Continue Watching, Top 10 at New Releases" : "Continue Watching, Top 10 & New Releases",
        badge: isTl ? "Auto-Save" : "Auto-Resume",
        badgeTone: "emerald",
        description: isTl
          ? "Kusang tinatandaan ng Continue Watching ang huli mong pinanood (kasama ang Season at Episode sa Series/Anime). Ang New Releases ay nagpapakita lang ng mga bagong movie na may available nang stream."
          : "Continue Watching automatically remembers what you started (including exact Season & Episode for Series/Anime). New Releases only shows newly released movies that are ready to stream.",
        iconTone: "emerald",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l3 2" />
          </svg>
        ),
      },
    ];
  }

  if (
    variant === "movies-catalog" ||
    variant === "series-catalog" ||
    variant === "anime-catalog"
  ) {
    const isAnime = variant === "anime-catalog";
    const isSeries = variant === "series-catalog";
    const kindEn = isAnime ? "anime" : isSeries ? "series" : "movies";
    const kindTl = isAnime ? "anime" : isSeries ? "serye" : "pelikula";

    return [
      {
        id: "catalog-genres",
        category: "navigation",
        title: isTl ? "Genre Filter Pills" : "Genre Filter Pills",
        badge: isTl ? "Pili ng Kategorya" : "Categories",
        badgeTone: "blue",
        description: isTl
          ? `Pumindot ng kahit anong genre (tulad ng Action, Comedy, Fantasy) para makita lang ang mga ${kindTl} sa kategoryang iyon.`
          : `Tap any genre pill (like Action, Comedy, Sci-Fi, or Fantasy) to instantly filter ${kindEn} in that category.`,
        iconTone: "blue",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
          </svg>
        ),
      },
      {
        id: "catalog-sort",
        category: "navigation",
        title: isAnime
          ? isTl
            ? "Mga Anime Filter (Popular, Airing, Movies)"
            : "Anime Filters (Popular, Airing, Movies)"
          : isTl
            ? "Sort Options (Popular, Latest, Top Rated)"
            : "Sort Options (Popular, Latest, Top Rated)",
        badge: isTl ? "Ayos ng Listahan" : "Sorting",
        badgeTone: "emerald",
        description: isAnime
          ? isTl
            ? "Lumipat sa pagitan ng Popular, Currently Airing, Top Rated, at Anime Movies para mabilis makita ang gusto mong panoorin."
            : "Switch between Popular, Currently Airing, Top Rated, and Anime Movies to browse seasonal or all-time favorites."
          : isTl
            ? "Ayusin ang listahan ayon sa Popular, Latest (pinakabagong pwedeng i-stream), Top Rated (7.5+), o Decent Rated (5.0–7.4)."
            : "Sort the catalog by Popular, Latest (newest streamable releases), Top Rated (7.5+ score), or Decent Rated (5.0–7.4).",
        iconTone: "emerald",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18M7 12h10M10 18h4" />
          </svg>
        ),
      },
      {
        id: "catalog-search",
        category: "navigation",
        title: isTl ? "Instant Search at Suggestions" : "Instant Search & Suggestions",
        badge: isTl ? "Live Suggest" : "Autosuggest",
        badgeTone: "blue",
        description: isTl
          ? `Mag-type sa search bar para makita agad ang mga tugmang ${kindTl} bago mo pa pindutin ang Search. Pindutin ang Clear para bumalik sa buong listahan.`
          : `Start typing in the search bar to see matching ${kindEn} instantly before pressing Search. Tap Clear to return to the full catalog.`,
        iconTone: "blue",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        ),
      },
      {
        id: "catalog-low-end-save",
        category: "controls",
        title: isTl
          ? "Low end devices (⚡) at Saved List (🔖)"
          : "Low end devices (⚡) & Saved List (🔖)",
        badge: isTl ? "Top Bar" : "Top Bar",
        badgeTone: "purple",
        description: isTl
          ? "Gamitin ang ⚡ Low end devices sa itaas kung nagla-lag ang browser mo, at pindutin ang bookmark icon (🔖) para buksan ang mga naka-save mong pelikula."
          : "Toggle ⚡ Low end devices in the top bar for smoother scrolling on older devices, and tap the bookmark icon (🔖) anytime to open your Saved list.",
        iconTone: "purple",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
          </svg>
        ),
      },
      {
        id: "catalog-watch-features",
        category: "controls",
        title:
          isSeries || isAnime
            ? isTl
              ? "Auto Next, Multi-Server at Free Download"
              : "Auto Next, Multi-Server & Free Download"
            : isTl
              ? "Multi-Server, Free Download at Tutorial"
              : "Multi-Server, Free Download & Tutorial",
        badge: isTl ? "Sa Loob ng Player" : "Inside Player",
        badgeTone: "amber",
        description:
          isSeries || isAnime
            ? isTl
              ? "Pag-click ng kahit anong title, may Auto Next para kusang lumipat sa susunod na episode, maraming server (Multi-Server at Direct), at glowing Tutorial button kung kailangan ng gabay."
              : "Inside any title, you get Auto Next to roll into the next episode automatically, Multi-Server & Direct servers, free downloads, and a Tutorial button for step-by-step help."
            : isTl
              ? "Pag-click ng kahit anong movie, pwede kang pumili sa Multi-Server o Direct servers, mag-download nang libre, at buksan ang Tutorial button para sa gabay."
              : "Inside any movie, you can switch between Multi-Server and Direct players, download for free offline viewing, or tap the Tutorial button for a step-by-step guide.",
        iconTone: "amber",
        icon: (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
        ),
      },
    ];
  }

  if (variant === "watch-mode") {
    return [
      {
        id: "torrent-what",
        category: "options",
        title: isTl ? "Ano ang Torrent?" : "What is Torrent?",
        badge: isTl ? "Walang Ads · 1080p+" : "Ad-Free · 1080p+",
        badgeTone: "blue",
        description: isTl
          ? "Direktang pinapanood ang video mula sa mga peer nang walang anumang ads. Pinakamalinaw ang kalidad (720p, 1080p, hanggang 4K) at may kumpletong kontrol sa subtitles (sync, laki ng font, at pag-upload ng .srt/.vtt)."
          : "Streams the video directly through peers with zero ads. Offers the sharpest picture quality (720p, 1080p, up to 4K) and full custom subtitle controls (timing sync, font size, and .srt/.vtt upload).",
        tip: isTl
          ? "Normal lang na maghintay ng ~15–20 segundo sa simula habang nagbu-buffer bago mag-play."
          : "It normally takes ~15–20 seconds to buffer before playback begins.",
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
            <path d="M12 4v11" />
            <path d="m7 11 5 5 5-5" />
            <path d="M5 19h14" />
          </svg>
        ),
      },
      {
        id: "embed-what",
        category: "options",
        title: isTl ? "Ano ang Embed?" : "What is Embed?",
        badge: isTl ? "Agad Mag-play" : "Instant Start",
        badgeTone: "emerald",
        description: isTl
          ? "Nagpe-play agad gamit ang mga external web server — halos walang hinihintay sa simula. Karaniwang 720p–1080p ang kalidad, at may berdeng No-Ads main servers pati backup servers na minsang may ads."
          : "Plays immediately from external web servers with almost zero wait time. Typically streams in 720p–1080p, with green No-Ads main servers and optional backup servers that may occasionally show ads.",
        tip: isTl
          ? "Kapag ayaw mag-load ng isang server, pumili lang ng ibang server sa listahan."
          : "If a server fails to load, simply pick another server from the list.",
        iconTone: "emerald",
        icon: (
          <svg className="size-4 fill-current" viewBox="0 0 24 24">
            <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
          </svg>
        ),
      },
      {
        id: "which-better-mode",
        category: "best-choice",
        title: isTl
          ? "Alin ang mas magandang piliin?"
          : "Which one is the better choice for you?",
        badge: isTl ? "Rekomendasyon" : "Recommendation",
        badgeTone: "purple",
        description: isTl
          ? "Piliin ang TORRENT kung naka-Wi-Fi/fiber ka, gusto mo ng walang ads, pinakamalinaw na video, o kailangan mo ng custom subtitles. Piliin ang EMBED kung gusto mo ng instant start, naka-mobile data ka, mabagal ang internet, o kaunti lang / walang available na torrent."
          : "Choose TORRENT if you are on Wi-Fi/fiber, want zero ads, sharpest HD/4K quality, or custom subtitle controls. Choose EMBED if you want instant playback, are on mobile data or slower internet, or if Torrent is unavailable.",
        tip: isTl
          ? "Huwag mag-alala — pwede kang lumipat sa pagitan ng Torrent at Embed anumang oras sa loob ng player."
          : "You're never locked in — you can switch between Torrent and Embed anytime from the player bar.",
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
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <path d="m9 11 3 3L22 4" />
          </svg>
        ),
      },
      {
        id: "remember-choice",
        category: "best-choice",
        title: isTl ? "Remember my choice" : "Remember my choice",
        badge: isTl ? "Opsyonal" : "Optional",
        badgeTone: "slate",
        description: isTl
          ? "Kapag naka-On ito, tatandaan ng site ang napili mong mode (Torrent o Embed) para hindi na ito laging magtanong sa susunod na panonood."
          : "When toggled On, the site remembers your preferred mode (Torrent or Embed) so you skip this prompt next time.",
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
            <rect x="2" y="7" width="20" height="10" rx="5" />
            <circle cx="16" cy="12" r="3" fill="currentColor" />
          </svg>
        ),
      },
    ];
  }

  if (variant === "resolution-torrent") {
    return [
      {
        id: "torrent-resolutions",
        category: "options",
        title: isTl
          ? "Ano ang ibig sabihin ng 4K, 1080p, 720p, at 480p?"
          : "What do 4K, 1080p, 720p & 480p mean?",
        badge: isTl ? "Kalidad ng Video" : "Video Clarity",
        badgeTone: "blue",
        description: isTl
          ? "4K Ultra HD = pinakamalinaw pero pinakamalaking file (para sa napakabilis na fiber at malaking TV). 1080p Full HD = napakalinaw at maganda sa laptop/TV kung mabilis ang Wi-Fi. 720p HD = malinaw na HD pero mas maliit ang file kaya mabilis mag-load. 480p SD = pinakamagaan para sa mabagal na internet o tipid sa data."
          : "4K Ultra HD = sharpest detail but largest file (needs very fast fiber, best on big TVs). 1080p Full HD = crisp HD for fast Wi-Fi. 720p HD = clear HD with smaller size so it starts faster. 480p SD = lightest file for slow internet or saving data.",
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
            <rect width="20" height="14" x="2" y="3" rx="2" />
            <path d="M8 21h8" />
            <path d="M12 17v4" />
          </svg>
        ),
      },
      {
        id: "torrent-size-seeds",
        category: "options",
        title: isTl
          ? "Ano ang File Size (GB) at Seeds?"
          : "What do File Size (GB) & Seeds mean?",
        badge: isTl ? "Bilis ng Pag-load" : "Loading Speed",
        badgeTone: "amber",
        description: isTl
          ? "Ang File Size (hal. 1.02 GB vs 5.07 GB) ang laki ng video — mas malaki, mas maraming data at mas mabilis na internet ang kailangan. Ang Seeds naman ang bilang ng mga nagbabahagi ng file — mas maraming seeds, mas mabilis mag-start at mas smooth kapag nag-forward ka."
          : "File Size (e.g. 1.02 GB vs 5.07 GB) is how heavy the stream is — larger files need faster internet. Seeds are active peers sharing the file — higher seed counts mean faster startup and smoother seeking.",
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
            <path d="M3 17l6-6 4 4 8-8" />
            <path d="M17 7h4v4" />
          </svg>
        ),
      },
      {
        id: "torrent-best-choice",
        category: "best-choice",
        title: isTl
          ? "Alin ang pinakamainam na piliin?"
          : "Which resolution is the better choice for you?",
        badge: isTl ? "720p = Pinaka-Safe" : "720p = Safest Pick",
        badgeTone: "emerald",
        description: isTl
          ? "Para sa karamihan ng tao, 720p HD ang pinakamagandang piliin — malinaw sa phone at laptop, mabilis mag-load, at bihirang mag-buffer. Piliin lang ang 1080p Full HD kung mabilis ang Wi-Fi mo (25+ Mbps), at 4K Ultra HD lang kung naka-mabilis na fiber (50+ Mbps) at malaking screen."
          : "For most viewers, 720p HD is the best all-around choice — clear on phones and laptops, fast to start, and rarely buffers. Pick 1080p Full HD on fast Wi-Fi (25+ Mbps), and 4K Ultra HD only on fast fiber (50+ Mbps) with a big screen.",
        tip: isTl
          ? "Kapag nag-lag ang napili mo, pwede mong palitan ang torrent quality anumang oras sa player bar sa ibaba."
          : "If your pick buffers, you can switch to a lighter torrent quality anytime from the player bar below.",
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
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <path d="m9 11 3 3L22 4" />
          </svg>
        ),
      },
    ];
  }

  if (variant === "resolution-embed") {
    return [
      {
        id: "embed-resolutions",
        category: "options",
        title: isTl
          ? "Ano ang 1080p, 720p, 480p, at Auto Quality?"
          : "What do 1080p, 720p, 480p & Auto Quality mean?",
        badge: isTl ? "Mga Pagpipilian" : "Quality Tiers",
        badgeTone: "blue",
        description: isTl
          ? "1080p Full HD = pinakamalilinaw pero kailangan ng mabilis na internet. 720p HD = balanseng linaw at smooth na playback. 480p SD = mas mababa ang linaw pero pinakamabilis mag-load at pinakatipid sa data. Auto Quality = kusang nagpapalit ng linaw depende sa bilis ng internet mo."
          : "1080p Full HD = sharpest picture, best on fast internet. 720p HD = balanced HD clarity and smooth playback. 480p SD = lower sharpness, but loads quickest and saves mobile data. Auto Quality = automatically adjusts clarity up or down as your internet speed changes.",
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
            <line x1="4" x2="20" y1="7" y2="7" />
            <line x1="4" x2="20" y1="17" y2="17" />
            <circle cx="9" cy="7" r="2.5" fill="currentColor" />
            <circle cx="15" cy="17" r="2.5" fill="currentColor" />
          </svg>
        ),
      },
      {
        id: "embed-best-choice",
        category: "best-choice",
        title: isTl
          ? "Alin ang mas magandang piliin para sa internet mo?"
          : "Which one is the better choice for your internet?",
        badge: isTl ? "720p = Inirerekomenda" : "720p = Recommended",
        badgeTone: "emerald",
        description: isTl
          ? "• Normal na Wi-Fi / Mobile Data → 720p HD (pinakabalanseng linaw at bilis).\n• Mabilis na Wi-Fi / Fiber → 1080p Full HD.\n• Mabagal na internet o tipid sa data → 480p SD.\n• Pabago-bago ang signal → Auto Quality."
          : "• Average Wi-Fi / Mobile Data → 720p HD (best balance of clarity and smoothness).\n• Fast Wi-Fi / Fiber → 1080p Full HD.\n• Slow connection or saving data → 480p SD.\n• Unstable signal → Auto Quality.",
        tip: isTl
          ? "Pwede mo pa ring baguhin ang kalidad anumang oras gamit ang ⚙️ settings icon sa loob ng video player."
          : "You can always change resolution anytime inside the video player using its ⚙️ settings gear icon.",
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
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <path d="m9 11 3 3L22 4" />
          </svg>
        ),
      },
    ];
  }

  if (variant === "sports-hub") {
    return [
      {
        id: "trophy",
        category: "results",
        title: isTl
          ? "Trophy Button at Win / Loss Results"
          : "Trophy Button & Win / Loss Results",
        badge: isTl ? "Mga Natapos na Laro" : "Final Scores",
        badgeTone: "amber",
        description: isTl
          ? "Ang gintong Trophy button (may asul na bilang) sa mobile at tablet ay nagbubukas ng Win / Loss Results popup — sa malaking desktop screen naman, makikita ito agad bilang sticky sidebar sa kanan. Ipinapakita rito kung sino ang WON, LOST, o TIE kasama ang final score at petsa, kung saan laging nauuna ang nanalong team."
          : "The golden Trophy button (with the blue count badge) on mobile and tablet opens the Win / Loss Results popup — on wide desktop screens, this table stays pinned in the right sidebar. It lists completed games with WON, LOST, or TIE tags, final scores, and dates, always placing the winning team on top.",
        tip: isTl
          ? "May sariling sport filter (All, NBA, NFL, NHL) sa loob nito. Pindutin ang isang laro para buksan ang highlights, o pindutin ang chart icon sa kanan para sa Quick Analytics (babalik sa popup kapag pinindot ang Back)."
          : "Filter results by league inside the panel. Tap any row to open that game's highlights page, or tap the bar-chart icon on the right for Quick Analytics (pressing Back returns to the popup on mobile).",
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
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
          </svg>
        ),
      },
      {
        id: "stats",
        category: "results",
        title: isTl
          ? "Quick Match Analytics (Stats Button)"
          : "Quick Match Analytics (Stats Button)",
        badge: isTl ? "Side Drawer" : "Quick View",
        badgeTone: "purple",
        description: isTl
          ? "Ang Stats button (bar-chart icon) sa bawat game card at sa loob ng Win / Loss table ay nagbubukas ng Quick Analytics drawer nang hindi ka umaalis sa Sports page — makikita rito ang team stats, records, at box data."
          : "The Stats button (bar-chart icon) on every game card and inside the Win / Loss table opens the slide-over Quick Analytics drawer without leaving the Sports page, letting you inspect team stats, records, and box data.",
        tip: isTl
          ? "Pindutin ang Esc o ang Back/✕ button para isara ang drawer, o dumiretso sa match page mula sa loob nito."
          : "Press Esc or tap Back / ✕ to close the drawer, or jump straight to the full match page from inside it.",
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
      {
        id: "filters-search",
        category: "navigation",
        title: isTl
          ? "Mga League Filter at Live Search"
          : "League Filters & Instant Search",
        badge: isTl ? "Mabilisang Hanap" : "Instant Filter",
        badgeTone: "blue",
        description: isTl
          ? "Gamitin ang mga league pill sa itaas (All, NBA, NFL, NHL) para i-filter ang buong page. Kapag naka-All ka, may karagdagang league filter bar din sa loob ng Next live at Recently finished. Pwede ka ring mag-search ayon sa pangalan ng team, lungsod, abbreviation, o liga."
          : "Use the top league pills (All, NBA, NFL, NHL) to filter the entire board instantly. When viewing All, inner league bars inside Next live and Recently finished let you narrow individual sections. The search bar filters matchups live by team name, city, abbreviation, or league.",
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
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        ),
      },
      {
        id: "section-tabs",
        category: "navigation",
        title: isTl
          ? "Section Tabs (All / Live Now / Next Live / Highlights)"
          : "Section Tabs (All / Live Now / Next Live / Highlights)",
        badge: isTl ? "Sticky Bar" : "Quick Jump",
        badgeTone: "slate",
        description: isTl
          ? "Ang sticky bar na ito ay nagbibigay ng mabilisang paglipat sa mga kasalukuyang live na laro (Now showing), paparating na laban na naka-grupo ayon sa petsa (Next live), o mga natapos na laro na may highlights (Recently finished) nang hindi na nag-i-scroll nang mahaba."
          : "This sticky status switcher lets you jump straight to games playing right now (Now showing), upcoming matchups grouped by local date (Next live), or completed games with highlights (Recently finished) without long scrolling.",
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
            <rect x="3" y="4" width="18" height="4" rx="1" />
            <rect x="3" y="10" width="18" height="4" rx="1" />
            <rect x="3" y="16" width="18" height="4" rx="1" />
          </svg>
        ),
      },
      {
        id: "match-cards",
        category: "watching",
        title: isTl
          ? "Mga Match Card (Live, Scheduled at Final)"
          : "Match Cards (Live, Scheduled & Final)",
        badge: isTl ? "Live at Highlights" : "Live & Highlights",
        badgeTone: "emerald",
        description: isTl
          ? "Bawat card ay nagpapakita ng estado ng laro: LIVE badge + bilang ng stream mirror + Watch live button; oras ng tip-off sa iyong timezone para sa Scheduled; at FINAL score (berde ang nanalo) + Highlights button para sa YouTube full-game highlights."
          : "Each card shows the game's status at a glance: LIVE badge + available mirror count + Watch live button; local tip-off time for Scheduled games; and FINAL score (winner highlighted in green) + Highlights button for YouTube full-game replays.",
        tip: isTl
          ? "Pindutin kahit saan sa card para buksan ang full match page na may live mirrors at Match Analytics."
          : "Tap anywhere on a card to open the full match page with live stream mirrors and complete Match Analytics.",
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
            <circle cx="12" cy="12" r="9" />
            <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" />
          </svg>
        ),
      },
      {
        id: "global-fixtures-link",
        category: "watching",
        title: "Global Fixtures & Odds ↗",
        badge: isTl ? "Pang-Internasyonal" : "Global Leagues",
        badgeTone: "emerald",
        description: isTl
          ? "Ang berdeng Global Fixtures & Odds ↗ pill sa league bar ay nagbubukas ng Global Sports hub para sa mga internasyonal na liga (Football, Tennis, Volleyball, Basketball, at iba pa) na may real-time scores, odds, at live streams."
          : "The green Global Fixtures & Odds ↗ pill in the league bar opens the Global Sports hub for international leagues (Football, Tennis, Volleyball, Basketball, and more) with real-time period scores, live odds, and live streams.",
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
            <circle cx="12" cy="12" r="10" />
            <path d="M2 12h20" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          </svg>
        ),
      },
    ];
  }

  if (variant === "global-fixtures") {
    return [
      {
        id: "sports-leagues",
        category: "navigation",
        title: isTl
          ? "Top Live, Sports at League Browser"
          : "Top Live, Sports & League Browser",
        badge: isTl ? "Live Muna" : "Live First",
        badgeTone: "blue",
        description: isTl
          ? "Ipinapakita ng Top Live ang mga nangungunang live at paparating na laban sa iba't ibang sport. Pumili ng sport pill (may asul na badge ng bilang ng live) para makita ang mga liga o tournament nito — horizontal pills sa mobile at sticky sidebar sa desktop, kung saan laging nauuna ang mga ligang may live na laro."
          : "Top Live highlights featured live and upcoming matches across all sports. Tap any sport pill (showing a blue live-count badge) to browse its leagues and tournaments — shown as horizontal pills on mobile and a sticky sidebar on desktop, automatically sorted with live leagues first.",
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
            <circle cx="12" cy="12" r="10" />
            <path d="M2 12h20" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          </svg>
        ),
      },
      {
        id: "search-live-toggle",
        category: "navigation",
        title: isTl
          ? "Filter Teams at Pulang Live Toggle"
          : "Filter Teams & Live-Only Toggle",
        badge: isTl ? "Live Filter" : "Instant Filter",
        badgeTone: "amber",
        description: isTl
          ? "Gamitin ang Filter teams search bar para mabilis na hanapin ang isang team sa kasalukuyang listahan. Ang pulang 'N live' button sa kanan ng search bar ay nagfi-filter para mga kasalukuyang live na laban lang ang lumabas."
          : "Type into Filter teams to narrow the visible fixtures by team or matchup name in real time. Tap the red 'N live' pill on the right of the search bar to show only matches currently in progress.",
        tip: isTl
          ? "Kapag walang lumalabas na laro, pindutin muli ang pulang live button para i-off ito at makita rin ang mga paparating na laban."
          : "If the list looks empty, tap the red live pill again to turn it off and include upcoming scheduled fixtures.",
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
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        ),
      },
      {
        id: "scoreboard-periods",
        category: "odds",
        title: isTl
          ? "Fixture Cards at Period Scoreboard"
          : "Fixture Cards & Period Scoreboards",
        badge: isTl ? "S / Q / H / P / TOT" : "S / Q / H / P / TOT",
        badgeTone: "blue",
        description: isTl
          ? "Bawat card ay nagpapakita ng LIVE badge (o lokal na oras ng simula), sport at tournament, initials ng team, at score bawat period: S (Sets para sa Tennis/Volleyball/Table Tennis), Q (Quarters para sa Basketball/American Football), H (Halves para sa Football/Soccer), o P (Periods), kasama ang TOT total score kung saan naka-asul ang lamang."
          : "Each card displays a LIVE badge (or local start time), sport & tournament, team initials avatars, and period-by-period scores: S (Sets for Tennis/Volleyball/Table Tennis), Q (Quarters for Basketball/American Football), H (Halves for Football/Soccer), or P (Periods), plus the TOT total score with the leading side highlighted in blue.",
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
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M3 10h18" />
            <path d="M9 4v16" />
          </svg>
        ),
      },
      {
        id: "match-odds",
        category: "odds",
        title: isTl ? "Live Match Odds (1 / X / 2)" : "Live Match Odds (1 / X / 2)",
        badge: isTl ? "Decimal Odds" : "Decimal Odds",
        badgeTone: "emerald",
        description: isTl
          ? "Ang berdeng mga numero sa ibaba ng bawat card at sa loob ng Match Center ay live decimal odds: 1 = panalo ang Home team, X = Draw/Tie (kung may tabla sa sport), at 2 = panalo ang Away team."
          : "The green decimal numbers at the bottom of each card and inside Match Center show live match odds: 1 = Home team win, X = Draw/Tie (when applicable), and 2 = Away team win.",
        tip: isTl
          ? "Mas mababang decimal odds = mas pinapaboran na manalo."
          : "A lower decimal number means that outcome is more heavily favored.",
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
            <path d="M3 17l6-6 4 4 8-8" />
            <path d="M17 7h4v4" />
          </svg>
        ),
      },
      {
        id: "match-center-player",
        category: "watching",
        title: isTl
          ? "Match Center at Live Streams"
          : "Match Center & Live Streams",
        badge: isTl ? "Live Player" : "Live Player",
        badgeTone: "emerald",
        description: isTl
          ? "Pindutin kahit anong fixture card o ang asul na Watch / Open button para buksan ang fullscreen Match Center (pindutin ang ← Fixtures, ✕, o Esc para isara). Kapag available ang live video, lalabas agad ang embed player sa loob nito kasama ang kumpletong period scoreboard at odds."
          : "Tap any fixture card or its blue Watch / Open button to launch the fullscreen Match Center (use ← Fixtures, ✕, or Esc to close). Whenever live video is active, the embed player loads directly inside alongside the full period scoreboard and odds.",
        tip: isTl
          ? "Kapag may higit sa isang feed, gamitin ang mga stream pill sa ibaba ng player para lumipat ng stream."
          : "When multiple feeds exist, tap the stream pills below the video player to switch streams.",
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
        id: "autorefresh-links",
        category: "watching",
        title: isTl
          ? "Auto-Refresh at Bookmaker Links"
          : "Auto-Refresh & Bookmaker Links",
        badge: isTl ? "Live Update" : "20s–30s Sync",
        badgeTone: "purple",
        description: isTl
          ? "Kusang nagre-refresh ang live fixtures list bawat 30 segundo, at bawat 20 segundo naman kapag bukas ang live Match Center — hindi na kailangang i-reload ang page. Sa ibaba ng Match Center makikita ang More Ways to Watch / Bookmaker Links na nagbubukas sa bagong tab."
          : "Live fixture lists refresh automatically every 30 seconds, and an open live Match Center refreshes every 20 seconds — no manual page reload needed. At the bottom of Match Center, More Ways to Watch / Bookmaker Links open external match pages in a new tab.",
        tip: isTl
          ? "Kapag may nakalagay na 'Links only' o wala pang live feed, ibig sabihin hindi pa nagsisimula ang video o hindi available ang stream sa iyong rehiyon — gamitin ang mga external link bilang alternatibo."
          : "If you see 'Links only' or no video player yet, either the stream hasn't started or direct streaming isn't available in your region — use the external links as an alternative.",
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
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
          </svg>
        ),
      },
    ];
  }

  if (variant === "sports") {
    return [
      {
        id: "mirrors",
        category: "sources",
        title: isTl
          ? "Mga Live Mirror"
          : "Live Mirrors",
        badge: isTl ? "Maraming Server" : "Multi-Mirror",
        badgeTone: "emerald",
        description: isTl
          ? "Bawat live na laban ay pwedeng may iba't ibang stream mirror. Kapag nag-buffer o nag-lag, pindutin lang ang ibang mirror sa ibaba ng player."
          : "Each live match can have multiple stream mirrors. If a stream buffers or freezes, simply tap another mirror button below the player.",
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
      id: "brave-browser-media",
      category: "sources",
      title: isTl ? "Gamitin ang Brave Browser" : "Use Brave Browser",
      badge: isTl ? "Rekomendado" : "Recommended",
      badgeTone: "amber",
      description: isTl
        ? "Para sa mas mabilis na playback at walang pop-up ads sa kahit anong video server, buksan ang ArvlFlix gamit ang Brave Browser."
        : "For smoother playback and zero pop-up ads on any embed server, open ArvlFlix in Brave Browser.",
      iconTone: "amber",
      icon: (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src="/icons/brave-logo.webp"
          alt=""
          width={18}
          height={18}
          className="size-4 object-contain"
        />
      ),
    },
    {
      id: "servers",
      category: "sources",
      title: isTl ? "Mga Embed Server" : "Embed Servers",
      badge: isTl ? "Berde = Walang Ads" : "Green = No-Ads",
      badgeTone: "emerald",
      description: isTl
        ? "Ang mga berdeng server (No-Ads) ay malinis na main source, at ang gray ay backup servers. Kapag mabagal o ayaw mag-load ng isa, pumili lang ng ibang server."
        : "Green-bordered servers (No-Ads) are clean main sources and gray buttons are backup servers. If one server buffers or fails, tap another server button.",
      tip: isTl
        ? "Kapag ayaw mag-play ng backup server, lumipat lang sa ibang server."
        : "If a backup server refuses to play, try picking another server.",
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
      badge: isTl ? "Built-In CC" : "Built-In CC",
      badgeTone: "blue",
      description: isTl
        ? "Gamitin ang sariling CC / Subtitle button sa loob ng video player para magbukas o pumili ng subtitle."
        : "Use the built-in CC / Subtitle button inside the embed video player to enable or switch captions.",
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

export function readStoredHelpLang(): HelpLang {
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem(HELP_LANG_STORAGE_KEY) === "tl"
      ? "tl"
      : "en";
  } catch {
    return "en";
  }
}

export function writeStoredHelpLang(next: HelpLang): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HELP_LANG_STORAGE_KEY, next);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(
    new CustomEvent<HelpLang>(HELP_LANG_CHANGE_EVENT, { detail: next })
  );
}

export default function WatchHelpButton({
  variant,
  className = "",
  nav = false,
}: WatchHelpButtonProps) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<HelpCategory>("all");
  const [lang, setLang] = useState<HelpLang>("en");

  const handleSelectLang = (next: HelpLang) => {
    setLang(next);
    writeStoredHelpLang(next);
  };

  useEffect(() => {
    const onLangChange = (e: Event) => {
      const next = (e as CustomEvent<HelpLang>).detail;
      if (next === "en" || next === "tl") {
        setLang(next);
      }
    };
    window.addEventListener(HELP_LANG_CHANGE_EVENT, onLangChange);
    return () =>
      window.removeEventListener(HELP_LANG_CHANGE_EVENT, onLangChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
      } else if (e.key === "Backspace" || /^[1-9]$/.test(e.key)) {
        // Prevent picker modal shortcuts behind the Help dialog from firing
        e.stopImmediatePropagation();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const copy = UI_COPY[lang];
  const buttonMeta = BUTTON_META[variant];
  const items = getHelpItems(variant, lang);
  const visibleItems =
    category === "all"
      ? items
      : items.filter((item) => item.category === category);

  const filterTabs =
    variant === "home"
      ? copy.tabsHome
      : variant === "movies-catalog" ||
          variant === "series-catalog" ||
          variant === "anime-catalog"
        ? copy.tabsCatalog
        : variant === "sports"
          ? copy.tabsSports
          : variant === "sports-hub"
            ? copy.tabsSportsHub
            : variant === "global-fixtures"
              ? copy.tabsGlobalFixtures
              : variant === "watch-mode" ||
                  variant === "resolution-torrent" ||
                  variant === "resolution-embed"
                ? copy.tabsPicker
                : copy.tabsMedia;

  const isTipFooterVariant =
    variant === "home" ||
    variant === "movies-catalog" ||
    variant === "series-catalog" ||
    variant === "anime-catalog" ||
    variant === "sports-hub" ||
    variant === "global-fixtures" ||
    variant === "watch-mode" ||
    variant === "resolution-torrent" ||
    variant === "resolution-embed";
  const footerTitle = isTipFooterVariant
    ? copy.quickTipTitle
    : copy.troubleshootTitle;
  const footerBody =
    variant === "home"
      ? copy.quickTipHome
      : variant === "movies-catalog" ||
          variant === "series-catalog" ||
          variant === "anime-catalog"
        ? copy.quickTipCatalog
        : variant === "sports"
          ? copy.troubleshootSports
          : variant === "sports-hub"
            ? copy.quickTipSportsHub
            : variant === "global-fixtures"
              ? copy.quickTipGlobalFixtures
              : variant === "watch-mode"
                ? copy.quickTipWatchMode
                : variant === "resolution-torrent"
                  ? copy.quickTipResolutionTorrent
                  : variant === "resolution-embed"
                    ? copy.quickTipResolutionEmbed
                    : copy.troubleshootMedia;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setLang(readStoredHelpLang());
          setCategory("all");
          setOpen(true);
        }}
        title={buttonMeta.title}
        aria-label={buttonMeta.ariaLabel}
        className={
          nav
            ? `inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0A1330] px-4 text-sm font-semibold text-slate-100 transition-all duration-200 hover:border-transparent hover:bg-[#3568FF] hover:text-white ${className}`
            : `group relative inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0A1330] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-all duration-200 hover:border-transparent hover:bg-[#3568FF] hover:text-white ${className}`
        }
      >
        <span className="relative flex size-1.5 shrink-0" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-85" />
          <span className="relative inline-flex size-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_#34D399]" />
        </span>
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
            className="animate-arvl-backdrop-in fixed inset-0 z-[110] flex items-center justify-center bg-black/70 px-3 py-10 backdrop-blur-xs sm:px-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-arvl-popover-in flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#081229]/95 text-white shadow-[0_20px_60px_rgba(0,0,0,0.7)] backdrop-blur-xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2.5 border-b-[1.7px] border-[var(--arvl-outline-color)] px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--arvl-radius-xs)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#3568FF]/15 text-[#7BA8FF]">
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
                      <span className="rounded-[var(--arvl-radius-tag)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#13254d]/80 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#7BA8FF] uppercase">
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
                    className="inline-flex items-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.05] p-1 text-[11px] font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectLang("en")}
                      aria-pressed={lang === "en"}
                      className={`cursor-pointer rounded-[var(--arvl-radius-xs)] border-[1.7px] border-transparent px-2.5 py-1 transition ${
                        lang === "en"
                          ? "bg-[#3568FF] text-white"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectLang("tl")}
                      aria-pressed={lang === "tl"}
                      className={`cursor-pointer rounded-[var(--arvl-radius-xs)] border-[1.7px] border-transparent px-2.5 py-1 transition ${
                        lang === "tl"
                          ? "bg-[#3568FF] text-white"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      Tagalog
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close help"
                    className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.05] text-slate-300 transition hover:bg-white/10 hover:text-white"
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
                className="flex flex-wrap items-center gap-1.5 border-b-[1.7px] border-[var(--arvl-outline-color)] bg-[#060e21]/80 px-4 py-2.5 sm:px-5"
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
                      className={`cursor-pointer rounded-[var(--arvl-radius-sm)] border-[1.7px] px-3.5 py-1.5 text-xs font-semibold transition ${
                        isActive
                          ? "border-transparent bg-[#3568FF] text-white"
                          : "border-[var(--arvl-outline-color)] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white"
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
                    className="rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0b1733]/75 p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--arvl-radius-xs)] border ${ICON_TONE_CLASSES[item.iconTone]}`}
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
                              className={`rounded-[var(--arvl-radius-tag)] border px-2 py-0.5 text-[10px] font-semibold ${
                                BADGE_TONE_CLASSES[item.badgeTone ?? "slate"]
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                          {item.description}
                        </p>
                        {item.tip && (
                          <p className="mt-1.5 rounded-[var(--arvl-radius-xs)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.03] px-2.5 py-1.5 text-[11px] leading-snug text-slate-400">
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

              {/* Quick Troubleshooting / Tip Footer */}
              <div className="border-t-[1.7px] border-[var(--arvl-outline-color)] bg-[#060e21]/90 px-4 py-3 sm:px-5">
                <p className="text-[11px] leading-snug text-slate-300">
                  <span className="font-bold text-amber-300">
                    {footerTitle}
                  </span>{" "}
                  {footerBody}
                </p>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

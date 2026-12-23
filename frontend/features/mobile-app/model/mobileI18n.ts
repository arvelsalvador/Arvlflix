"use client";

import { useCallback, useSyncExternalStore } from "react";

export type MobileLang = "en" | "tl";

const UI_LANG_STORAGE_KEY = "arvlflix_tv_ui_lang";

const listeners = new Set<() => void>();

function subscribeLang(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === UI_LANG_STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function getLangSnapshot(): MobileLang {
  try {
    return window.localStorage.getItem(UI_LANG_STORAGE_KEY) === "tl" ? "tl" : "en";
  } catch {
    return "en";
  }
}

function getServerLangSnapshot(): MobileLang {
  return "en";
}

export function setMobileLang(lang: MobileLang) {
  try {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage failures
  }
  listeners.forEach((cb) => cb());
}

export const MOBILE_STRINGS = {
  en: {
    home: "Home",
    movies: "Movies",
    series: "Series",
    anime: "Anime",
    search: "Search",
    sports: "Sports",
    saved: "Saved",
    more: "Settings",
    instructions: "Guide",
    instructionsTitle: "How to Use ArvlFlix",
    instructionsSubtitle: "Quick tips for streaming, switching servers, and downloading movies on your phone.",
    featured: "FEATURED",
    watchNow: "Watch now",
    save: "Save",
    savedLabel: "Saved",
    seeAll: "See all",
    continueWatching: "Continue Watching",
    liveSports: "Live Sports",
    ratedOf: "Rated {rating} out of 10",
    movie: "Movie",
    seriesKind: "Series",
    animeKind: "Anime",
    all: "All",
    popular: "Popular",
    latest: "Latest",
    newest: "Newest",
    airing: "Airing",
    topRated: "Top Rated",
    decent: "Decent",
    loadMore: "Load more",
    loading: "Loading...",
    noResults: "No titles found.",
    retry: "Retry",
    back: "Back",
    searchPlaceholder: "Search movies, series, anime...",
    recentSearches: "Recent searches",
    clear: "Clear",
    trendingNow: "Trending now",
    liveOnly: "Live only",
    allSports: "All Sports",
    watchLive: "Watch live",
    liveNow: "live now",
    liveMatches: "Live matches",
    relatedMatches: "Related matches",
    upcomingMatches: "Upcoming matches",
    allMatches: "All matches",
    upcoming: "Upcoming",
    live: "LIVE",
    noMatches: "No matches available right now.",
    savedEmptyTitle: "Nothing saved yet",
    savedEmptyDesc: "Tap Save on any movie, series, or anime to build your personal watchlist.",
    exploreMovies: "Explore Movies",
    remove: "Remove",
    settingsTitle: "Settings",
    language: "Interface Language",
    languageDesc: "Switch between English and Tagalog labels",
    lowEndMode: "Low-End Device Mode",
    lowEndModeDesc: "Reduces animations & polling for smoother playback",
    autoNext: "Auto-Next Episode",
    autoNextDesc: "Automatically advance to the next episode",
    subtitleLang: "Default Subtitles",
    subtitleLangDesc: "Preferred caption language when supported",
    watchHistory: "Continue Watching",
    clearHistory: "Clear history",
    serverGuide: "Streaming Tips",
    serverGuideDesc: "If a stream buffers or fails, switch between BingeAPI, VidPro, EmbedWave, and VidLink.",
    openWebVersion: "Open Standard Website",
    openWebVersionDesc: "Switch back to the full desktop/browser layout",
    mainServers: "Main Servers",
    altServers: "Alternative Servers",
    altServersHint: "Backup servers (may contain pop-up ads)",
    reloadPlayer: "Reload",
    episodes: "Episodes",
    season: "Season",
    prevEpisode: "Prev Ep",
    nextEpisode: "Next Ep",
    relatedTitles: "Similar Titles",
    overview: "Overview",
    cast: "Cast",
    downloadTorrent: "Download",
    connecting: "Connecting to {server}...",
    streamUnavailable: "Stream unavailable on this server. Try another server below.",
    streamSwitchHint: "Tap another server if playback doesn't start.",
    languageSwitched: "Language set to English",
    updateAvailable: "Update Available",
    updateRequiredDesc: "A new version of ArvlFlix is available. You can update now or later.",
    updateNow: "Update now",
    notNow: "Not now",
    downloadingUpdate: "Downloading update...",
    installingUpdate: "Opening installer...",
    appUpdates: "App Updates",
    upToDate: "You're on the latest version",
    checkForUpdates: "Check",
    whatsNew: "What's new",
    updatedToVersion: "Updated to v{version}",
    ok: "OK",
    updateInstallHint: "Allow install permission when prompted, then press Back to continue.",
    updateFallbackHint: "Download started. Open ArvlFlix-Phone.apk from your notifications to install.",
    tryAgain: "Try again",
  },
  tl: {
    home: "Home",
    movies: "Pelikula",
    series: "Serye",
    anime: "Anime",
    search: "Hanapin",
    sports: "Isports",
    saved: "Naka-save",
    more: "Settings",
    instructions: "Gabay",
    instructionsTitle: "Paano Gamitin ang ArvlFlix",
    instructionsSubtitle: "Mabilis na gabay sa panonood, pagpapalit ng server, at pag-download sa telepono.",
    featured: "TAMPOK",
    watchNow: "Panoorin",
    save: "I-save",
    savedLabel: "Naka-save",
    seeAll: "Tingnan lahat",
    continueWatching: "Ituloy ang Panonood",
    liveSports: "Live na Isports",
    ratedOf: "Markang {rating} sa 10",
    movie: "Pelikula",
    seriesKind: "Serye",
    animeKind: "Anime",
    all: "Lahat",
    popular: "Sikat",
    latest: "Pinakabago",
    newest: "Bago",
    airing: "Pinapalabas",
    topRated: "Pinakamataas",
    decent: "Maganda",
    loadMore: "Mag-load pa",
    loading: "Naglo-load...",
    noResults: "Walang nahanap na pamagat.",
    retry: "Subukan muli",
    back: "Bumalik",
    searchPlaceholder: "Maghanap ng pelikula, serye, anime...",
    recentSearches: "Mga kamakailang hinanap",
    clear: "Burahin",
    trendingNow: "Trending ngayon",
    liveOnly: "Live lang",
    allSports: "Lahat ng Isports",
    watchLive: "Panoorin live",
    liveNow: "live ngayon",
    liveMatches: "Mga live na laban",
    relatedMatches: "Mga kaugnay na laban",
    upcomingMatches: "Mga paparating na laban",
    allMatches: "Lahat ng laban",
    upcoming: "Paparating",
    live: "LIVE",
    noMatches: "Walang laban sa ngayon.",
    savedEmptyTitle: "Wala pang naka-save",
    savedEmptyDesc: "Pindutin ang I-save sa anumang pelikula, serye, o anime para idagdag sa listahan mo.",
    exploreMovies: "Tingnan ang mga Pelikula",
    remove: "Alisin",
    settingsTitle: "Settings",
    language: "Wika ng App",
    languageDesc: "Magpalit sa pagitan ng English at Tagalog",
    lowEndMode: "Low-End Device Mode",
    lowEndModeDesc: "Binabawasan ang animation para mas mabilis sa telepono",
    autoNext: "Auto-Next na Episode",
    autoNextDesc: "Awtomatikong lilipat sa susunod na episode",
    subtitleLang: "Default na Subtitle",
    subtitleLangDesc: "Piling wika ng subtitle kapag suportado",
    watchHistory: "Ituloy ang Panonood",
    clearHistory: "Burahin lahat",
    serverGuide: "Gabay sa Panonood",
    serverGuideDesc: "Kapag mabagal o hindi gumana ang video, lumipat sa BingeAPI, VidPro, EmbedWave, o VidLink.",
    openWebVersion: "Buksan ang Website",
    openWebVersionDesc: "Bumalik sa karaniwang web design ng ArvlFlix",
    mainServers: "Pangunahing Server",
    altServers: "Alternatibong Server",
    altServersHint: "Mga backup server (maaaring may pop-up ads)",
    reloadPlayer: "I-reload",
    episodes: "Mga Episode",
    season: "Season",
    prevEpisode: "Nakaraan",
    nextEpisode: "Susunod",
    relatedTitles: "Mga Katulad",
    overview: "Buod",
    cast: "Mga Artista",
    downloadTorrent: "I-download",
    connecting: "Kumokonekta sa {server}...",
    streamUnavailable: "Hindi gumagana ang server na ito. Subukan ang ibang server sa ibaba.",
    streamSwitchHint: "Pumili ng ibang server kung hindi mag-play ang video.",
    languageSwitched: "Naka-set ang wika sa Tagalog",
    updateAvailable: "May Bagong Update",
    updateRequiredDesc: "May bagong bersyon ng ArvlFlix. Pwede ka nang mag-update o mamaya na.",
    updateNow: "I-update ngayon",
    notNow: "Mamaya na",
    downloadingUpdate: "Dina-download ang update...",
    installingUpdate: "Binubuksan ang installer...",
    appUpdates: "Update ng App",
    upToDate: "Nasa pinakabagong bersyon ka na",
    checkForUpdates: "Suriin",
    whatsNew: "Mga bagong pagbabago",
    updatedToVersion: "Na-update na sa v{version}",
    ok: "OK",
    updateInstallHint: "Payagan ang install permission, tapos pindutin ang Back para magpatuloy.",
    updateFallbackHint: "Nagsimula na ang download. Buksan ang ArvlFlix-Phone.apk sa notifications para i-install.",
    tryAgain: "Subukan muli",
  },
} as const;

export type MobileStringKey = keyof typeof MOBILE_STRINGS.en;

export function formatMobileText(
  lang: MobileLang,
  key: MobileStringKey,
  vars?: Record<string, string | number>
): string {
  let str: string = MOBILE_STRINGS[lang][key] ?? MOBILE_STRINGS.en[key];
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replace(`{${k}}`, String(v));
    }
  }
  return str;
}

export function useMobileLang() {
  const lang = useSyncExternalStore(
    subscribeLang,
    getLangSnapshot,
    getServerLangSnapshot
  );

  const toggleLang = useCallback(() => {
    setMobileLang(getLangSnapshot() === "en" ? "tl" : "en");
  }, []);

  const t = useCallback(
    (key: MobileStringKey, vars?: Record<string, string | number>) =>
      formatMobileText(lang, key, vars),
    [lang]
  );

  return { lang, setLang: setMobileLang, toggleLang, t };
}

/* ArvlFlix TV Mode — Vanilla JS, zero dependencies, D-pad first, TV-only navigation */
(function (root) {
  "use strict";

  var TV_MODE_KEY = "arvlflix_mode";
  var LEGACY_TV_MODE_KEY = "arvlflix_tv_mode";
  var APP_CONTEXT_KEY = "arvlflix_app_context";
  var MY_LIST_KEY = "arvlflix_my_list";
  var CONTINUE_WATCHING_KEY = "arvlflix_continue_watching";
  var CONTINUE_WATCHING_MAX = 12;
  var LAST_WATCHED_KEY = "arvlflix_tv_last_watched";
  var SUBTITLE_LANG_KEY = "arvlflix_tv_sub_lang";
  var LOW_END_MODE_STORAGE_KEY = "arvlflix_low_end_mode";
  var SPORTS_QUALITY_PREF_KEY = "arvlflix_sports_quality_pref";
  var ANIME_AUDIO_PREF_KEY = "arvlflix_anime_audio_pref";
  var EMBED_LOAD_TIMEOUT_MS = 5500;
  var GLOBAL_FIXTURES_URL = "/sports";

  var HOME_ROW_LIMIT = 10;
  var LOW_END_HOME_ROW_LIMIT = 6;
  var POSTER_GRID_COLS = 5;
  var POSTER_PAGE_SIZE = 25;
  var LOW_END_POSTER_PAGE_SIZE = 15;
  var SPORTS_PAGE_SIZE = 15;
  var LOW_END_SPORTS_PAGE_SIZE = 10;
  var SEARCH_DEBOUNCE_MS = 300;
  var SEARCH_MIN_CHARS = 2;
  var SEARCH_SUGGESTION_LIMIT = 8;
  var SEARCH_MAX_RESULTS = 20;
  var PLAYER_HUD_HIDE_MS = 4500;
  var PLAYER_CURSOR_BAR_IDLE_MS = 3000;
  var APK_CURSOR_BANNER_MS = 3150;
  var SERVER_GUIDE_AUTO_SHOW_DELAY_MS = 1000;

  var TV_SUBTITLE_LANGUAGES = [
    { code: "en", label: "English" },
    { code: "tl", label: "Filipino / Tagalog" },
    { code: "es", label: "Spanish" },
    { code: "ko", label: "Korean" },
    { code: "ja", label: "Japanese" },
    { code: "zh", label: "Chinese" },
    { code: "fr", label: "French" },
    { code: "de", label: "German" },
    { code: "pt", label: "Portuguese" },
    { code: "id", label: "Indonesian" },
    { code: "ar", label: "Arabic" },
    { code: "hi", label: "Hindi" },
    { code: "off", label: "Subtitles Off" },
  ];

  var TIZEN_BACK = 10009;
  var WEBOS_BACK = 461;

  var MOVIE_GENRES = ["All", "Action", "Drama", "Comedy", "Sci-Fi", "Thriller", "Horror", "Romance", "Adventure", "Animation", "Crime", "Fantasy"];
  var SERIES_GENRES = ["All", "Action", "Drama", "Comedy", "Sci-Fi", "Thriller", "Horror", "Romance", "Adventure", "Animation", "Crime", "Fantasy"];
  var ANIME_GENRES = ["All", "Action", "Drama", "Comedy", "Sci-Fi", "Thriller", "Horror", "Romance", "Adventure", "Fantasy"];

  // Ordered to match frontend/app/api/universal/route.ts
  var MOVIE_TV_MAIN_SERVER_COUNT = 4;
  var MOVIE_TV_SERVERS = [
    // Main default servers (working / clean)
    "BingeAPI", "VidPro", "EmbedWave", "VidLink",
    // Alternative servers (full of ads; Vidora has minimal ads)
    "VidFast", "CineSrc", "VidRock", "VixSrc", "Vidora",
  ];
  var ANIME_MAIN_SERVER_COUNT = 5;
  var ANIME_SERVERS = [
    // Main default servers (working / clean)
    "MegaPlay Sub", "BingeAPI", "VidPro", "EmbedWave", "MegaPlay Dub",
    // Alternative servers (full of ads)
    "CineSrc", "VidNest",
  ];

  // Single source of truth for the top navbar order. The navbar is focus
  // row 0 on every page, so a tab's index here is its focus column.
  var TV_NAV_TABS = [
    { id: "home", label: "Home", path: "/tv", sub: "Featured and trending rows" },
    { id: "movies", label: "Movies", path: "/tv/movies", sub: "Browse movies by genre" },
    { id: "series", label: "Series", path: "/tv/series", sub: "Browse series by genre" },
    { id: "anime", label: "Anime", path: "/tv/anime", sub: "Browse anime by genre" },
    { id: "sports", label: "Sports", path: "/tv/sports", sub: "Live and upcoming matches" },
  ];

  // ---------- Interface Language (English / Tagalog) ----------
  // UI chrome strings only. Data (titles, team/league/server names, genre
  // values sent to the API) is never translated; genre labels are mapped
  // for display via formatTvGenreLabel.

  var TV_UI_LANG_KEY = "arvlflix_tv_ui_lang";
  var currentUiLang = "en";

  var TV_UI_STRINGS = {
    en: {
      back: "Back",
      returnPrev: "Return to previous page",
      returnToDetails: "Return to details",
      tabHome: "Home",
      tabMovies: "Movies",
      tabSeries: "Series",
      tabAnime: "Anime",
      tabSports: "Sports",
      sportsEntertainmentTitle: "Sports Entertainment",
      tabSaved: "Saved",
      navHomeSub: "Featured and trending rows",
      navMoviesSub: "Browse movies by genre",
      navSeriesSub: "Browse series by genre",
      navAnimeSub: "Browse anime by genre",
      navSportsSub: "Live and upcoming matches",
      savedNavLabel: "Saved ({count})",
      yourSavedTitlesCount: "Your saved titles ({count})",
      search: "Search",
      searchTitleScope: "Search {scope}",
      searchSub: "Search Movies, Series, Anime, and Sports",
      searchWithinSub: "Search within {scope}",
      fullDesign: "Full Design",
      fullDesignSub: "Return to the standard ArvlFlix website",
      language: "Language",
      switchToTagalog: "Tagalog",
      switchToEnglish: "English",
      languageSwitchSub: "Switch to Tagalog interface",
      loadingCatalog: "Loading catalog...",
      kindMovie: "Movie",
      kindSeries: "Series",
      kindAnime: "Anime",
      untitled: "Untitled",
      untitledSeries: "Untitled Series",
      untitledAnime: "Untitled Anime",
      epsCount: "{count} eps",
      save: "Save",
      saved: "Saved",
      inMyList: "In My List",
      addToMyList: "Add to My List",
      myList: "My List",
      addRemoveSaved: "Add or remove from Saved list",
      watchNow: "Watch now",
      openPreviewSub: "Open preview & details · {subtitle}",
      saveTitleFor: "Save {title}",
      featured: "FEATURED",
      ratedOf: "Rated {rating} out of 10",
      featuredPick: "Featured pick on ArvlFlix",
      seeMore: "See more >",
      seeMoreLabel: "See more",
      seeMoreTitle: "See more {label}",
      seeMoreSub: "Browse all {label}",
      seeMoreMoviesTitle: "See more Movies",
      browseAllMovies: "Browse all movies",
      browseAllSimilar: "Browse all similar titles",
      browse: "Browse",
      catSportsSub: "Live & upcoming matches",
      browseByGenre: "Browse by genre",
      globalFixturesOdds: "Global Fixtures & Odds",
      globalFixturesOddsSub: "Browse global live scores, fixtures, and odds",
      filterBy: "Filter by {label}",
      browseKindGenreSub: "Browse {genre} {kind}",
      noKindFound: "No {kind} found for {genre}.",
      failedLoadKind: "Failed to load {kind}.",
      previousBtn: "Previous",
      previousPage: "Previous Page",
      nextBtn: "Next",
      nextPage: "Next Page",
      pageOf: "Page {page}",
      goToPage: "Go to page {page}",
      globalFixturesTitle: "Global Fixtures",
      fixturesPageSub: "Live scores, fixtures & odds across global leagues",
      liveSports: "Live Sports",
      liveSportsSub: "Return to the main Sports page",
      liveOnly: "Live",
      liveNowCount: "{count} Live",
      showAllFixtures: "Show All Fixtures",
      filterLiveOnly: "Filter Live",
      showAllFixturesSub: "Show both live and upcoming matches",
      liveOnlySub: "Show only matches currently in progress",
      sportFixturesTitle: "{sport} Fixtures",
      sportLiveSub: "{count} live now · Browse {sport} leagues",
      sportBrowseSub: "Browse {sport} fixtures",
      allLeagues: "All Leagues",
      allLeaguesTitle: "{sport} — All Leagues",
      showAllCompetitions: "Show all {sport} competitions",
      liveNowSubShort: "{count} live now",
      noLiveFixtures: "No live fixtures right now. Turn off Live to see upcoming matches.",
      noFixturesSelection: "No fixtures available for this selection.",
      failedGlobalFixtures: "Failed to load global fixtures.",
      fixturesCardSub: "Browse global live scores, fixtures, odds, and streams",
      fixturesEyebrow: "All sports · All leagues",
      fixturesTitleMain: "Global Fixtures",
      fixturesAnd: "&",
      fixturesOddsWord: "Odds",
      liveStreamTag: "Live stream",
      matchCenterTag: "Match Center",
      watchTag: "Watch",
      yourSavedTitles: "Your saved titles",
      noSavedYet: "No saved titles yet.",
      typeToSearch: "Type to search...",
      typeToSearchScope: "Type to search {scope}...",
      onScreenKeyboard: "On-screen keyboard",
      keySpace: "Space",
      keyDelete: "Delete",
      keyClear: "Clear",
      popular: "Popular",
      searching: "Searching...",
      searchMinChars: "Type at least 2 characters to search",
      searchError: "Could not load search suggestions. Please try again.",
      topSuggestions: "Suggestions ({count})",
      noResultsFor: 'No results for "{query}"',
      resultsCount: "Results ({count})",
      typeKey: "Type {key}",
      queryLabel: 'Query: "{query}"',
      watchLiveStream: "Watch Live Stream",
      streamAvailableOne: "{count} Stream Available",
      streamAvailableMany: "{count} Streams Available",
      startLiveStreamCountSub: "Start live stream ({count} available)",
      matchEndedNoStream: "Match ended · No live stream",
      liveStreamNotYet: "Live stream not available yet",
      moreGlobalFixtures: "More Global Fixtures",
      relatedMatches: "Related matches",
      serverLabel: "Server",
      watchLive: "Watch live",
      playSE: "Play S{season} E{episode}",
      playEpLabel: "Play Ep {episode}",
      play: "Play",
      startPlayback: "Start playback",
      startLiveStream: "Start live stream",
      seasons: "Seasons",
      seasonChip: "Season {number}",
      seasonCountOne: "{count} Season",
      seasonCountMany: "{count} Seasons",
      seasonTitle: "{title} — Season {number}",
      selectSeason: "Select Season {number}",
      selectSeasonTitle: "Select Season",
      seasonPickerHint: "Use ↑↓ to browse · OK to select · Back to close",
      episodes: "Episodes",
      episodeLabel: "Episode",
      episodeCountOne: "{count} Episode",
      episodeCountMany: "{count} Episodes",
      nowPlaying: "NOW PLAYING",
      onDemand: "On demand",
      epChip: "Ep {number}",
      episodeNum: "Episode {number}",
      playEpisodeSub: "Play episode {number}",
      moreLikeThis: "More like this",
      moreMatches: "More matches",
      unableDetails: "Unable to load details right now.",
      liveBadge: "LIVE",
      finalBadge: "FINAL",
      upcomingBadge: "UPCOMING",
      todayAt: "TODAY · {time}",
      matchFallback: "Match",
      findingFastest: "Loading player...",
      scanningCamServers: "Scanning main servers for best stream...",
      camServerTipLead: "No video showing or no stream?",
      camServerTipAction: "Click here to switch servers.",
      servers: "Servers",
      serverColon: "Server: {label}",
      subPrefix: "Sub: {label}",
      playerSettings: "Player Settings",
      reload: "Reload",
      nextServer: "Next Server",
      nextEpisode: "Next Episode",
      hintApk: "OK Play/Pause · ◀▶ Seek ±10s · ▲ Controls · ▼ Player Settings (cursor for HD / CC / gear)",
      hintBrowser: "OK Play/Pause · ◀▶ Seek ±10s · Back: Open Controls (press again to close, again to exit)",
      instrTitle: "Watch with your remote",
      instrSubtitleBrowser: "Three buttons are all you need.",
      instrSubtitleApk: "Simple controls with your TV remote.",
      instrOk: "Play or pause",
      instrSeek: "Skip 10 seconds",
      instrSeekSub: "Left goes back, right goes forward",
      instrApkUp: "Open the controls",
      instrApkUpSub: "Servers, Subtitles, and Reload",
      instrApkDown: "Player Settings pointer",
      instrApkDownSub: "Click gear, HD, or CC inside the server player",
      instrApkBack: "Close menu or controls",
      instrApkBackSub: "Press again to exit",
      instrBack: "Open the controls",
      instrBackSub: "Press again to close them, and once more to exit",
      instrTipLeadApk: "Gear, quality, and CC",
      instrTipApk: "belong to the server's player. Press ▼ and use the pointer to click them.",
      instrTipLeadBrowser: "Servers and Subtitles",
      instrTipBrowser: "are in ArvlFlix's own controls. Buttons inside the server player (gear, HD, CC) may not work in a TV browser.",
      switchServerSub: "Switch playback server",
      subtitlesTitle: "Subtitles",
      subtitlesSub: "Select default subtitle language",
      playerSettingsSub: "Pointer appears to click HD, CC, or Settings inside this server's player",
      reloadSub: "Reload current server",
      nextServerSub: "Blank screen or lag? Switch to the next server",
      nextEpisodeSub: "Play the next episode",
      selectServer: "Select Server",
      serverMenuNote: "Switching server restarts playback from the beginning.",
      scrollUp: "Up",
      scrollDown: "Down",
      unavailableSuffix: " (unavailable)",
      serverUnavailableSub: "Currently unavailable — may still be tried",
      currentServerSub: "Current server",
      switchServer: "Switch server",
      subtitleLanguage: "Subtitle Language",
      subtitleIgnoresNote: "This server ignores the subtitle language. Your choice is saved for servers that support it — use Player Settings (pointer) ▶ CC inside this player.",
      reloadWithSub: "Reload player with {label}",
      noWorkingServer: "No working server found. Press Back to return.",
      connectingTo: "Connecting to {label}...",
      serverFailed: "{label} failed. Try another server.",
      allServersFailed: "All servers failed. Press Back to return.",
      networkErrorStream: "Network error loading stream. Press Back to return.",
      noLiveStreamYet: "No live stream available yet. Press Back to return.",
      couldNotLoadStream: "Could not load stream details. Press Back to return.",
      streamNum: "Stream {number}",
      lowEndDevices: "Low end devices",
      lowEndOn: "ON",
      lowEndOff: "OFF",
      lowEndOnSub: "Low end devices mode is ON — animations, blurs, shadows and gradients disabled",
      lowEndOffSub: "Turn on Low end devices mode to remove animations, blurs, shadows and gradients",
      upcomingUnavailableSub: "Upcoming · {time} · Available when live",
      upcomingNotLiveYet: "This game hasn't started yet. Playback unlocks once it goes live.",
      help: "Help",
      helpSub: "See what each top bar icon does",
      helpModalTitle: "TV Mode Help",
      helpModalSubtitle: "What each button in the top bar does:",
      helpLanguageTitle: "Language (Globe)",
      helpLanguageDesc: "Switch TV Mode interface language between English and Tagalog.",
      helpSearchDesc: "Search movies, series, anime, and live sports.",
      helpLowEndDesc: "Turns off animations, blurs, shadows, and gradients for smoother performance on older TVs.",
      helpFullDesignDesc: "Leave TV Mode and return to the standard ArvlFlix website.",
      helpRemoteHint: "Remote: Arrows to move · OK to select · Back to close or return",
      settingsMenu: "Settings",
      settingsMenuSub: "Low-end mode, language, help & more",
      settingsModalTitle: "Settings",
      settingsModalSubtitle: "TV Mode",
      settingsLowEndTitle: "Low-end device mode",
      settingsLowEndDesc: "Smoother on older TVs: no animations or blur",
      settingsLangTitle: "Language",
      settingsLangDesc: "Menus and buttons in TV Mode",
      settingsHelpDesc: "What each top bar icon does",
      settingsExitTitle: "Exit TV Mode",
      settingsExitDesc: "Go back to the full ArvlFlix website",
      hintMove: "Move",
      hintSelect: "Select",
      lowEndOnLabel: "On",
      lowEndOffLabel: "Off",
      close: "Close",
      update: "Update",
      updateAvailable: "Update Available",
      updateRequiredDesc: "A new version of ArvlFlix TV is available. You can update now or later.",
      updateAvailableSub: "New version v{version} is ready to install",
      updateNow: "Update now",
      notNow: "Not now",
      downloadingUpdate: "Downloading update...",
      installingUpdate: "Opening installer...",
      upToDate: "You're up to date",
      upToDateSub: "ArvlFlix TV v{version} is the latest version.",
      checkUpdateSub: "Check for ArvlFlix TV app updates",
      whatsNew: "What's new",
      updatedToVersion: "Updated to v{version}",
      ok: "OK",
      updateInstallHint: "Allow install permission when prompted, then press Back to continue.",
      updateFallbackHint: "Download started. Open ArvlFlix-TV.apk from your downloads to install.",
      updateMandatoryHint: "Remote: Press OK on Update now to install",
      tryAgain: "Try again",
      recentlyPlayed: "Recently Played",
      continueLabel: "Continue",
      continueWatchingSub: "Continue where you left off",
      resumeWatching: "Resume",
      resumeAt: "Resume at {time}",
      removeFromRecentlyPlayed: "Remove from Recently Played",
      removeTitle: "Remove {title}",
      timeLeftHoursMins: "{hours}h {mins}m left",
      timeLeftHours: "{hours}h left",
      timeLeftMins: "{mins}m left",
      animeAudioSub: "Sub",
      animeAudioDub: "Dub",
      animeAudioSubHint: "Switch to Subtitled anime servers",
      animeAudioDubHint: "Switch to English Dub anime servers",
      switchingNextServer: "{label} timed out — trying {next}...",
      sdFirstOn: "Low Quality (SD): ON",
      sdFirstOff: "Low Quality (SD): OFF",
      sdFirstSub: "Prefer lower-resolution SD streams for smoother live sports on slower internet",
      guideBtn: "Guide",
      guideBtnSub: "View controls guide for this server",
      guideTitleSuffix: "Player controls",
      guideGotIt: "Got it",
      guideReopenTip: "Open this guide again anytime with the Guide button in the top bar.",
      guideBingeSubtitle: "Every control sits on the bottom bar of the video. Here is what each one does.",
      guideBingeStuckLead: "Stuck on loading?",
      guideBingeStuckBody: "Switch the server (4) first, then lower the quality (2).",
      guideBingePlayTitle: "Playback",
      guideBingePlayDesc: "Play or pause, skip back or ahead 10 seconds, and change the volume.",
      guideBingePlayTag: "Space = play / pause",
      guideBingeHdTitle: "Video quality",
      guideBingeHdDesc: "Pick 1080p, 720p or Auto. Choose a lower quality if the video keeps pausing.",
      guideBingeHdTag: "Best for slow internet",
      guideBingeCcTitle: "Subtitles",
      guideBingeCcDesc: "Turn subtitles on or off and choose the language you want to read.",
      guideBingeCcTag: "CC button",
      guideBingeSrvTitle: "Server",
      guideBingeSrvDesc: "Video not loading? Switch to another BingeAPI server and it will usually start right away.",
      guideBingeSrvTag: "First fix to try",
      guideBingeGearTitle: "Settings",
      guideBingeGearDesc: "Change the playback speed, from 0.5x to 2x, and open extra player options.",
      guideBingeGearTag: "Gear icon",
      guideBingeFsTitle: "Fullscreen",
      guideBingeFsDesc: "Fill your whole screen, or tap again to go back to the normal view.",
      guideBingeFsTag: "Shortcut: F",
      guideVidProSubtitle: "Server switching is at the top-left cloud icon, and playback controls are on the bottom bar.",
      guideVidProStuckLead: "Stuck on loading?",
      guideVidProStuckBody: "Click the cloud icon (1) at the top-left to switch servers, or lower quality in Settings (4).",
      guideVidProSrvTitle: "Server",
      guideVidProSrvDesc: "Video not loading? Click the cloud icon at the top-left to switch VidPro servers.",
      guideVidProSrvTag: "Top-left cloud icon",
      guideVidProPlayTitle: "Playback",
      guideVidProPlayDesc: "Play or pause, skip back or ahead 10 seconds, and adjust or mute the volume.",
      guideVidProPlayTag: "Space = play / pause",
      guideVidProCcTitle: "Subtitles",
      guideVidProCcDesc: "Turn subtitles on or off and choose the language you want to read.",
      guideVidProCcTag: "CC button",
      guideVidProGearTitle: "Settings & quality",
      guideVidProGearDesc: "Change video resolution (1080p, 720p, Auto), playback speed, and audio.",
      guideVidProGearTag: "Gear icon",
      guideVidProPipTitle: "Mini player",
      guideVidProPipDesc: "Pop the video out into a small floating picture-in-picture window.",
      guideVidProPipTag: "Picture-in-Picture",
      guideVidProFsTitle: "Fullscreen",
      guideVidProFsDesc: "Fill your whole screen, or tap again to go back to the normal view.",
      guideVidProFsTag: "Shortcut: F",
      vidProPlayReminderTitle: "Click Play to start",
      guideEmbedWaveSubtitle: "Audio language and cloud servers are at the top-right; speed, subtitles, and fullscreen are on the bottom-right.",
      guideEmbedWaveStuckLead: "Stuck on loading?",
      guideEmbedWaveStuckBody: "Click the top-right cloud server (2) to switch mirrors, or change Audio (1) if the language is wrong.",
      guideEmbedWaveAudioTitle: "Audio language",
      guideEmbedWaveAudioDesc: "Switch between Original Audio and other dubbed languages if available.",
      guideEmbedWaveAudioTag: "Top-right audio",
      guideEmbedWaveSrvTitle: "Server / Mirror",
      guideEmbedWaveSrvDesc: "Video not loading or buffering? Click the top-right cloud button to switch EmbedWave servers.",
      guideEmbedWaveSrvTag: "Top-right cloud",
      guideEmbedWaveSpdTitle: "Speed",
      guideEmbedWaveSpdDesc: "Change how fast or slow the video plays, from 0.5x up to 2x.",
      guideEmbedWaveSpdTag: "Speed button",
      guideEmbedWaveCcTitle: "Subtitles",
      guideEmbedWaveCcDesc: "Turn subtitles on or off and pick the caption language you want to read.",
      guideEmbedWaveCcTag: "Subtitles button",
      guideEmbedWaveFsTitle: "Fullscreen",
      guideEmbedWaveFsDesc: "Fill your whole screen, or tap again to go back to the normal view.",
      guideEmbedWaveFsTag: "Shortcut: F",
      guideVidLinkSubtitle: "Every control sits cleanly along the bottom bar of the video. Here is what each one does.",
      guideVidLinkStuckLead: "Stuck on loading?",
      guideVidLinkStuckBody: "Lower quality in Settings (3) or switch to another server using the Server button in the top bar.",
      guideVidLinkPlayTitle: "Playback & volume",
      guideVidLinkPlayDesc: "Play or pause the video and mute or slide to adjust the volume.",
      guideVidLinkPlayTag: "Space = play / pause",
      guideVidLinkCcTitle: "Subtitles",
      guideVidLinkCcDesc: "Turn subtitles on or off and choose the caption language you want to read.",
      guideVidLinkCcTag: "CC button",
      guideVidLinkGearTitle: "Settings & quality",
      guideVidLinkGearDesc: "Change video resolution (1080p, 720p, Auto), playback speed, and audio.",
      guideVidLinkGearTag: "Gear icon",
      guideVidLinkPipTitle: "Mini player",
      guideVidLinkPipDesc: "Pop the video out into a small floating picture-in-picture window.",
      guideVidLinkPipTag: "Picture-in-Picture",
      guideVidLinkFsTitle: "Fullscreen",
      guideVidLinkFsDesc: "Fill your whole screen, or tap again to go back to the normal view.",
      guideVidLinkFsTag: "Shortcut: F",
      guideMegaPlaySubtitle: "Every control sits cleanly along the bottom bar of the video. Here is what each one does.",
      guideMegaPlayStuckLead: "Stuck on loading?",
      guideMegaPlayStuckBody: "Lower quality in Settings (4) or switch to another server using the Server button in the top bar.",
      guideMegaPlayPlayTitle: "Playback & volume",
      guideMegaPlayPlayDesc: "Play or pause the video and mute or adjust the volume.",
      guideMegaPlayPlayTag: "Space = play / pause",
      guideMegaPlaySkipTitle: "Skip 10s",
      guideMegaPlaySkipDesc: "Jump backward or forward 10 seconds at a time.",
      guideMegaPlaySkipTag: "-10s / +10s buttons",
      guideMegaPlayCcTitle: "Subtitles",
      guideMegaPlayCcDesc: "Turn subtitles on or off and choose the caption language you want to read.",
      guideMegaPlayCcTag: "CC button",
      guideMegaPlayGearTitle: "Settings & quality",
      guideMegaPlayGearDesc: "Change video resolution (1080p, 720p, Auto) and playback speed.",
      guideMegaPlayGearTag: "Gear icon",
      guideMegaPlayPipTitle: "Mini player",
      guideMegaPlayPipDesc: "Pop the video out into a small floating picture-in-picture window.",
      guideMegaPlayPipTag: "Picture-in-Picture",
      guideMegaPlayFsTitle: "Fullscreen",
      guideMegaPlayFsDesc: "Fill your whole screen, or tap again to go back to the normal view.",
      guideMegaPlayFsTag: "Shortcut: F",
    },
    tl: {
      back: "Bumalik",
      returnPrev: "Bumalik sa nakaraang pahina",
      returnToDetails: "Bumalik sa mga detalye",
      tabHome: "Home",
      tabMovies: "Mga Pelikula",
      tabSeries: "Mga Serye",
      tabAnime: "Anime",
      tabSports: "Sports",
      sportsEntertainmentTitle: "Sports Entertainment",
      tabSaved: "Na-save",
      navHomeSub: "Mga tampok at trending na hilera",
      navMoviesSub: "Mag-browse ng mga pelikula ayon sa genre",
      navSeriesSub: "Mag-browse ng mga serye ayon sa genre",
      navAnimeSub: "Mag-browse ng anime ayon sa genre",
      navSportsSub: "Mga live at paparating na laban",
      savedNavLabel: "Na-save ({count})",
      yourSavedTitlesCount: "Ang iyong mga na-save na titulo ({count})",
      search: "Maghanap",
      searchTitleScope: "Maghanap ng {scope}",
      searchSub: "Maghanap ng Mga Pelikula, Mga Serye, Anime, at Sports",
      searchWithinSub: "Maghanap sa {scope}",
      fullDesign: "Buong Disenyo",
      fullDesignSub: "Bumalik sa karaniwang ArvlFlix website",
      language: "Wika",
      switchToTagalog: "Tagalog",
      switchToEnglish: "English",
      languageSwitchSub: "Lumipat sa English na interface",
      loadingCatalog: "Naglo-load ng catalog...",
      kindMovie: "Pelikula",
      kindSeries: "Serye",
      kindAnime: "Anime",
      untitled: "Walang Pamagat",
      untitledSeries: "Walang Pamagat na Serye",
      untitledAnime: "Walang Pamagat na Anime",
      epsCount: "{count} ep",
      save: "I-save",
      saved: "Na-save",
      inMyList: "Nasa Listahan Ko",
      addToMyList: "Idagdag sa Listahan Ko",
      myList: "Listahan Ko",
      addRemoveSaved: "Idagdag o alisin sa Listahan ng Na-save",
      watchNow: "Panoorin na",
      openPreviewSub: "Buksan ang preview at detalye · {subtitle}",
      saveTitleFor: "I-save ang {title}",
      featured: "TAMPOK",
      ratedOf: "Na-rate ng {rating} sa 10",
      featuredPick: "Tampok na pinili sa ArvlFlix",
      seeMore: "Tingnan pa >",
      seeMoreLabel: "Tingnan pa",
      seeMoreTitle: "Tingnan pa ang {label}",
      seeMoreSub: "I-browse lahat ng {label}",
      seeMoreMoviesTitle: "Tingnan pa ang Mga Pelikula",
      browseAllMovies: "I-browse lahat ng mga pelikula",
      browseAllSimilar: "I-browse lahat ng katulad",
      browse: "Mag-browse",
      catSportsSub: "Mga live at paparating na laban",
      browseByGenre: "Mag-browse ayon sa genre",
      globalFixturesOdds: "Global na mga Labanan at Odds",
      globalFixturesOddsSub: "I-browse ang global live scores, mga laban, at odds",
      filterBy: "I-filter ayon sa {label}",
      browseKindGenreSub: "I-browse ang mga {kind} na {genre}",
      noKindFound: "Walang nahanap na {kind} para sa {genre}.",
      failedLoadKind: "Hindi na-load ang {kind}.",
      previousBtn: "Nakaraan",
      previousPage: "Nakaraang Pahina",
      nextBtn: "Susunod",
      nextPage: "Susunod na Pahina",
      pageOf: "Pahina {page}",
      goToPage: "Pumunta sa pahina {page}",
      globalFixturesTitle: "Global na mga Labanan",
      fixturesPageSub: "Live scores, mga laban at odds sa mga liga sa buong mundo",
      liveSports: "Live Sports",
      liveSportsSub: "Bumalik sa pangunahing page ng Sports",
      liveOnly: "Live",
      liveNowCount: "{count} Live",
      showAllFixtures: "Ipakita Lahat ng mga Laban",
      filterLiveOnly: "I-filter ang Live",
      showAllFixturesSub: "Ipakita ang live at paparating na mga laban",
      liveOnlySub: "Ipakita lang ang mga laban na kasalukuyang nilalaro",
      sportFixturesTitle: "Mga laban sa {sport}",
      sportLiveSub: "{count} live ngayon · I-browse ang mga liga ng {sport}",
      sportBrowseSub: "I-browse ang mga laban sa {sport}",
      allLeagues: "Lahat ng Liga",
      allLeaguesTitle: "{sport} — Lahat ng Liga",
      showAllCompetitions: "Ipakita lahat ng kompetisyon ng {sport}",
      liveNowSubShort: "{count} live ngayon",
      noLiveFixtures: "Walang live na laban ngayon. I-off ang Live upang makita ang paparating na mga laban.",
      noFixturesSelection: "Walang available na laban para sa napiling ito.",
      failedGlobalFixtures: "Hindi na-load ang global na mga laban.",
      fixturesCardSub: "I-browse ang global live scores, mga laban, odds, at streams",
      fixturesEyebrow: "Lahat ng sports · Lahat ng liga",
      fixturesTitleMain: "Global na mga Labanan",
      fixturesAnd: "at",
      fixturesOddsWord: "Odds",
      liveStreamTag: "Live stream",
      matchCenterTag: "Match Center",
      watchTag: "Panoorin",
      yourSavedTitles: "Ang iyong mga na-save na titulo",
      noSavedYet: "Wala pang na-save na titulo.",
      typeToSearch: "I-type upang maghanap...",
      typeToSearchScope: "I-type upang maghanap ng {scope}...",
      onScreenKeyboard: "On-screen keyboard",
      keySpace: "Space",
      keyDelete: "Burahin",
      keyClear: "I-clear",
      popular: "Sikat",
      searching: "Naghahanap...",
      searchMinChars: "Mag-type ng hindi bababa sa 2 letra upang maghanap",
      searchError: "Hindi ma-load ang mga mungkahi sa paghahanap. Pakisubukan muli.",
      topSuggestions: "Mga Mungkahi ({count})",
      noResultsFor: 'Walang resulta para sa "{query}"',
      resultsCount: "Mga Resulta ({count})",
      typeKey: "I-type ang {key}",
      queryLabel: 'Hinahanap: "{query}"',
      watchLiveStream: "Panoorin ang Live Stream",
      streamAvailableOne: "{count} na Stream ang Available",
      streamAvailableMany: "{count} na Stream ang Available",
      startLiveStreamCountSub: "Simulan ang live stream ({count} available)",
      matchEndedNoStream: "Tapos na ang laban · Walang live stream",
      liveStreamNotYet: "Hindi pa available ang live stream",
      moreGlobalFixtures: "Dagdag pang Global na mga Labanan",
      relatedMatches: "Mga Kaugnay na Laban",
      serverLabel: "Server",
      watchLive: "Panoorin nang live",
      playSE: "Panoorin ang S{season} E{episode}",
      playEpLabel: "Panoorin ang Ep {episode}",
      play: "Panoorin",
      startPlayback: "Simulan ang playback",
      startLiveStream: "Simulan ang live stream",
      seasons: "Mga Season",
      seasonChip: "Season {number}",
      seasonCountOne: "{count} Season",
      seasonCountMany: "{count} na Season",
      seasonTitle: "{title} — Season {number}",
      selectSeason: "Piliin ang Season {number}",
      selectSeasonTitle: "Pumili ng Season",
      seasonPickerHint: "Gamitin ang ↑↓ · OK para pumili · Back para isara",
      episodes: "Mga Episode",
      episodeLabel: "Episode",
      episodeCountOne: "{count} Episode",
      episodeCountMany: "{count} na Episode",
      nowPlaying: "NOW PLAYING",
      onDemand: "On demand",
      epChip: "Ep {number}",
      episodeNum: "Episode {number}",
      playEpisodeSub: "Panoorin ang episode {number}",
      moreLikeThis: "Dagdag pa rito",
      moreMatches: "Dagdag pang mga laban",
      unableDetails: "Hindi ma-load ang mga detalye ngayon.",
      liveBadge: "LIVE",
      finalBadge: "TAPOS",
      upcomingBadge: "PAPARATING",
      todayAt: "NGAYON · {time}",
      matchFallback: "Laban",
      findingFastest: "Nilo-load ang player...",
      scanningCamServers: "Sinusuri ang mga pangunahing server para sa pinakamalinaw na stream...",
      camServerTipLead: "Walang lumalabas na video o stream?",
      camServerTipAction: "Pindutin dito para magpalit ng server.",
      servers: "Mga Server",
      serverColon: "Server: {label}",
      subPrefix: "Sub: {label}",
      playerSettings: "Mga Setting ng Player",
      reload: "I-reload",
      nextServer: "Susunod na Server",
      nextEpisode: "Susunod na Episode",
      hintApk: "OK Play/Pause · ◀▶±10s · ▲ Mga Control · ▼ Mga Setting ng Player (cursor para sa HD / CC / gear)",
      hintBrowser: "OK Play/Pause · ◀▶±10s · Back: Buksan ang Mga Control (pindutin ulit upang isara, ulit upang lumabas)",
      instrTitle: "Manood gamit ang remote mo",
      instrSubtitleBrowser: "Tatlong button lang ang kailangan mo.",
      instrSubtitleApk: "Simpleng mga control gamit ang TV remote mo.",
      instrOk: "Play o pause",
      instrSeek: "Laktawan ng 10 segundo",
      instrSeekSub: "Kaliwa para bumalik, kanan para umabante",
      instrApkUp: "Buksan ang mga control",
      instrApkUpSub: "Mga Server, Subtitle, at I-reload",
      instrApkDown: "Pointer ng Mga Setting ng Player",
      instrApkDownSub: "I-click ang gear, HD, o CC sa loob ng server player",
      instrApkBack: "Isara ang menu o mga control",
      instrApkBackSub: "Pindutin ulit upang lumabas",
      instrBack: "Buksan ang mga control",
      instrBackSub: "Pindutin ulit upang isara, at isa pa upang lumabas",
      instrTipLeadApk: "Ang gear, kalidad, at CC",
      instrTipApk: "ay bahagi ng player ng server. Pindutin ang ▼ at gamitin ang pointer upang i-click ang mga ito.",
      instrTipLeadBrowser: "Ang Mga Server at Subtitle",
      instrTipBrowser: "ay nasa sariling mga control ng ArvlFlix. Maaaring hindi gumana ang mga button sa loob ng server player (gear, HD, CC) sa TV browser.",
      switchServerSub: "Palitan ang playback server",
      subtitlesTitle: "Subtitle",
      subtitlesSub: "Piliin ang default na wika ng subtitle",
      playerSettingsSub: "Lalabas ang pointer upang i-click ang HD, CC, o Settings sa loob ng player ng server na ito",
      reloadSub: "I-reload ang kasalukuyang server",
      nextServerSub: "Lumipat sa susunod na server (magsisimula ulit ang playback)",
      nextEpisodeSub: "Panoorin ang susunod na episode",
      selectServer: "Pumili ng Server",
      serverMenuNote: "Ang pagpapalit ng server ay magsisimula ulit ng playback mula sa simula.",
      scrollUp: "Taas",
      scrollDown: "Baba",
      unavailableSuffix: " (hindi available)",
      serverUnavailableSub: "Hindi available ngayon — maaari pa ring subukan",
      currentServerSub: "Kasalukuyang server",
      switchServer: "Palitan ang server",
      subtitleLanguage: "Wika ng Subtitle",
      subtitleIgnoresNote: "Hindi sinusunod ng server na ito ang wika ng subtitle. Naka-save ang iyong pinili para sa mga server na sumusuporta rito — gamitin ang Mga Setting ng Player (pointer) ▶ CC sa loob ng player na ito.",
      reloadWithSub: "I-reload ang player gamit ang {label}",
      noWorkingServer: "Walang nahanap na gumaganang server. Pindutin ang Back upang bumalik.",
      connectingTo: "Kumokonekta sa {label}...",
      serverFailed: "Nabigo ang {label}. Subukan ang ibang server.",
      allServersFailed: "Nabigo ang lahat ng server. Pindutin ang Back upang bumalik.",
      networkErrorStream: "Error sa network sa pag-load ng stream. Pindutin ang Back upang bumalik.",
      noLiveStreamYet: "Wala pang available na live stream. Pindutin ang Back upang bumalik.",
      couldNotLoadStream: "Hindi ma-load ang mga detalye ng stream. Pindutin ang Back upang bumalik.",
      streamNum: "Stream {number}",
      lowEndDevices: "Low end devices",
      lowEndOn: "ON",
      lowEndOff: "OFF",
      lowEndOnSub: "Naka-ON ang Low end devices — nakapatay ang animations, blur, shadow at gradient",
      lowEndOffSub: "I-on ang Low end devices upang alisin ang animations, blur, shadow at gradient",
      upcomingUnavailableSub: "Paparating · {time} · Mapapanood kapag live na",
      upcomingNotLiveYet: "Hindi pa nagsisimula ang laban na ito. Magiging available ang playback kapag live na.",
      help: "Tulong",
      helpSub: "Tingnan ang gamit ng bawat icon sa top bar",
      helpModalTitle: "Tulong sa TV Mode",
      helpModalSubtitle: "Ang gamit ng bawat button sa top bar:",
      helpLanguageTitle: "Wika (Globo)",
      helpLanguageDesc: "Palitan ang wika ng TV Mode sa pagitan ng English at Tagalog.",
      helpSearchDesc: "Maghanap ng mga pelikula, serye, anime, at live sports.",
      helpLowEndDesc: "Pinapatay ang animations, blur, shadow, at gradient para mas mabilis sa lumang TV.",
      helpFullDesignDesc: "Lumabas sa TV Mode at bumalik sa karaniwang ArvlFlix website.",
      helpRemoteHint: "Remote: Arrows upang gumalaw · OK upang pumili · Back upang isara o bumalik",
      settingsMenu: "Mga Setting",
      settingsMenuSub: "Low-end mode, wika, tulong at iba pa",
      settingsModalTitle: "Mga Setting",
      settingsModalSubtitle: "TV Mode",
      settingsLowEndTitle: "Low-end device mode",
      settingsLowEndDesc: "Mas mabilis sa lumang TV: walang animations o blur",
      settingsLangTitle: "Wika",
      settingsLangDesc: "Mga menu at button sa TV Mode",
      settingsHelpDesc: "Ang gamit ng bawat icon sa top bar",
      settingsExitTitle: "Lumabas sa TV Mode",
      settingsExitDesc: "Bumalik sa kumpletong ArvlFlix website",
      hintMove: "Gumalaw",
      hintSelect: "Pumili",
      lowEndOnLabel: "On",
      lowEndOffLabel: "Off",
      close: "Isara",
      update: "Update",
      updateAvailable: "May Bagong Update",
      updateRequiredDesc: "May bagong bersyon ng ArvlFlix TV. Pwede ka nang mag-update o mamaya na.",
      updateAvailableSub: "Handa nang i-install ang bagong bersyon v{version}",
      updateNow: "I-update ngayon",
      notNow: "Mamaya na",
      downloadingUpdate: "Dina-download ang update...",
      installingUpdate: "Binubuksan ang installer...",
      upToDate: "Nasa pinakabagong bersyon na",
      upToDateSub: "Ang ArvlFlix TV v{version} ang pinakabagong bersyon.",
      checkUpdateSub: "Suriin kung may bagong update ng ArvlFlix TV",
      whatsNew: "Mga bagong pagbabago",
      updatedToVersion: "Na-update na sa v{version}",
      ok: "OK",
      updateInstallHint: "Payagan ang install permission, tapos pindutin ang Back para magpatuloy.",
      updateFallbackHint: "Nagsimula na ang download. Buksan ang ArvlFlix-TV.apk sa downloads para i-install.",
      updateMandatoryHint: "Remote: Pindutin ang OK sa I-update ngayon para mag-install",
      tryAgain: "Subukan muli",
      recentlyPlayed: "Kamakailang Pinanood",
      continueLabel: "Ituloy",
      continueWatchingSub: "Ituloy kung saan ka tumigil",
      resumeWatching: "Ituloy",
      resumeAt: "Ituloy sa {time}",
      removeFromRecentlyPlayed: "Alisin sa Kamakailang Pinanood",
      removeTitle: "Alisin ang {title}",
      timeLeftHoursMins: "{hours}h {mins}m pa",
      timeLeftHours: "{hours}h pa",
      timeLeftMins: "{mins}m pa",
      animeAudioSub: "Sub",
      animeAudioDub: "Dub",
      animeAudioSubHint: "Lumipat sa mga Subtitled na anime server",
      animeAudioDubHint: "Lumipat sa mga English Dub na anime server",
      switchingNextServer: "Nag-timeout ang {label} — sinusubukan ang {next}...",
      sdFirstOn: "Mababang Kalidad (SD): ON",
      sdFirstOff: "Mababang Kalidad (SD): OFF",
      sdFirstSub: "Unahin ang mas mababang kalidad na SD stream para mas tuloy-tuloy sa mabagal na internet",
      guideBtn: "Gabay",
      guideBtnSub: "Tingnan ang gabay sa mga control ng server na ito",
      guideTitleSuffix: "Mga control ng player",
      guideGotIt: "Nakuha ko",
      guideReopenTip: "Buksan ulit ang gabay na ito anumang oras gamit ang Gabay button sa itaas.",
      guideBingeSubtitle: "Nasa ibabang bar ng video ang lahat ng control. Heto ang gamit ng bawat isa.",
      guideBingeStuckLead: "Hindi naglo-load?",
      guideBingeStuckBody: "Palitan muna ang server (4), pagkatapos ay babaan ang kalidad (2).",
      guideBingePlayTitle: "Playback",
      guideBingePlayDesc: "Mag-play o pause, umatras o umabante ng 10 segundo, at ayusin ang volume.",
      guideBingePlayTag: "Space = play / pause",
      guideBingeHdTitle: "Kalidad ng video",
      guideBingeHdDesc: "Pumili ng 1080p, 720p o Auto. Pumili ng mas mababa kung nagpuputol-putol.",
      guideBingeHdTag: "Para sa mabagal na net",
      guideBingeCcTitle: "Subtitles",
      guideBingeCcDesc: "I-on o i-off ang subtitles at piliin ang wikang gusto mong basahin.",
      guideBingeCcTag: "CC button",
      guideBingeSrvTitle: "Server",
      guideBingeSrvDesc: "Hindi naglo-load? Lumipat sa ibang BingeAPI server at karaniwang gagana agad.",
      guideBingeSrvTag: "Unang subukan",
      guideBingeGearTitle: "Settings",
      guideBingeGearDesc: "Palitan ang bilis ng video mula 0.5x hanggang 2x at iba pang opsyon ng player.",
      guideBingeGearTag: "Gear icon",
      guideBingeFsTitle: "Fullscreen",
      guideBingeFsDesc: "Punuin ang buong screen, o pindutin ulit para bumalik sa normal na view.",
      guideBingeFsTag: "Shortcut: F",
      guideVidProSubtitle: "Nasa cloud icon sa itaas-kaliwa ang pagpalit ng server, at nasa ibabang bar ang playback controls.",
      guideVidProStuckLead: "Hindi naglo-load?",
      guideVidProStuckBody: "Pindutin ang cloud icon (1) sa itaas-kaliwa upang magpalit ng server, o babaan ang kalidad sa Settings (4).",
      guideVidProSrvTitle: "Server",
      guideVidProSrvDesc: "Hindi naglo-load? Pindutin ang cloud icon sa itaas-kaliwa upang lumipat ng VidPro server.",
      guideVidProSrvTag: "Cloud icon sa itaas",
      guideVidProPlayTitle: "Playback",
      guideVidProPlayDesc: "Mag-play o pause, umatras o umabante ng 10 segundo, at ayusin o i-mute ang volume.",
      guideVidProPlayTag: "Space = play / pause",
      guideVidProCcTitle: "Subtitles",
      guideVidProCcDesc: "I-on o i-off ang subtitles at piliin ang wikang gusto mong basahin.",
      guideVidProCcTag: "CC button",
      guideVidProGearTitle: "Settings at kalidad",
      guideVidProGearDesc: "Palitan ang kalidad ng video (1080p, 720p, Auto), bilis ng playback, at audio.",
      guideVidProGearTag: "Gear icon",
      guideVidProPipTitle: "Mini player",
      guideVidProPipDesc: "I-pop out ang video sa maliit na lumulutang na picture-in-picture window.",
      guideVidProPipTag: "Picture-in-Picture",
      guideVidProFsTitle: "Fullscreen",
      guideVidProFsDesc: "Punuin ang buong screen, o pindutin ulit para bumalik sa normal na view.",
      guideVidProFsTag: "Shortcut: F",
      vidProPlayReminderTitle: "Pindutin ang Play",
      guideEmbedWaveSubtitle: "Nasa itaas-kanan ang wika ng audio at mga cloud server; nasa ibaba-kanan naman ang speed, subtitles, at fullscreen.",
      guideEmbedWaveStuckLead: "Hindi naglo-load?",
      guideEmbedWaveStuckBody: "Pindutin ang cloud server (2) sa itaas-kanan upang magpalit ng mirror, o palitan ang Audio (1) kung mali ang wika.",
      guideEmbedWaveAudioTitle: "Wika ng audio",
      guideEmbedWaveAudioDesc: "Lumipat sa Original Audio o ibang dubbed na wika kung available.",
      guideEmbedWaveAudioTag: "Audio sa itaas-kanan",
      guideEmbedWaveSrvTitle: "Server / Mirror",
      guideEmbedWaveSrvDesc: "Hindi naglo-load o nagba-buffer? Pindutin ang cloud button sa itaas-kanan upang magpalit ng server.",
      guideEmbedWaveSrvTag: "Cloud sa itaas-kanan",
      guideEmbedWaveSpdTitle: "Bilis (Speed)",
      guideEmbedWaveSpdDesc: "Palitan kung gaano kabilis o kabagal ang video, mula 0.5x hanggang 2x.",
      guideEmbedWaveSpdTag: "Speed button",
      guideEmbedWaveCcTitle: "Subtitles",
      guideEmbedWaveCcDesc: "I-on o i-off ang subtitles at piliin ang wikang gusto mong basahin.",
      guideEmbedWaveCcTag: "Subtitles button",
      guideEmbedWaveFsTitle: "Fullscreen",
      guideEmbedWaveFsDesc: "Punuin ang buong screen, o pindutin ulit para bumalik sa normal na view.",
      guideEmbedWaveFsTag: "Shortcut: F",
      guideVidLinkSubtitle: "Nasa ibabang bar ng video ang lahat ng control. Heto ang gamit ng bawat isa.",
      guideVidLinkStuckLead: "Hindi naglo-load?",
      guideVidLinkStuckBody: "Babaan ang kalidad sa Settings (3) o lumipat ng ibang server gamit ang Server button sa itaas.",
      guideVidLinkPlayTitle: "Playback at volume",
      guideVidLinkPlayDesc: "I-play o i-pause ang video at i-mute o i-slide para ayusin ang volume.",
      guideVidLinkPlayTag: "Space = play / pause",
      guideVidLinkCcTitle: "Subtitles",
      guideVidLinkCcDesc: "I-on o i-off ang subtitles at piliin ang wikang gusto mong basahin.",
      guideVidLinkCcTag: "CC button",
      guideVidLinkGearTitle: "Settings at kalidad",
      guideVidLinkGearDesc: "Palitan ang kalidad ng video (1080p, 720p, Auto), bilis ng playback, at audio.",
      guideVidLinkGearTag: "Gear icon",
      guideVidLinkPipTitle: "Mini player",
      guideVidLinkPipDesc: "I-pop out ang video sa maliit na lumulutang na picture-in-picture window.",
      guideVidLinkPipTag: "Picture-in-Picture",
      guideVidLinkFsTitle: "Fullscreen",
      guideVidLinkFsDesc: "Punuin ang buong screen, o pindutin ulit para bumalik sa normal na view.",
      guideVidLinkFsTag: "Shortcut: F",
      guideMegaPlaySubtitle: "Nasa ibabang bar ng video ang lahat ng control. Heto ang gamit ng bawat isa.",
      guideMegaPlayStuckLead: "Hindi naglo-load?",
      guideMegaPlayStuckBody: "Babaan ang kalidad sa Settings (4) o lumipat ng ibang server gamit ang Server button sa itaas.",
      guideMegaPlayPlayTitle: "Playback at volume",
      guideMegaPlayPlayDesc: "I-play o i-pause ang video at i-mute o ayusin ang volume.",
      guideMegaPlayPlayTag: "Space = play / pause",
      guideMegaPlaySkipTitle: "Laktaw 10s",
      guideMegaPlaySkipDesc: "Umatras o umabante nang 10 segundo sa bawat pindot.",
      guideMegaPlaySkipTag: "-10s / +10s buttons",
      guideMegaPlayCcTitle: "Subtitles",
      guideMegaPlayCcDesc: "I-on o i-off ang subtitles at piliin ang wikang gusto mong basahin.",
      guideMegaPlayCcTag: "CC button",
      guideMegaPlayGearTitle: "Settings at kalidad",
      guideMegaPlayGearDesc: "Palitan ang kalidad ng video (1080p, 720p, Auto) at bilis ng playback.",
      guideMegaPlayGearTag: "Gear icon",
      guideMegaPlayPipTitle: "Mini player",
      guideMegaPlayPipDesc: "I-pop out ang video sa maliit na lumulutang na picture-in-picture window.",
      guideMegaPlayPipTag: "Picture-in-Picture",
      guideMegaPlayFsTitle: "Fullscreen",
      guideMegaPlayFsDesc: "Punuin ang buong screen, o pindutin ulit para bumalik sa normal na view.",
      guideMegaPlayFsTag: "Shortcut: F",
    },
  };

  // Display-only Tagalog genre labels. The stored/API values stay English.
  var TV_GENRE_LABELS_TL = {
    All: "Lahat",
    Action: "Aksyon",
    Comedy: "Komedya",
    Horror: "Katakutan",
    Romance: "Romansa",
    Adventure: "Pakikipagsapalaran",
    Animation: "Animasyon",
    Crime: "Krimen",
    Fantasy: "Pantasiya",
  };

  function normalizeTvUiLang(code) {
    var clean = String(code || "").trim().toLowerCase();
    return clean === "tl" || clean === "fil" || clean === "tagalog" ? "tl" : "en";
  }

  function getTvUiString(lang, key) {
    var dict = TV_UI_STRINGS[normalizeTvUiLang(lang)] || TV_UI_STRINGS.en;
    if (dict[key] !== undefined) return dict[key];
    if (TV_UI_STRINGS.en[key] !== undefined) return TV_UI_STRINGS.en[key];
    return key;
  }

  function uiText(key, replacements) {
    var template = getTvUiString(currentUiLang, key);
    if (!replacements) return template;
    return template.replace(/\{(\w+)\}/g, function (match, name) {
      return replacements[name] !== undefined ? replacements[name] : match;
    });
  }

  function formatTvGenreLabel(lang, value) {
    var label = String(value || "");
    if (normalizeTvUiLang(lang) !== "tl") return label;
    return TV_GENRE_LABELS_TL[label] || label;
  }

  function getTvGenreDisplayLabel(value) {
    return formatTvGenreLabel(currentUiLang, value);
  }

  // ---------- Pure Helpers (exported for unit tests) ----------

  function toSmallPoster(url) {
    if (!url || typeof url !== "string") return "";
    if (url.indexOf("image.tmdb.org/t/p/") !== -1) {
      return url.replace(/\/t\/p\/(?:original|w\d+)\//, "/t/p/w500/");
    }
    if (url.indexOf("/poster/small/") !== -1 || url.indexOf("/poster/medium/") !== -1) {
      return url.replace(/\/poster\/(?:small|medium)\//, "/poster/big/");
    }
    return url;
  }

  function toSmallBackdrop(url) {
    if (!url || typeof url !== "string") return "";
    if (url.indexOf("image.tmdb.org/t/p/") !== -1) {
      return url.replace(/\/t\/p\/(?:original|w\d+)\//, "/t/p/w500/");
    }
    return url;
  }

  function toHeroBackdrop(url, lowEnd) {
    if (!url || typeof url !== "string") return "";
    if (url.indexOf("image.tmdb.org/t/p/") !== -1) {
      var targetSize = lowEnd ? "/t/p/w780/" : "/t/p/w1280/";
      return url.replace(/\/t\/p\/(?:original|w\d+)\//, targetSize);
    }
    return url;
  }

  function normalizeImageIdentity(url) {
    if (!url || typeof url !== "string") return "";
    var trimmed = url.trim();
    if (!trimmed) return "";
    if (trimmed.indexOf("image.tmdb.org/t/p/") !== -1) {
      return trimmed.replace(/\/t\/p\/(?:original|w\d+)\//, "/t/p/_/");
    }
    return trimmed;
  }

  function pickDistinctBackdrop(item, kind, lowEnd) {
    if (!item || typeof item !== "object") return "";
    var posterKeys = {};
    var posterSources = [
      item.medium_cover_image,
      item.large_cover_image,
      item.poster,
    ];
    for (var pi = 0; pi < posterSources.length; pi++) {
      var pKey = normalizeImageIdentity(posterSources[pi]);
      if (pKey) posterKeys[pKey] = true;
    }

    var candidates =
      kind === "movie"
        ? [
            item.background_image_original,
            item.background_image,
            item.large_screenshot_image1,
            item.large_screenshot_image2,
            item.large_screenshot_image3,
          ]
        : kind === "series" || kind === "anime"
          ? [item.backdrop]
          : [];

    for (var bi = 0; bi < candidates.length; bi++) {
      var cand = candidates[bi];
      var cKey = normalizeImageIdentity(cand);
      if (!cKey || posterKeys[cKey]) continue;
      var sized = toHeroBackdrop(cand, !!lowEnd);
      if (sized) return sized;
    }
    return "";
  }

  function getHomeRowLimit(lowEnd) {
    return lowEnd ? LOW_END_HOME_ROW_LIMIT : HOME_ROW_LIMIT;
  }

  function getPosterPageSize(lowEnd) {
    return lowEnd ? LOW_END_POSTER_PAGE_SIZE : POSTER_PAGE_SIZE;
  }

  function getSportsPageSize(lowEnd) {
    return lowEnd ? LOW_END_SPORTS_PAGE_SIZE : SPORTS_PAGE_SIZE;
  }

  function clamp(value, min, max) {
    if (max < min) return min;
    if (value < min) return min;
    if (value > max) return max;
    return value;
  }

  function moveFocusCoords(rows, row, col, direction) {
    if (!rows || rows.length === 0) return { row: 0, col: 0 };
    var r = clamp(row, 0, rows.length - 1);
    var currentRow = rows[r] || [];
    var c = clamp(col, 0, Math.max(0, currentRow.length - 1));

    if (direction === "left") {
      c = clamp(c - 1, 0, Math.max(0, currentRow.length - 1));
    } else if (direction === "right") {
      c = clamp(c + 1, 0, Math.max(0, currentRow.length - 1));
    } else if (direction === "up") {
      if (r > 0) {
        r = r - 1;
        c = rows[r] && rows[r]._resetColOnEnter ? 0 : clamp(c, 0, Math.max(0, (rows[r] || []).length - 1));
      }
    } else if (direction === "down") {
      if (r < rows.length - 1) {
        var resetDown = Boolean(currentRow._resetColOnLeaveDown);
        r = r + 1;
        c =
          resetDown || (rows[r] && rows[r]._resetColOnEnter)
            ? 0
            : clamp(c, 0, Math.max(0, (rows[r] || []).length - 1));
      }
    }
    return { row: r, col: c };
  }

  function classifyRemoteKey(event) {
    var key = event.key || "";
    var code = event.keyCode || event.which || 0;
    if (key === "ArrowLeft" || code === 37) return "left";
    if (key === "ArrowRight" || code === 39) return "right";
    if (key === "ArrowUp" || code === 38) return "up";
    if (key === "ArrowDown" || code === 40) return "down";
    if (key === "Enter" || key === "Select" || code === 13) return "ok";
    if (
      key === "Escape" ||
      key === "GoBack" ||
      key === "BrowserBack" ||
      key === "XF86Back" ||
      code === 27 ||
      code === TIZEN_BACK ||
      code === WEBOS_BACK
    ) {
      return "back";
    }
    if (key === "Backspace" || code === 8) return "backspace";
    if (key === "MediaPlayPause" || key === "MediaPlay" || key === "MediaPause") return "playpause";
    if (key === "MediaFastForward") return "ff";
    if (key === "MediaRewind") return "rew";
    return null;
  }

  function getNavTabIndex(activeTab) {
    // Top row order: TV_NAV_TABS (0..4), Boost toggle (5), Saved button (6), ...
    if (activeTab === "saved") return TV_NAV_TABS.length + 1;
    for (var i = 0; i < TV_NAV_TABS.length; i++) {
      if (TV_NAV_TABS[i].id === activeTab) return i;
    }
    return 0;
  }

  // Fresh entry to a nav-selected page defaults focus to that page's navbar
  // tab (row 0). Explicit restore coordinates (Back, genre filter, pager)
  // always win over the default.
  function getDefaultNavFocus(activeTab, restoreRow, restoreCol) {
    if (typeof restoreRow === "number") {
      return { row: restoreRow, col: typeof restoreCol === "number" ? restoreCol : 0 };
    }
    return { row: 0, col: getNavTabIndex(activeTab) };
  }

  // Fresh page entries (navbar tab, "See more", deep link) and pager moves
  // (Next/Prev) start at the top of the new page instead of inheriting the
  // previous page's scroll position. Restored focus below row 0
  // (Back to a card, genre filter) keeps the current viewport position.
  function formatSavedNavLabel(count) {
    var n = Math.max(0, parseInt(count, 10) || 0);
    return uiText("savedNavLabel", { count: n });
  }

  function shouldScrollToTopOnRender(restoreRow, keepPagerId) {
    if (keepPagerId) return true;
    return typeof restoreRow !== "number" || restoreRow === 0;
  }

  function resolvePagerFocusTarget(pagerRowIndex, pagerRow, keepPagerId, fallbackRow, hasItems) {
    if (!keepPagerId) return null;
    if (pagerRowIndex >= 0 && Array.isArray(pagerRow) && pagerRow.length > 0) {
      for (var i = 0; i < pagerRow.length; i++) {
        if (pagerRow[i] && pagerRow[i].pagerId === keepPagerId) {
          return { row: pagerRowIndex, col: i };
        }
      }
      return { row: pagerRowIndex, col: 0 };
    }
    if (hasItems) {
      return { row: fallbackRow, col: 0 };
    }
    return null;
  }

  function computeTotalPages(totalItems, pageSize) {
    if (!totalItems || totalItems <= 0) return 1;
    return Math.max(1, Math.ceil(totalItems / pageSize));
  }

  function normalizeDedupTitle(raw) {
    return String(raw || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function getCatalogItemKeys(item, kind) {
    var keys = [];
    if (!item || typeof item !== "object") return keys;
    if (item.id !== undefined && item.id !== null && item.id !== "") {
      keys.push("id:" + String(item.id));
    }
    if (item.slug !== undefined && item.slug !== null && item.slug !== "") {
      keys.push("slug:" + String(item.slug).trim().toLowerCase());
    }
    var imdb = String(item.imdb_code || item.imdbId || "").trim().toLowerCase();
    if (imdb) {
      keys.push("imdb:" + imdb);
    }
    if (kind === "movies" || kind === "movie") {
      var title = normalizeDedupTitle(item.title_english || item.title || item.name);
      var year = parseInt(item.year, 10);
      if (title && !isNaN(year) && year > 0) {
        keys.push("ty:" + title + ":" + year);
      }
    }
    return keys;
  }

  function appendUniqueCatalogItems(target, items, kind, seenMap) {
    if (!Array.isArray(items) || items.length === 0) return 0;
    var added = 0;
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item) continue;
      var keys = getCatalogItemKeys(item, kind);
      var duplicate = false;
      for (var k = 0; k < keys.length; k++) {
        if (seenMap[keys[k]]) {
          duplicate = true;
          break;
        }
      }
      if (duplicate) continue;
      for (var m = 0; m < keys.length; m++) {
        seenMap[keys[m]] = true;
      }
      target.push(item);
      added += 1;
    }
    return added;
  }

  function dedupeCatalogItems(items, kind) {
    var out = [];
    appendUniqueCatalogItems(out, items, kind, {});
    return out;
  }

  function fetchDedupedCatalogPage(streamStore, streamKey, page, pageSize, kind, fetchApiPage, seedLoader) {
    var safePage = Math.max(1, parseInt(page, 10) || 1);
    var safeSize = Math.max(1, parseInt(pageSize, 10) || POSTER_PAGE_SIZE);
    var start = (safePage - 1) * safeSize;
    var end = start + safeSize;

    var stream = streamStore[streamKey];
    if (!stream) {
      if (safePage > 3 && typeof seedLoader !== "function") {
        return fetchApiPage(safePage).then(function (res) {
          var list = dedupeCatalogItems(Array.isArray(res && res.data) ? res.data : [], kind);
          var totalPages =
            res && res.totalPages > 0
              ? res.totalPages
              : res && res.hasMore
                ? safePage + 1
                : safePage;
          return {
            items: list.slice(0, safeSize),
            totalPages: totalPages,
            totalCount: totalPages * safeSize,
          };
        });
      }
      stream = {
        items: [],
        seen: {},
        seeded: false,
        nextApiPage: 1,
        apiTotalPages: 0,
        hasMore: true,
        exhausted: false,
        inFlight: null,
      };
      streamStore[streamKey] = stream;
    }

    function buildEntry() {
      var pageItems = stream.items.slice(start, end);
      var loadedPages = computeTotalPages(stream.items.length, safeSize);
      var totalPages;
      if (stream.exhausted) {
        totalPages = Math.max(1, loadedPages);
      } else if (stream.apiTotalPages > 0) {
        totalPages = Math.max(loadedPages, stream.apiTotalPages);
      } else if (stream.hasMore || stream.items.length > end) {
        totalPages = Math.max(safePage + 1, loadedPages);
      } else {
        totalPages = Math.max(1, safePage, loadedPages);
      }
      return {
        items: pageItems,
        totalPages: totalPages,
        totalCount: totalPages * safeSize,
      };
    }

    function applyApiResponse(res) {
      var list = Array.isArray(res && res.data) ? res.data : [];
      var added = appendUniqueCatalogItems(stream.items, list, kind, stream.seen);
      if (res && res.totalPages > 0) {
        stream.apiTotalPages = Math.max(stream.apiTotalPages, res.totalPages);
      }
      stream.hasMore = Boolean(res && res.hasMore);
      if (list.length === 0 || !stream.hasMore) {
        stream.exhausted = true;
      }
      return added;
    }

    function runStep() {
      if (stream.items.length >= end || stream.exhausted) {
        return Promise.resolve(buildEntry());
      }

      var maxFetches = 5;
      var fetches = 0;
      var zeroAddStreak = 0;

      function fillMore() {
        if (stream.items.length >= end || stream.exhausted || fetches >= maxFetches) {
          return Promise.resolve(buildEntry());
        }
        var apiPage = stream.nextApiPage;
        fetches += 1;
        return fetchApiPage(apiPage).then(function (res) {
          stream.nextApiPage = apiPage + 1;
          var added = applyApiResponse(res);
          if (added === 0) {
            zeroAddStreak += 1;
            if (zeroAddStreak >= 2) {
              stream.exhausted = true;
            }
          } else {
            zeroAddStreak = 0;
          }
          return fillMore();
        });
      }

      if (!stream.seeded && typeof seedLoader === "function") {
        var seedPromise = Promise.resolve()
          .then(function () {
            return seedLoader();
          })
          .catch(function () {
            return [];
          });
        var firstApiPromise = fetchApiPage(1).catch(function (err) {
          return { _error: err };
        });
        return Promise.all([seedPromise, firstApiPromise]).then(function (pair) {
          var seedItems = Array.isArray(pair[0]) ? pair[0] : [];
          var apiRes = pair[1];
          if (seedItems.length === 0 && apiRes && apiRes._error) {
            throw apiRes._error;
          }
          stream.seeded = true;
          appendUniqueCatalogItems(stream.items, seedItems, kind, stream.seen);
          if (apiRes && !apiRes._error) {
            stream.nextApiPage = 2;
            applyApiResponse(apiRes);
          }
          return fillMore();
        });
      }

      return fillMore();
    }

    var base = stream.inFlight
      ? stream.inFlight.then(
          function () {
            return runStep();
          },
          function () {
            return runStep();
          }
        )
      : runStep();

    var tracked = base.then(
      function (entry) {
        if (stream.inFlight === tracked) stream.inFlight = null;
        return entry;
      },
      function (err) {
        if (stream.inFlight === tracked) stream.inFlight = null;
        throw err;
      }
    );
    stream.inFlight = tracked;
    return tracked;
  }

  function parseTvPath(pathname, search) {
    var path = (pathname || "/tv").replace(/\/+$/, "") || "/tv";
    if (path === "/tv/index.html") path = "/tv";
    var qs = new URLSearchParams(search || "");
    var pageNum = parseInt(qs.get("page") || "1", 10);
    var seasonNum = parseInt(qs.get("season") || "0", 10);
    var epNum = parseInt(qs.get("episode") || "0", 10);
    var route = {
      path: path,
      page: isNaN(pageNum) || pageNum < 1 ? 1 : pageNum,
      scope: qs.get("scope") || "",
      query: qs.get("q") || "",
      genre: qs.get("genre") || "All",
      sport: qs.get("sport") || "",
      tournament: qs.get("tournament") || "",
      live: qs.get("live") === "1",
      season: isNaN(seasonNum) || seasonNum < 1 ? 0 : seasonNum,
      episode: isNaN(epNum) || epNum < 1 ? 0 : epNum,
      mediaType: "",
      mediaId: "",
    };

    var watchMatch = path.match(/^\/tv\/watch\/(movie|series|anime|sports|fixture)\/(.+)$/);
    if (watchMatch) {
      route.mediaType = watchMatch[1];
      route.mediaId = decodeURIComponent(watchMatch[2]);
      return route;
    }

    var playMatch = path.match(/^\/tv\/play\/(movie|series|anime|sports|fixture)\/(.+)$/);
    if (playMatch) {
      route.mediaType = playMatch[1];
      route.mediaId = decodeURIComponent(playMatch[2]);
      return route;
    }

    return route;
  }

  function splitHeroTitle(title) {
    var t = String(title || "").trim();
    if (!t || t.length <= 3) return { solid: t, outline: "" };
    var lastSpace = t.lastIndexOf(" ");
    if (lastSpace > 0 && lastSpace < t.length - 1) {
      return { solid: t.slice(0, lastSpace + 1), outline: t.slice(lastSpace + 1) };
    }
    var mid = Math.ceil(t.length / 2);
    return { solid: t.slice(0, mid), outline: t.slice(mid) };
  }

  function computeHeroFocalPoint(rgba, width, height, faceBoxes) {
    var isPortrait = Boolean(height && width && height > width);
    var fallback = { x: 50, y: isPortrait ? 12 : 25 };
    if (!rgba || !width || !height || width < 4 || height < 4) return fallback;
    var pixelCount = width * height;
    if (rgba.length < pixelCount * 4) return fallback;

    var lum = new Float32Array(pixelCount);
    var lumSum = 0;
    var i, p;
    for (i = 0; i < pixelCount; i++) {
      p = i * 4;
      var l = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
      lum[i] = l;
      lumSum += l;
    }
    var meanLum = lumSum / pixelCount;

    var rowScore = new Float32Array(height);
    var rowWeightedX = new Float32Array(height);
    var marginX = Math.max(1, Math.floor(width * 0.04));
    var marginY = Math.max(1, Math.floor(height * 0.03));
    // For vertical movie posters, restrict saliency to the upper section (top ~60%)
    // so character faces and title win instead of bottom billing-block credits.
    var scanEndY = isPortrait
      ? Math.max(marginY + 2, Math.min(height - marginY, Math.round(height * 0.6)))
      : height - marginY;
    var totalScore = 0;

    for (var y = marginY; y < scanEndY; y++) {
      var rowOff = y * width;
      for (var x = marginX; x < width - marginX; x++) {
        var idx = rowOff + x;
        var off = idx * 4;
        if (rgba[off + 3] < 128) continue;

        var gx = Math.abs(lum[idx + 1] - lum[idx - 1]);
        var gy = Math.abs(lum[idx + width] - lum[idx - width]);
        var edge = Math.min(1, (gx + gy) / 180);

        var r = rgba[off];
        var g = rgba[off + 1];
        var b = rgba[off + 2];
        var skin = 0;
        if (r > 65 && r > g && r - b > 14 && g > b * 0.85) {
          var cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          var cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
          if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) {
            var dCb = (cb - 102) / 25;
            var dCr = (cr - 153) / 20;
            var fit = Math.max(0, 1 - (dCb * dCb + dCr * dCr) * 0.5);
            skin = fit * (0.35 + 0.65 * Math.min(1, edge * 2.5));
          }
        }

        var contrast = Math.min(1, Math.abs(lum[idx] - meanLum) / 140) * Math.min(1, edge * 2.2 + 0.2);
        var score = edge * 1.35 + skin * 2.4 + contrast * 0.65;
        if (score > 0.02) {
          rowScore[y] += score;
          rowWeightedX[y] += score * x;
          totalScore += score;
        }
      }
    }

    if (Array.isArray(faceBoxes) && faceBoxes.length > 0) {
      var faceBoostBase = Math.max(6, (totalScore / Math.max(1, scanEndY)) * 3.5);
      for (var fi = 0; fi < faceBoxes.length; fi++) {
        var box = faceBoxes[fi];
        if (!box || box.width <= 0 || box.height <= 0) continue;
        var fTop = clamp(Math.floor(box.y * height), 0, scanEndY - 1);
        var fBot = clamp(Math.ceil((box.y + box.height) * height), fTop + 1, scanEndY);
        var fCenterX = clamp((box.x + box.width * 0.5) * (width - 1), 0, width - 1);
        var fEyeY = (box.y + box.height * 0.42) * height;
        var fHalfH = Math.max(1, box.height * height * 0.6);
        for (var fy = fTop; fy < fBot; fy++) {
          var dist = Math.abs(fy - fEyeY) / fHalfH;
          var weight = faceBoostBase * Math.max(0.35, 1 - dist * 0.5);
          rowScore[fy] += weight;
          rowWeightedX[fy] += weight * fCenterX;
          totalScore += weight;
        }
      }
    }

    if (totalScore < 0.05) return fallback;

    var winH = Math.max(3, Math.min(scanEndY, Math.round(height * (isPortrait ? 0.28 : 0.38))));
    var maxTop = Math.max(0, scanEndY - winH);
    var preferFrac = isPortrait ? 0.16 : 0.35;
    var bestTop = 0;
    var bestMetric = -1;
    for (var top = 0; top <= maxTop; top++) {
      var winSum = 0;
      for (var wy = top; wy < top + winH; wy++) {
        winSum += rowScore[wy];
      }
      var centerFrac = (top + (winH - 1) * 0.5) / Math.max(1, height - 1);
      var metric = winSum * (1 - 0.05 * Math.abs(centerFrac - preferFrac));
      if (metric > bestMetric) {
        bestMetric = metric;
        bestTop = top;
      }
    }

    var sumW = 0;
    var sumY = 0;
    var sumX = 0;
    for (var ry = bestTop; ry < bestTop + winH; ry++) {
      var rw = rowScore[ry];
      if (rw <= 0) continue;
      sumW += rw;
      sumY += rw * ry;
      sumX += rowWeightedX[ry];
    }
    if (sumW <= 0) return fallback;

    var focusX = sumX / sumW;
    var focusY = sumY / sumW;
    return {
      x: clamp(Math.round((focusX / Math.max(1, width - 1)) * 100), 20, 80),
      y: clamp(Math.round((focusY / Math.max(1, height - 1)) * 100), isPortrait ? 0 : 10, isPortrait ? 45 : 78),
    };
  }

  function getTeamInitials(name) {
    var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  function getTeamAvatarVariant(name) {
    var str = String(name || "");
    var h = 0;
    for (var i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return Math.abs(h) % 6;
  }

  function formatFixtureOddLabel(entry, idx) {
    if (!entry) return "#" + ((idx || 0) + 1);
    if (entry.type === 1) return "1";
    if (entry.type === 2) return "X";
    if (entry.type === 3) return "2";
    var raw = String(entry.display || "").trim();
    if (/^П1(?:\s|$)/i.test(raw)) return "1";
    if (/^(?:Х|X|Ничья)(?:\s|$)/i.test(raw)) return "X";
    if (/^П2(?:\s|$)/i.test(raw)) return "2";
    return raw || "#" + ((idx || 0) + 1);
  }

  function formatFixtureOddValue(entry) {
    if (entry && entry.oddsMarketView && entry.oddsMarketView["3"]) {
      return String(entry.oddsMarketView["3"]);
    }
    if (entry && typeof entry.oddsMarket === "number") {
      return entry.oddsMarket.toFixed(2);
    }
    return "—";
  }

  function extractFixtureOdds(fixture) {
    if (!fixture) return [];
    var rawList = [];
    if (Array.isArray(fixture.main_odds) && fixture.main_odds.length > 0) {
      rawList = fixture.main_odds;
    } else if (fixture.odds && Array.isArray(fixture.odds.e)) {
      rawList = fixture.odds.e;
    }
    var out = [];
    for (var i = 0; i < rawList.length && out.length < 3; i++) {
      var entry = rawList[i];
      if (!entry || entry.isBlocked) continue;
      out.push({
        label: formatFixtureOddLabel(entry, i),
        value: formatFixtureOddValue(entry),
      });
    }
    return out;
  }

  function formatFixtureStart(iso) {
    if (!iso) return uiText("upcomingBadge");
    var ts = Date.parse(iso);
    if (isNaN(ts)) return String(iso);
    try {
      var d = new Date(ts);
      var now = new Date();
      var timePart = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toUpperCase();
      if (d.toDateString() === now.toDateString()) {
        return uiText("todayAt", { time: timePart });
      }
      var datePart = d
        .toLocaleDateString("en-US", { month: "short", day: "numeric" })
        .toUpperCase();
      return datePart + " · " + timePart;
    } catch (e) {
      return uiText("upcomingBadge");
    }
  }

  function getFixtureSportIcon(sportName) {
    var s = String(sportName || "").toLowerCase();
    if (s.indexOf("cricket") !== -1) return "🏏";
    if (s.indexOf("american football") !== -1 || s.indexOf("nfl") !== -1) return "🏈";
    if (s.indexOf("australian football") !== -1 || s.indexOf("rugby") !== -1) return "🏉";
    if (s.indexOf("hockey") !== -1) return "🏒";
    if (s.indexOf("football") !== -1 || s.indexOf("soccer") !== -1) return "⚽";
    if (s.indexOf("basketball") !== -1) return "🏀";
    if (s.indexOf("tennis") !== -1) return "🎾";
    if (s.indexOf("baseball") !== -1) return "⚾";
    if (s.indexOf("boxing") !== -1 || s.indexOf("mma") !== -1 || s.indexOf("ufc") !== -1) return "🥊";
    if (s.indexOf("motorsport") !== -1 || s.indexOf("racing") !== -1 || s.indexOf("f1") !== -1) return "🏎️";
    if (s.indexOf("volleyball") !== -1) return "🏐";
    return "📺";
  }

  function getFixtureDisplayTitle(fixture) {
    if (!fixture) return uiText("matchFallback");
    var homeName = (fixture.home && fixture.home.name) ? String(fixture.home.name).trim() : "";
    var awayName = (fixture.away && fixture.away.name) ? String(fixture.away.name).trim() : "";
    if (!awayName || awayName.toLowerCase() === "live feed") {
      return homeName || fixture.name || uiText("matchFallback");
    }
    if (homeName) {
      return homeName + " vs " + awayName;
    }
    return fixture.name || awayName || uiText("matchFallback");
  }

  function normalizeTvSubtitleLang(code) {
    var clean = String(code || "").trim().toLowerCase();
    for (var i = 0; i < TV_SUBTITLE_LANGUAGES.length; i++) {
      if (TV_SUBTITLE_LANGUAGES[i].code === clean) return clean;
    }
    return "en";
  }

  function getTvSubtitleLabel(code) {
    var norm = normalizeTvSubtitleLang(code);
    for (var i = 0; i < TV_SUBTITLE_LANGUAGES.length; i++) {
      if (TV_SUBTITLE_LANGUAGES[i].code === norm) {
        return norm === "off" ? "Off" : TV_SUBTITLE_LANGUAGES[i].label;
      }
    }
    return "English";
  }

  // Per-server interactive controls guides (one-window popup + top navbar Guide button).
  // Add new server entries here keyed by lowercase server name without spaces.
  var TV_SERVER_GUIDES = {
    bingeapi: {
      key: "bingeapi",
      serverName: "BingeAPI",
      image: "/tv/guides/bingeapi.png",
      subtitleKey: "guideBingeSubtitle",
      stuckLeadKey: "guideBingeStuckLead",
      stuckBodyKey: "guideBingeStuckBody",
      items: [
        {
          num: 1,
          kind: "bracket",
          startPct: 1.8,
          endPct: 20.6,
          xPct: 11.2,
          titleKey: "guideBingePlayTitle",
          descKey: "guideBingePlayDesc",
          tagKey: "guideBingePlayTag",
        },
        {
          num: 2,
          kind: "ring",
          xPct: 75.2,
          yPct: 76.4,
          lane: 0,
          titleKey: "guideBingeHdTitle",
          descKey: "guideBingeHdDesc",
          tagKey: "guideBingeHdTag",
        },
        {
          num: 3,
          kind: "ring",
          xPct: 80.6,
          yPct: 76.4,
          lane: 1,
          titleKey: "guideBingeCcTitle",
          descKey: "guideBingeCcDesc",
          tagKey: "guideBingeCcTag",
        },
        {
          num: 4,
          kind: "ring",
          xPct: 85.8,
          yPct: 76.4,
          lane: 2,
          titleKey: "guideBingeSrvTitle",
          descKey: "guideBingeSrvDesc",
          tagKey: "guideBingeSrvTag",
        },
        {
          num: 5,
          kind: "ring",
          xPct: 91.2,
          yPct: 76.4,
          lane: 3,
          titleKey: "guideBingeGearTitle",
          descKey: "guideBingeGearDesc",
          tagKey: "guideBingeGearTag",
        },
        {
          num: 6,
          kind: "ring",
          xPct: 96.5,
          yPct: 76.4,
          lane: 4,
          titleKey: "guideBingeFsTitle",
          descKey: "guideBingeFsDesc",
          tagKey: "guideBingeFsTag",
        },
      ],
    },
    vidpro: {
      key: "vidpro",
      serverName: "VidPro",
      image: "/tv/guides/vidpro.png",
      subtitleKey: "guideVidProSubtitle",
      stuckLeadKey: "guideVidProStuckLead",
      stuckBodyKey: "guideVidProStuckBody",
      items: [
        {
          num: 1,
          kind: "ring",
          topIcon: true,
          xPct: 3.8,
          yPct: 14.9,
          edgeXPct: 0.7,
          turnYPct: 44,
          lane: 1,
          titleKey: "guideVidProSrvTitle",
          descKey: "guideVidProSrvDesc",
          tagKey: "guideVidProSrvTag",
        },
        {
          num: 2,
          kind: "bracket",
          startPct: 1.6,
          endPct: 16.8,
          xPct: 9.2,
          lane: 0,
          titleKey: "guideVidProPlayTitle",
          descKey: "guideVidProPlayDesc",
          tagKey: "guideVidProPlayTag",
        },
        {
          num: 3,
          kind: "ring",
          xPct: 77.3,
          yPct: 87.8,
          lane: 0,
          titleKey: "guideVidProCcTitle",
          descKey: "guideVidProCcDesc",
          tagKey: "guideVidProCcTag",
        },
        {
          num: 4,
          kind: "ring",
          xPct: 83.3,
          yPct: 87.8,
          lane: 1,
          titleKey: "guideVidProGearTitle",
          descKey: "guideVidProGearDesc",
          tagKey: "guideVidProGearTag",
        },
        {
          num: 5,
          kind: "ring",
          xPct: 89.4,
          yPct: 87.8,
          lane: 2,
          titleKey: "guideVidProPipTitle",
          descKey: "guideVidProPipDesc",
          tagKey: "guideVidProPipTag",
        },
        {
          num: 6,
          kind: "ring",
          xPct: 95.4,
          yPct: 87.8,
          lane: 3,
          titleKey: "guideVidProFsTitle",
          descKey: "guideVidProFsDesc",
          tagKey: "guideVidProFsTag",
        },
      ],
    },
    embedwave: {
      key: "embedwave",
      serverName: "EmbedWave",
      image: "/tv/guides/embedwave.png",
      subtitleKey: "guideEmbedWaveSubtitle",
      stuckLeadKey: "guideEmbedWaveStuckLead",
      stuckBodyKey: "guideEmbedWaveStuckBody",
      items: [
        {
          num: 1,
          kind: "ring",
          topIcon: true,
          xPct: 82.7,
          yPct: 8.4,
          edgeXPct: 73.0,
          turnYPct: 34,
          lane: 0,
          titleKey: "guideEmbedWaveAudioTitle",
          descKey: "guideEmbedWaveAudioDesc",
          tagKey: "guideEmbedWaveAudioTag",
        },
        {
          num: 2,
          kind: "ring",
          topIcon: true,
          xPct: 91.1,
          yPct: 8.4,
          edgeXPct: 78.5,
          turnYPct: 48,
          lane: 1,
          titleKey: "guideEmbedWaveSrvTitle",
          descKey: "guideEmbedWaveSrvDesc",
          tagKey: "guideEmbedWaveSrvTag",
        },
        {
          num: 3,
          kind: "ring",
          xPct: 84.9,
          yPct: 96.5,
          lane: 2,
          titleKey: "guideEmbedWaveSpdTitle",
          descKey: "guideEmbedWaveSpdDesc",
          tagKey: "guideEmbedWaveSpdTag",
        },
        {
          num: 4,
          kind: "ring",
          xPct: 91.4,
          yPct: 96.5,
          lane: 3,
          titleKey: "guideEmbedWaveCcTitle",
          descKey: "guideEmbedWaveCcDesc",
          tagKey: "guideEmbedWaveCcTag",
        },
        {
          num: 5,
          kind: "ring",
          xPct: 96.5,
          yPct: 96.5,
          lane: 4,
          titleKey: "guideEmbedWaveFsTitle",
          descKey: "guideEmbedWaveFsDesc",
          tagKey: "guideEmbedWaveFsTag",
        },
      ],
    },
    vidlink: {
      key: "vidlink",
      serverName: "VidLink",
      image: "/tv/guides/vidlink.png",
      ringWidthPct: 2.1,
      subtitleKey: "guideVidLinkSubtitle",
      stuckLeadKey: "guideVidLinkStuckLead",
      stuckBodyKey: "guideVidLinkStuckBody",
      items: [
        {
          num: 1,
          kind: "bracket",
          startPct: 0.7,
          endPct: 11.6,
          xPct: 6.2,
          titleKey: "guideVidLinkPlayTitle",
          descKey: "guideVidLinkPlayDesc",
          tagKey: "guideVidLinkPlayTag",
        },
        {
          num: 2,
          kind: "ring",
          xPct: 92.3,
          yPct: 93.1,
          lane: 0,
          titleKey: "guideVidLinkCcTitle",
          descKey: "guideVidLinkCcDesc",
          tagKey: "guideVidLinkCcTag",
        },
        {
          num: 3,
          kind: "ring",
          xPct: 94.3,
          yPct: 93.1,
          lane: 1,
          titleKey: "guideVidLinkGearTitle",
          descKey: "guideVidLinkGearDesc",
          tagKey: "guideVidLinkGearTag",
        },
        {
          num: 4,
          kind: "ring",
          xPct: 96.3,
          yPct: 93.1,
          lane: 2,
          titleKey: "guideVidLinkPipTitle",
          descKey: "guideVidLinkPipDesc",
          tagKey: "guideVidLinkPipTag",
        },
        {
          num: 5,
          kind: "ring",
          xPct: 98.4,
          yPct: 93.1,
          lane: 3,
          titleKey: "guideVidLinkFsTitle",
          descKey: "guideVidLinkFsDesc",
          tagKey: "guideVidLinkFsTag",
        },
      ],
    },
    megaplay: {
      key: "megaplay",
      serverName: "MegaPlay",
      image: "/tv/guides/megaplay.png",
      ringWidthPct: 3.1,
      subtitleKey: "guideMegaPlaySubtitle",
      stuckLeadKey: "guideMegaPlayStuckLead",
      stuckBodyKey: "guideMegaPlayStuckBody",
      items: [
        {
          num: 1,
          kind: "bracket",
          startPct: 1.4,
          endPct: 7.2,
          xPct: 4.3,
          titleKey: "guideMegaPlayPlayTitle",
          descKey: "guideMegaPlayPlayDesc",
          tagKey: "guideMegaPlayPlayTag",
        },
        {
          num: 2,
          kind: "bracket",
          startPct: 78.8,
          endPct: 85.0,
          xPct: 81.9,
          lane: 0,
          titleKey: "guideMegaPlaySkipTitle",
          descKey: "guideMegaPlaySkipDesc",
          tagKey: "guideMegaPlaySkipTag",
        },
        {
          num: 3,
          kind: "ring",
          xPct: 87.1,
          yPct: 76.8,
          lane: 1,
          titleKey: "guideMegaPlayCcTitle",
          descKey: "guideMegaPlayCcDesc",
          tagKey: "guideMegaPlayCcTag",
        },
        {
          num: 4,
          kind: "ring",
          xPct: 90.5,
          yPct: 76.8,
          lane: 2,
          titleKey: "guideMegaPlayGearTitle",
          descKey: "guideMegaPlayGearDesc",
          tagKey: "guideMegaPlayGearTag",
        },
        {
          num: 5,
          kind: "ring",
          xPct: 93.9,
          yPct: 76.8,
          lane: 3,
          titleKey: "guideMegaPlayPipTitle",
          descKey: "guideMegaPlayPipDesc",
          tagKey: "guideMegaPlayPipTag",
        },
        {
          num: 6,
          kind: "ring",
          xPct: 97.4,
          yPct: 76.8,
          lane: 4,
          titleKey: "guideMegaPlayFsTitle",
          descKey: "guideMegaPlayFsDesc",
          tagKey: "guideMegaPlayFsTag",
        },
      ],
    },
  };

  function getServerGuideConfig(serverLabel) {
    if (!serverLabel || typeof serverLabel !== "string") return null;
    var norm = serverLabel.trim().toLowerCase().replace(/\s+/g, "");
    if (norm === "megaplaysub" || norm === "megaplaydub") {
      norm = "megaplay";
    }
    return TV_SERVER_GUIDES[norm] || null;
  }

  function shouldEnableApkPlayerCursor(state) {
    if (!state) return false;
    return Boolean(
      state.hasActivePlayer &&
      !state.serverGuideOpen &&
      !state.menuOpen &&
      !state.hasSuspendedEmbed &&
      !state.hasGuideAutoTimer
    );
  }

  function shouldCollapseCursorBar(state) {
    if (!state) return true;
    return Boolean(
      !state.menuOpen &&
      !state.serverGuideOpen &&
      !state.camServerTipVisible &&
      !state.hovered
    );
  }

  function buildUniversalPlayerQuery(kind, universalId, season, episode, serverIdx, manual, subLang) {
    var params = new URLSearchParams({
      id: String(universalId || ""),
      type: kind === "series" ? "tv" : String(kind || "movie"),
    });
    if (kind === "series") {
      params.set("season", String(season || 1));
      params.set("episode", String(episode || 1));
    } else if (kind === "anime") {
      params.set("episode", String(episode || 1));
    }
    if (manual && typeof serverIdx === "number") {
      params.set("server", String(serverIdx));
    }
    // Every kind carries the saved subtitle preference; servers without a
    // subtitle param ignore it (see tvServerSupportsSubtitles).
    params.set("sub", normalizeTvSubtitleLang(subLang));
    return params.toString();
  }

  function isTvCamTitle(kind, item, previewItem) {
    if (kind !== "movie" && kind !== "series" && kind !== "anime") return false;
    if (item && typeof item === "object") {
      var itemLabel = resolveTvItemResolution(kind, item);
      if (isTvCamLabel(itemLabel)) return true;
      var explicitItemTier = parseTvResolutionTier(item.quality);
      if (explicitItemTier === "4K" || explicitItemTier === "HD") return false;
      if (hasVerifiedNonCamHdTorrentTv(item.torrents)) return false;
    }
    if (previewItem && isTvCamLabel(resolveTvItemResolution(kind, previewItem))) return true;
    return false;
  }

  function buildCamUniversalPlayerQuery(kind, universalId, season, episode, subLang, animeAudioPref) {
    var params = new URLSearchParams({
      id: String(universalId || ""),
      type: kind === "series" ? "tv" : String(kind || "movie"),
      server: "auto",
      cam: "1",
    });
    if (kind === "series") {
      params.set("season", String(season || 1));
      params.set("episode", String(episode || 1));
    } else if (kind === "anime") {
      params.set("episode", String(episode || 1));
      if (animeAudioPref === "sub" || animeAudioPref === "dub") {
        params.set("audio", animeAudioPref);
      }
    }
    params.set("sub", normalizeTvSubtitleLang(subLang));
    return params.toString();
  }

  // Preferred server (last server that actually played) per kind, so a
  // manually chosen working server is tried first on the next play
  // instead of re-probing from server 0 every time.
  var PREFERRED_SERVER_KEY_PREFIX = "arvlflix_tv_preferred_server_";

  function getPreferredTvServer(kind) {
    try {
      var n = parseInt(window.localStorage.getItem(PREFERRED_SERVER_KEY_PREFIX + kind), 10);
      return isNaN(n) ? -1 : n;
    } catch (e) {
      return -1;
    }
  }

  function setPreferredTvServer(kind, idx) {
    try {
      window.localStorage.setItem(PREFERRED_SERVER_KEY_PREFIX + kind, String(idx));
    } catch (e) {
      // Ignore storage errors
    }
  }

  function normalizeAnimeAudioPref(raw) {
    return String(raw || "").trim().toLowerCase() === "dub" ? "dub" : "sub";
  }

  function isAnimeDubServer(label) {
    return /\bdub\b/i.test(String(label || ""));
  }

  function getAnimeAudioPref() {
    try {
      return normalizeAnimeAudioPref(window.localStorage.getItem(ANIME_AUDIO_PREF_KEY));
    } catch (e) {
      return "sub";
    }
  }

  function setAnimeAudioPref(pref) {
    try {
      window.localStorage.setItem(ANIME_AUDIO_PREF_KEY, normalizeAnimeAudioPref(pref));
    } catch (e) {
      // Ignore storage errors
    }
  }

  function getInitialAnimeServerIndex(serversList, savedServerIdx, audioPref, skippedMap) {
    if (!Array.isArray(serversList) || serversList.length === 0) return 0;
    var wantDub = normalizeAnimeAudioPref(audioPref) === "dub";
    var skipped = skippedMap || {};
    if (
      typeof savedServerIdx === "number" &&
      savedServerIdx >= 0 &&
      savedServerIdx < serversList.length &&
      !skipped[savedServerIdx] &&
      isAnimeDubServer(serversList[savedServerIdx] && serversList[savedServerIdx].label) === wantDub
    ) {
      return savedServerIdx;
    }
    // On TV browsers/WebViews, prefer native AniList ID server (MegaPlay Sub)
    // ahead of TMDB-mapped servers so anime plays reliably.
    if (!wantDub) {
      var preferredNative = ["megaplay"];
      for (var n = 0; n < preferredNative.length; n++) {
        for (var p = 0; p < serversList.length; p++) {
          if (skipped[p]) continue;
          var pLabel = String((serversList[p] && serversList[p].label) || "").toLowerCase();
          if (pLabel.indexOf(preferredNative[n]) !== -1 && !isAnimeDubServer(pLabel)) {
            return p;
          }
        }
      }
    }
    for (var i = 0; i < serversList.length; i++) {
      if (skipped[i]) continue;
      if (isAnimeDubServer(serversList[i] && serversList[i].label) === wantDub) {
        return i;
      }
    }
    for (var k = 0; k < serversList.length; k++) {
      if (isAnimeDubServer(serversList[k] && serversList[k].label) === wantDub) {
        return k;
      }
    }
    return 0;
  }

  function isSdSportsMirror(mirror) {
    if (!mirror) return false;
    if (String(mirror.quality || "").toUpperCase() === "SD") return true;
    var combined = [mirror.label || "", mirror.name || "", mirror.url || ""].join(" ");
    return /\bSD\b|540p|480p|360p|low[-_\s]?res/i.test(combined);
  }

  function isSlowNetworkConnection(conn) {
    if (!conn || typeof conn !== "object") return false;
    if (conn.saveData === true) return true;
    var eff = String(conn.effectiveType || "").toLowerCase();
    if (eff === "slow-2g" || eff === "2g" || eff === "3g") return true;
    if (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 3) return true;
    return false;
  }

  function isDamiTvSportsMirror(mirror) {
    if (!mirror) return false;
    if (String(mirror.provider || "").toLowerCase() === "damitv") return true;
    var label = String(mirror.label || mirror.name || "").trim();
    return /^damitv\b/i.test(label);
  }

  function orderSportsMirrors(mirrors, preferSd) {
    if (!Array.isArray(mirrors)) return [];
    var dami = [];
    var others = [];
    for (var i = 0; i < mirrors.length; i++) {
      if (isDamiTvSportsMirror(mirrors[i])) dami.push(mirrors[i]);
      else others.push(mirrors[i]);
    }
    function orderGroup(group) {
      if (!preferSd) return group;
      var sd = [];
      var hd = [];
      for (var j = 0; j < group.length; j++) {
        if (isSdSportsMirror(group[j])) sd.push(group[j]);
        else hd.push(group[j]);
      }
      return sd.concat(hd);
    }
    return orderGroup(dami).concat(orderGroup(others));
  }

  // Display-only shortening for the sports server pill: mirror labels are
  // commonly "Provider — Channel", and the channel part is the useful one.
  function formatShortSportsServerLabel(label) {
    var text = String(label || "").replace(/\s+/g, " ").trim();
    if (!text) return text;
    var dash = text.indexOf(" \u2014 ");
    if (dash >= 0) {
      var suffix = text.slice(dash + 3).trim();
      if (suffix) text = suffix;
    }
    var MAX_LEN = 20;
    if (text.length <= MAX_LEN) return text;
    var cut = text.slice(0, MAX_LEN);
    var lastSpace = cut.lastIndexOf(" ");
    if (lastSpace >= 10) cut = cut.slice(0, lastSpace);
    return cut.trim() + "\u2026";
  }

  function getInitialStandardServerIndex(serversList, savedServerIdx, skippedMap) {
    if (!Array.isArray(serversList) || serversList.length === 0) return 0;
    var skipped = skippedMap || {};
    if (
      typeof savedServerIdx === "number" &&
      savedServerIdx >= 0 &&
      savedServerIdx < serversList.length &&
      !skipped[savedServerIdx]
    ) {
      return savedServerIdx;
    }
    for (var i = 0; i < serversList.length; i++) {
      if (!skipped[i]) return i;
    }
    return 0;
  }

  function getNextFallbackServerIndex(kind, currentIdx, serversList, triedMap, audioPref) {
    if (!Array.isArray(serversList) || serversList.length === 0) return -1;
    var tried = triedMap || {};
    if (kind === "anime") {
      var wantDub = normalizeAnimeAudioPref(audioPref) === "dub";
      for (var i = 0; i < serversList.length; i++) {
        if (i === currentIdx || tried[i]) continue;
        if (isAnimeDubServer(serversList[i] && serversList[i].label) === wantDub) {
          return i;
        }
      }
    }
    for (var j = 0; j < serversList.length; j++) {
      var cand = (currentIdx + 1 + j) % serversList.length;
      if (cand === currentIdx || tried[cand]) continue;
      return cand;
    }
    return -1;
  }

  // Servers that declare a subtitle param (mirrors subtitleParam in
  // frontend/app/api/universal/route.ts). Used as a fallback when the API
  // response does not carry supportsSubtitles.
  function tvServerSupportsSubtitles(label) {
    return (
      ["VidFast", "VidLink", "VidSrc V2", "VidLink Sub", "VidLink Dub"].indexOf(String(label || "")) !== -1
    );
  }

  function parseAppQueryFlag(search) {
    if (!search) return null;
    var match = /[?&]app=([^&#]+)/i.exec(String(search));
    if (!match) return null;
    var val = "";
    try {
      val = decodeURIComponent(match[1]).trim().toLowerCase();
    } catch (e) {
      val = String(match[1]).trim().toLowerCase();
    }
    if (val === "tv" || val === "tv-app") return "tv-app";
    if (val === "mobile" || val === "phone" || val === "phone-app") return "phone-app";
    if (val === "browser" || val === "web") return "browser";
    return null;
  }

  function resolveTvAppContext(signals) {
    signals = signals || {};
    var queryCtx = parseAppQueryFlag(signals.search);
    if (queryCtx) return queryCtx;

    var ua = String(signals.userAgent || "");
    if (signals.hasTvAppBridge || /\bArvlFlixTV\b/i.test(ua)) return "tv-app";
    if (signals.hasMobileAppBridge || /\bArvlFlixMobile\b/i.test(ua)) return "phone-app";

    if (signals.storedContext === "tv-app" || signals.storedContext === "phone-app") {
      return signals.storedContext;
    }

    if (signals.isStandalone && (/iPad|iPhone|iPod|\bAndroid\b/i.test(ua)) && !/Android\s*TV|Google\s*TV|GoogleTV|BRAVIA|MIBOX|SHIELD|Fire\s*TV|\bAFT[A-Z0-9]{1,5}\b|Chromecast/i.test(ua)) {
      return "phone-app";
    }

    return "browser";
  }

  function shouldShowFullDesignButton(appContext) {
    return appContext === "browser";
  }

  function parseLowEndModeValue(raw) {
    return raw === "true";
  }

  function isTvHardwareUserAgent(ua) {
    return /(android tv|googletv|aft[a-z0-9]|tizen|web0s|webos|smart-tv|smarttv|bravia|mitv|crkey|\btv\b)/i.test(
      String(ua || "")
    );
  }

  function shouldAutoEnableLowEndMode(env) {
    if (!env || typeof env !== "object") return false;
    if (env.storedValue === "true" || env.storedValue === "false") return false;
    var mem = typeof env.deviceMemory === "number" ? env.deviceMemory : 0;
    var cores = typeof env.hardwareConcurrency === "number" ? env.hardwareConcurrency : 0;
    if (mem > 0 && mem <= 2) return true;
    if (cores > 0 && cores <= 4 && env.isTvDevice) return true;
    if (env.saveData === true) return true;
    return false;
  }

  function isSportsEventUpcoming(ev) {
    if (!ev) return true;
    return ev.status !== "in" && ev.status !== "post";
  }

  function countLiveSportsByLeague(events) {
    var counts = { All: 0 };
    var list = Array.isArray(events) ? events : [];
    for (var i = 0; i < list.length; i++) {
      var ev = list[i];
      if (!ev || ev.status !== "in") continue;
      counts.All += 1;
      var league = String(ev.league || "").trim().toUpperCase();
      if (league) {
        counts[league] = (counts[league] || 0) + 1;
      }
    }
    return counts;
  }

  function isFixtureUpcoming(fixture) {
    if (!fixture) return true;
    if (fixture.is_live) return false;
    var hasScores =
      fixture.home_score !== null &&
      fixture.home_score !== undefined &&
      fixture.away_score !== null &&
      fixture.away_score !== undefined;
    return !hasScores;
  }

  function groupGlobalSearchResults(items) {
    var groups = [
      { key: "movies", labelKey: "tabMovies", items: [] },
      { key: "series", labelKey: "tabSeries", items: [] },
      { key: "anime", labelKey: "tabAnime", items: [] },
      { key: "sports", labelKey: "tabSports", items: [] },
    ];
    var list = Array.isArray(items) ? items : [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item) continue;
      if (item.kind === "movie") groups[0].items.push(item);
      else if (item.kind === "series") groups[1].items.push(item);
      else if (item.kind === "anime") groups[2].items.push(item);
      else if (item.kind === "sports" || item.kind === "fixture") groups[3].items.push(item);
    }
    return groups.filter(function (g) { return g.items.length > 0; });
  }

  function formatTvResumeTime(seconds) {
    if (typeof seconds !== "number" || !isFinite(seconds) || seconds < 5) return null;
    var total = Math.floor(seconds);
    var hrs = Math.floor(total / 3600);
    var mins = Math.floor((total % 3600) / 60);
    var secs = total % 60;
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return hrs > 0 ? hrs + ":" + pad(mins) + ":" + pad(secs) : mins + ":" + pad(secs);
  }

  function parseTvEmbedMessage(data) {
    var payload = data;
    if (typeof payload === "string") {
      try {
        payload = JSON.parse(payload);
      } catch (e) {
        return null;
      }
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;

    if (payload.source === "bingeapi_player" && typeof payload.event === "string") {
      var info = typeof payload.info === "number" && isFinite(payload.info) ? payload.info : null;
      return {
        isBingeApi: true,
        event: payload.event.toLowerCase(),
        seconds: info,
      };
    }

    if (payload.type === "PLAYER_EVENT" && payload.data && typeof payload.data === "object") {
      var inner = payload.data;
      var ev = typeof inner.event === "string" ? inner.event.toLowerCase() : "";
      var rawTime = inner.currentTime !== undefined ? inner.currentTime : inner.time;
      var secs = typeof rawTime === "number" && isFinite(rawTime) ? rawTime : null;
      if (ev) return { isBingeApi: false, event: ev, seconds: secs };
    }
    return null;
  }

  function parseContinueWatchingEpisode(item) {
    var season = 0;
    var episode = 0;
    if (item && typeof item.season === "number" && item.season > 0) season = Math.floor(item.season);
    if (item && typeof item.episode === "number" && item.episode > 0) episode = Math.floor(item.episode);
    if ((!season || !episode) && item && typeof item.href === "string") {
      var qIdx = item.href.indexOf("?");
      if (qIdx >= 0) {
        var qs = item.href.slice(qIdx + 1).split("&");
        for (var i = 0; i < qs.length; i++) {
          var pair = qs[i].split("=");
          var k = decodeURIComponent(pair[0] || "");
          var v = parseInt(decodeURIComponent(pair[1] || ""), 10);
          if (k === "season" && !season && v > 0) season = v;
          if (k === "episode" && !episode && v > 0) episode = v;
        }
      }
    }
    if (item && item.kind === "series") {
      if (!season) season = 1;
      if (!episode) episode = 1;
    } else if (item && item.kind === "anime") {
      if (!episode) episode = 1;
    }
    return { season: season, episode: episode };
  }

  function formatContinueTimeLeft(currentTime, duration) {
    var cur = Number(currentTime) || 0;
    var dur = Number(duration) || 0;
    if (dur > 0) {
      var remainingSec = Math.max(0, Math.round(dur - cur));
      var mins = Math.ceil(remainingSec / 60);
      if (mins >= 60) {
        var hrs = Math.floor(mins / 60);
        var remMins = mins % 60;
        return remMins > 0
          ? uiText("timeLeftHoursMins", { hours: hrs, mins: remMins })
          : uiText("timeLeftHours", { hours: hrs });
      }
      return uiText("timeLeftMins", { mins: Math.max(1, mins) });
    }
    if (cur >= 5) {
      var label = formatTvResumeTime(cur);
      return label ? uiText("resumeAt", { time: label }) : "";
    }
    return "";
  }

  function buildContinueWatchingEntry(existing, patch) {
    if (!patch || !patch.key || !patch.kind || !patch.id) return null;
    var cur = typeof patch.currentTime === "number" && isFinite(patch.currentTime)
      ? Math.max(0, Math.floor(patch.currentTime))
      : existing && typeof existing.currentTime === "number"
        ? Math.max(0, Math.floor(existing.currentTime))
        : 0;
    var dur = typeof patch.duration === "number" && isFinite(patch.duration) && patch.duration > 0
      ? Math.floor(patch.duration)
      : existing && typeof existing.duration === "number" && existing.duration > 0
        ? Math.floor(existing.duration)
        : 0;
    var computedProgress = dur > 0
      ? Math.min(100, Math.max(0, (cur / dur) * 100))
      : typeof patch.progress === "number" && isFinite(patch.progress)
        ? Math.min(100, Math.max(0, patch.progress))
        : existing && typeof existing.progress === "number"
          ? Math.min(100, Math.max(0, existing.progress))
          : 0;
    if (computedProgress >= 95) return null;

    return {
      key: String(patch.key),
      id: patch.id,
      kind: patch.kind,
      title: patch.title || (existing && existing.title) || uiText("untitled"),
      poster: patch.poster || (existing && existing.poster) || "",
      backdrop: patch.backdrop || (existing && existing.backdrop) || "",
      year: patch.year || (existing && existing.year) || undefined,
      genre: patch.genre || (existing && existing.genre) || undefined,
      rating: patch.rating || (existing && existing.rating) || undefined,
      href: patch.href || (existing && existing.href) || ("/watch/" + patch.kind + "/" + patch.id),
      subtitle: patch.subtitle || (existing && existing.subtitle) || undefined,
      season: patch.season || (existing && existing.season) || undefined,
      episode: patch.episode || (existing && existing.episode) || undefined,
      currentTime: cur,
      duration: dur,
      progress: Math.round(computedProgress),
      updatedAt: typeof patch.updatedAt === "number" ? patch.updatedAt : Date.now(),
    };
  }

  function matchMovieFilterGenre(rawGenre) {
    if (!rawGenre) return "";
    var normalized = String(rawGenre).trim().toLowerCase();
    if (!normalized || normalized === "all") return "";
    if (normalized === "science fiction" || normalized === "sci fi" || normalized === "sci-fi") {
      return "Sci-Fi";
    }
    for (var i = 1; i < MOVIE_GENRES.length; i++) {
      if (MOVIE_GENRES[i].toLowerCase() === normalized) {
        return MOVIE_GENRES[i];
      }
    }
    return "";
  }

  function resolveSeeMoreMoviesGenre(route, stack, itemGenres) {
    if (route && route.genre && route.genre !== "All") {
      return route.genre;
    }
    if (Array.isArray(stack)) {
      for (var i = stack.length - 1; i >= 0; i--) {
        var entry = stack[i] && stack[i].route;
        if (!entry || !entry.path) continue;
        if (entry.path.indexOf("/tv/watch/") === 0 || entry.path.indexOf("/tv/play/") === 0) {
          continue;
        }
        if (entry.path === "/tv/movies" && entry.genre && entry.genre !== "All") {
          return entry.genre;
        }
        break;
      }
    }
    if (Array.isArray(itemGenres)) {
      for (var g = 0; g < itemGenres.length; g++) {
        var matched = matchMovieFilterGenre(itemGenres[g]);
        if (matched) return matched;
      }
    }
    return "All";
  }

  var TV_RES_CAM_RE = /\b(cam|camrip|hd-?cam|hq-?cam|ts|hd-?ts|telesync|tc|hd-?tc|telecine|workprint|scr|dvdscr|screener|pre-?dvd|r5|1xbet|parimatch|korsub|hcsub|clean\s*audio)\b/i;
  var TV_RES_4K_RE = /\b(2160p?|4k|uhd|ultra\s*hd)\b/i;
  var TV_RES_HD_RE = /\b(1080p?|720p?|fhd|full\s*hd|hd|bluray|blu-ray|web-?dl|webrip|web|hdtv|hdrip)\b/i;
  var TV_VERIFIED_DIGITAL_RE = /\b(web-?dl|webrip|bluray|blu-ray|bdrip|brrip|hdrip|remux)\b/i;
  var TV_RES_RANK = { CAM: 1, HD: 2, "4K": 3 };

  function parseTvResolutionTier(raw) {
    if (!raw || typeof raw !== "string") return "";
    var text = raw.trim();
    if (!text) return "";
    if (TV_RES_CAM_RE.test(text)) return "CAM";
    if (TV_RES_4K_RE.test(text)) return "4K";
    if (TV_RES_HD_RE.test(text)) return "HD";
    return "";
  }

  function formatTvDualResolution(torrentTier, embeddedTier) {
    var torrent = torrentTier || "";
    var embedded = embeddedTier || "";
    if (!torrent && !embedded) return "";
    if (!torrent) return embedded;
    if (!embedded) return torrent;
    if (torrent === embedded) return torrent;
    return torrent + "/" + embedded;
  }

  function splitTvDualQuality(raw) {
    if (!raw || typeof raw !== "string" || raw.indexOf("/") === -1) {
      return { torrent: "", embedded: "", isDual: false };
    }
    var parts = raw.split("/");
    var left = parseTvResolutionTier(parts[0]);
    var right = parseTvResolutionTier(parts[1]);
    if (!left && !right) return { torrent: "", embedded: "", isDual: false };
    return { torrent: left, embedded: right, isDual: true };
  }

  function parseTvResolutionLabel(raw) {
    if (!raw || typeof raw !== "string") return "";
    var text = raw.trim();
    if (!text) return "";
    var dual = splitTvDualQuality(text);
    if (dual.isDual) return formatTvDualResolution(dual.torrent, dual.embedded);
    return parseTvResolutionTier(text);
  }

  function isTvCamLabel(raw) {
    if (!raw || typeof raw !== "string") return false;
    var dual = splitTvDualQuality(raw);
    if (dual.isDual) {
      return dual.embedded === "CAM" || (!dual.embedded && dual.torrent === "CAM");
    }
    return parseTvResolutionTier(raw) === "CAM";
  }

  function pickHighestTvResolution(list) {
    var best = "";
    for (var i = 0; i < list.length; i++) {
      var tier = list[i];
      if (!tier) continue;
      if (!best || TV_RES_RANK[tier] > TV_RES_RANK[best]) {
        best = tier;
      }
    }
    return best;
  }

  function resolveVerifiedDigitalTorrentTv(torrents) {
    if (!Array.isArray(torrents) || torrents.length === 0) return "";
    var verified = [];
    for (var vi = 0; vi < torrents.length; vi++) {
      var vtor = torrents[vi];
      if (!vtor) continue;
      var vCombined = ((vtor.quality || "") + " " + (vtor.type || "") + " " + (vtor.title || "")).trim();
      if (!vCombined || TV_RES_CAM_RE.test(vCombined)) continue;
      var vTier = parseTvResolutionTier(vCombined);
      if (vTier !== "HD" && vTier !== "4K") continue;
      var vType = String(vtor.type || "").trim().toLowerCase();
      if (vType === "yts" || vType === "bluray" || vType === "web" || TV_VERIFIED_DIGITAL_RE.test(vCombined)) {
        verified.push(vTier);
      }
    }
    return pickHighestTvResolution(verified);
  }

  function hasVerifiedNonCamHdTorrentTv(torrents) {
    return Boolean(resolveVerifiedDigitalTorrentTv(torrents));
  }

  function resolveTvItemResolution(kind, raw, embeddedOverride) {
    if (!raw || typeof raw !== "object") return "";
    if (kind === "fixture" || kind === "sports") {
      var explicitSp = parseTvResolutionTier(raw.quality);
      if (explicitSp) return explicitSp;
      var streams = Array.isArray(raw.embed_streams)
        ? raw.embed_streams
        : Array.isArray(raw.mirrors)
          ? raw.mirrors
          : [];
      if (streams.length === 0) return "";
      var streamTiers = [];
      for (var si = 0; si < streams.length; si++) {
        var st = streams[si];
        if (!st) continue;
        streamTiers.push(parseTvResolutionTier((st.quality || "") + " " + (st.label || st.name || "")));
      }
      return pickHighestTvResolution(streamTiers);
    }

    var dualQuality = splitTvDualQuality(raw.quality);
    var singleExplicit = dualQuality.isDual ? "" : parseTvResolutionTier(raw.quality);
    var hasOverride = arguments.length >= 3 && embeddedOverride !== undefined;
    var hasFieldEmbedded = raw.embedded_quality !== undefined;
    var fieldEmbedded = hasFieldEmbedded
      ? String(raw.embedded_quality || "").trim().toLowerCase() === "none"
        ? ""
        : parseTvResolutionTier(raw.embedded_quality)
      : "";

    var isTmdbCam = singleExplicit === "CAM" || (!hasOverride && hasFieldEmbedded && fieldEmbedded === "CAM");
    var hasTorrents = Array.isArray(raw.torrents) && raw.torrents.length > 0;
    var verifiedDigital = hasTorrents ? resolveVerifiedDigitalTorrentTv(raw.torrents) : "";

    var torrentTier = "";
    if (hasTorrents) {
      if (isTmdbCam) {
        torrentTier = verifiedDigital || "CAM";
      } else {
        var torrentTiers = [];
        for (var ti = 0; ti < raw.torrents.length; ti++) {
          var tor = raw.torrents[ti];
          if (!tor) continue;
          torrentTiers.push(
            parseTvResolutionTier((tor.quality || "") + " " + (tor.type || "") + " " + (tor.title || ""))
          );
        }
        torrentTier = pickHighestTvResolution(torrentTiers);
      }
    } else if (raw.torrent_quality !== undefined) {
      torrentTier = parseTvResolutionTier(raw.torrent_quality);
    } else if (dualQuality.isDual) {
      torrentTier = dualQuality.torrent;
    }

    var embeddedTier = "";
    if (hasOverride) {
      embeddedTier = embeddedOverride ? parseTvResolutionTier(embeddedOverride) : "";
    } else if (hasFieldEmbedded) {
      embeddedTier = fieldEmbedded === "CAM" && verifiedDigital ? "" : fieldEmbedded;
    } else if (dualQuality.isDual) {
      embeddedTier = dualQuality.embedded;
    } else if (singleExplicit === "CAM") {
      embeddedTier = verifiedDigital ? "" : "CAM";
    } else if (singleExplicit) {
      var explicitTorrentField = parseTvResolutionTier(raw.torrent_quality);
      if (!explicitTorrentField || explicitTorrentField !== singleExplicit) {
        embeddedTier = singleExplicit;
      }
    }

    return formatTvDualResolution(torrentTier, embeddedTier);
  }

  function parseTvEmbedResolutionEvent(rawData) {
    var payload = rawData;
    if (typeof payload === "string") {
      var trimmed = payload.trim();
      if (!trimmed || trimmed.charAt(0) !== "{") return "";
      try {
        payload = JSON.parse(trimmed);
      } catch (_e) {
        return "";
      }
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return "";
    var nested = payload.data && typeof payload.data === "object" && !Array.isArray(payload.data) ? payload.data : null;

    var strCands = [
      payload.quality,
      payload.resolution,
      payload.currentQuality,
      payload.level,
      nested && nested.quality,
      nested && nested.resolution,
      nested && nested.currentQuality,
      nested && nested.level,
    ];
    for (var i = 0; i < strCands.length; i++) {
      if (typeof strCands[i] === "string") {
        var t = parseTvResolutionTier(strCands[i]);
        if (t) return t;
      }
    }

    var heightCands = [
      payload.videoHeight,
      payload.height,
      payload.resolutionHeight,
      nested && nested.videoHeight,
      nested && nested.height,
      nested && nested.resolutionHeight,
    ];
    for (var j = 0; j < heightCands.length; j++) {
      var h = Number(heightCands[j]);
      if (isFinite(h) && h >= 2000) return "4K";
      if (isFinite(h) && h >= 700) return "HD";
    }

    var evRaw = payload.event || payload.type || (nested && (nested.event || nested.type)) || "";
    var evNorm = typeof evRaw === "string" ? evRaw.trim().toLowerCase() : "";
    if (
      evNorm === "quality" ||
      evNorm === "qualitychange" ||
      evNorm === "quality_change" ||
      evNorm === "resolution" ||
      evNorm === "resolutionchange" ||
      evNorm === "level" ||
      evNorm === "levelswitched"
    ) {
      var infoCands = [payload.info, payload.value, nested && nested.info, nested && nested.value];
      for (var k = 0; k < infoCands.length; k++) {
        if (typeof infoCands[k] === "string") {
          var tInfo = parseTvResolutionTier(infoCands[k]);
          if (tInfo) return tInfo;
        }
        var hInfo = Number(infoCands[k]);
        if (isFinite(hInfo) && hInfo >= 2000) return "4K";
        if (isFinite(hInfo) && hInfo >= 700) return "HD";
      }
    }
    return "";
  }

  function resolveTvDetailResolution(kind, item, previewItem, extraTorrents) {
    if (kind !== "movie" && kind !== "series" && kind !== "anime") {
      return resolveTvItemResolution(kind, item) || resolveTvItemResolution(kind, previewItem) || "";
    }
    var mergedItem = item;
    if (Array.isArray(extraTorrents) && extraTorrents.length > 0 && item && typeof item === "object") {
      var baseTorrents = Array.isArray(item.torrents) ? item.torrents : [];
      if (baseTorrents.length === 0) {
        mergedItem = Object.assign({}, item, { torrents: extraTorrents });
      }
    }
    if (isTvCamTitle(kind, mergedItem, previewItem)) return "CAM";
    return resolveTvItemResolution(kind, mergedItem) || resolveTvItemResolution(kind, previewItem) || "";
  }

  function extractTvItemYear(kind, raw) {
    if (!raw || typeof raw !== "object") return "";
    var candidates =
      kind === "fixture" || kind === "sports"
        ? [raw.year, raw.start, raw.starts_at]
        : [raw.year, raw.release_date, raw.premiered];
    for (var i = 0; i < candidates.length; i++) {
      var val = candidates[i];
      if (typeof val === "number") {
        if (val >= 1900 && val <= 2099) return String(Math.floor(val));
        continue;
      }
      if (typeof val !== "string" || !val.trim()) continue;
      var trimmed = val.trim();
      var iso = /^(19\d{2}|20\d{2})\b/.exec(trimmed);
      if (iso) return iso[1];
      var ms = Date.parse(trimmed);
      if (!isNaN(ms)) {
        var yr = new Date(ms).getUTCFullYear();
        if (yr >= 1900 && yr <= 2099) return String(yr);
      }
      var any = /\b(19\d{2}|20\d{2})\b/.exec(trimmed);
      if (any) return any[1];
    }
    return "";
  }

  // Export pure helpers when loaded in Node for testing
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      parseTvResolutionTier: parseTvResolutionTier,
      parseTvResolutionLabel: parseTvResolutionLabel,
      formatTvDualResolution: formatTvDualResolution,
      parseTvEmbedResolutionEvent: parseTvEmbedResolutionEvent,
      resolveTvItemResolution: resolveTvItemResolution,
      resolveTvDetailResolution: resolveTvDetailResolution,
      extractTvItemYear: extractTvItemYear,
      formatTvResumeTime: formatTvResumeTime,
      parseTvEmbedMessage: parseTvEmbedMessage,
      parseContinueWatchingEpisode: parseContinueWatchingEpisode,
      formatContinueTimeLeft: formatContinueTimeLeft,
      buildContinueWatchingEntry: buildContinueWatchingEntry,
      toSmallPoster: toSmallPoster,
      toHeroBackdrop: toHeroBackdrop,
      pickDistinctBackdrop: pickDistinctBackdrop,
      getHomeRowLimit: getHomeRowLimit,
      POSTER_GRID_COLS: POSTER_GRID_COLS,
      getPosterPageSize: getPosterPageSize,
      getSportsPageSize: getSportsPageSize,
      EMBED_LOAD_TIMEOUT_MS: EMBED_LOAD_TIMEOUT_MS,
      isSdSportsMirror: isSdSportsMirror,
      isDamiTvSportsMirror: isDamiTvSportsMirror,
      isSlowNetworkConnection: isSlowNetworkConnection,
      orderSportsMirrors: orderSportsMirrors,
      formatShortSportsServerLabel: formatShortSportsServerLabel,
      getInitialStandardServerIndex: getInitialStandardServerIndex,
      moveFocusCoords: moveFocusCoords,
      classifyRemoteKey: classifyRemoteKey,
      getNavTabIndex: getNavTabIndex,
      getDefaultNavFocus: getDefaultNavFocus,
      formatSavedNavLabel: formatSavedNavLabel,
      shouldScrollToTopOnRender: shouldScrollToTopOnRender,
      resolvePagerFocusTarget: resolvePagerFocusTarget,
      computeTotalPages: computeTotalPages,
      dedupeCatalogItems: dedupeCatalogItems,
      fetchDedupedCatalogPage: fetchDedupedCatalogPage,
      parseTvPath: parseTvPath,
      splitHeroTitle: splitHeroTitle,
      computeHeroFocalPoint: computeHeroFocalPoint,
      getTeamInitials: getTeamInitials,
      formatFixtureOddLabel: formatFixtureOddLabel,
      formatFixtureOddValue: formatFixtureOddValue,
      extractFixtureOdds: extractFixtureOdds,
      getFixtureSportIcon: getFixtureSportIcon,
      getFixtureDisplayTitle: getFixtureDisplayTitle,
      normalizeTvSubtitleLang: normalizeTvSubtitleLang,
      getTvSubtitleLabel: getTvSubtitleLabel,
      buildUniversalPlayerQuery: buildUniversalPlayerQuery,
      isTvCamTitle: isTvCamTitle,
      buildCamUniversalPlayerQuery: buildCamUniversalPlayerQuery,
      getPreferredTvServer: getPreferredTvServer,
      setPreferredTvServer: setPreferredTvServer,
      tvServerSupportsSubtitles: tvServerSupportsSubtitles,
      getServerGuideConfig: getServerGuideConfig,
      shouldEnableApkPlayerCursor: shouldEnableApkPlayerCursor,
      shouldCollapseCursorBar: shouldCollapseCursorBar,
      PLAYER_CURSOR_BAR_IDLE_MS: PLAYER_CURSOR_BAR_IDLE_MS,
      TIZEN_BACK: TIZEN_BACK,
      WEBOS_BACK: WEBOS_BACK,
      TV_UI_STRINGS: TV_UI_STRINGS,
      normalizeTvUiLang: normalizeTvUiLang,
      getTvUiString: getTvUiString,
      uiText: uiText,
      formatTvGenreLabel: formatTvGenreLabel,
      TV_GENRE_LABELS_TL: TV_GENRE_LABELS_TL,
      resolveTvAppContext: resolveTvAppContext,
      shouldShowFullDesignButton: shouldShowFullDesignButton,
      LOW_END_MODE_STORAGE_KEY: LOW_END_MODE_STORAGE_KEY,
      parseLowEndModeValue: parseLowEndModeValue,
      shouldAutoEnableLowEndMode: shouldAutoEnableLowEndMode,
      isSportsEventUpcoming: isSportsEventUpcoming,
      countLiveSportsByLeague: countLiveSportsByLeague,
      isFixtureUpcoming: isFixtureUpcoming,
      ANIME_SERVERS: ANIME_SERVERS,
      ANIME_AUDIO_PREF_KEY: ANIME_AUDIO_PREF_KEY,
      normalizeAnimeAudioPref: normalizeAnimeAudioPref,
      isAnimeDubServer: isAnimeDubServer,
      getInitialAnimeServerIndex: getInitialAnimeServerIndex,
      getNextFallbackServerIndex: getNextFallbackServerIndex,
      groupGlobalSearchResults: groupGlobalSearchResults,
      resolveSeeMoreMoviesGenre: resolveSeeMoreMoviesGenre,
    };
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  // ---------- Icons (crisp line SVGs) ----------

  var ICONS = {
    search:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
    saved:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    savedFilled:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    monitor:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/></svg>',
    back:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    play:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l15 8-15 8z"/></svg>',
    servers:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M6 6.5h.01"/><path d="M6 17.5h.01"/></svg>',
    subtitles:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 10h4"/><path d="M13 10h4"/><path d="M7 14h6"/><path d="M15 14h2"/></svg>',
    cursor:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 4 7 16 2.5-6.5L20 11z"/></svg>',
    reload:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    language:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.6 3.9 5.7 3.9 9s-1.4 6.4-3.9 9c-2.5-2.6-3.9-5.7-3.9-9S9.5 5.6 12 3"/></svg>',
    bolt:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
    help:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>',
    menu:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>',
    download:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    external:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    externalLarge:
      '<svg class="tv-fixtures-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    grid:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    list:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg>',
    sliders:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="11" cy="18" r="2" fill="currentColor"/></svg>',
    chevronDown:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    chevronRight:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
    clock:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  };

  // ---------- App State & Caches ----------

  var appEl = document.getElementById("tv-app");
  var infoTitleEl = document.getElementById("tv-info-title");
  var infoSubEl = document.getElementById("tv-info-sub");

  // Restore the saved interface language (English / Tagalog) for this boot.
  try {
    currentUiLang = normalizeTvUiLang(window.localStorage.getItem(TV_UI_LANG_KEY));
  } catch (e) {
    currentUiLang = "en";
  }
  document.documentElement.setAttribute("lang", currentUiLang);
  if (infoSubEl) infoSubEl.textContent = uiText("loadingCatalog");
  updateStaticChromeLanguage();

  var focusRows = [];
  var focusRow = 0;
  var focusCol = 0;
  var navStack = [];
  var currentRoute = null;
  var renderToken = 0;
  var searchTimer = null;
  var prefetchTimer = null;
  var activeCleanup = null;

  var cache = {
    homeMovies: null,
    catalogStreams: {},
    moviesPages: {},
    seriesPages: {},
    animePages: {},
    sportsAll: null,
    fixturesSidebar: null,
    fixturesMatches: {},
    fixturesMatchesAt: {},
    fixturesLastList: [],
    fixtureSportNames: {},
    fixtureTournamentNames: {},
    itemPreview: {},
    detail: {},
    detailInFlight: {},
    posterAccent: {},
    heroFocalPoint: {},
  };

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    if (s === 0) {
      var v = Math.round(l * 255);
      return [v, v, v];
    }
    function hue2rgb(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [
      Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
      Math.round(hue2rgb(p, q, h) * 255),
      Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
    ];
  }

  function getGenreFallbackAccent(genres) {
    var g = Array.isArray(genres) && genres.length > 0 ? String(genres[0]).toLowerCase() : "";
    if (g.indexOf("horror") !== -1 || g.indexOf("thriller") !== -1 || g.indexOf("crime") !== -1) return [244, 63, 94];
    if (g.indexOf("action") !== -1 || g.indexOf("war") !== -1) return [249, 115, 22];
    if (g.indexOf("sci-fi") !== -1 || g.indexOf("science") !== -1) return [14, 165, 233];
    if (g.indexOf("comedy") !== -1 || g.indexOf("family") !== -1) return [234, 179, 8];
    if (g.indexOf("fantasy") !== -1 || g.indexOf("mystery") !== -1) return [168, 85, 247];
    if (g.indexOf("adventure") !== -1 || g.indexOf("documentary") !== -1) return [16, 185, 129];
    return [59, 130, 246];
  }

  function applyHeroAccent(heroEl, rgb) {
    if (!heroEl || !rgb) return;
    var r = rgb[0], g = rgb[1], b = rgb[2];
    heroEl.style.setProperty("--hero-accent", "rgb(" + r + ", " + g + ", " + b + ")");
    heroEl.style.setProperty("--hero-accent-glow", "rgba(" + r + ", " + g + ", " + b + ", 0.48)");
    heroEl.style.setProperty("--hero-accent-soft", "rgba(" + r + ", " + g + ", " + b + ", 0.22)");
  }

  function extractPosterAccent(imageUrl, genres, onColor) {
    var fallback = getGenreFallbackAccent(genres);
    if (!imageUrl) {
      onColor(fallback);
      return;
    }
    if (cache.posterAccent[imageUrl]) {
      onColor(cache.posterAccent[imageUrl]);
      return;
    }
    onColor(fallback);

    try {
      var probe = new Image();
      probe.crossOrigin = "anonymous";
      probe.onload = function () {
        try {
          var canvas = document.createElement("canvas");
          var w = 24, h = 36;
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext("2d");
          if (!ctx) return;
          ctx.drawImage(probe, 0, 0, w, h);
          var data = ctx.getImageData(0, 0, w, h).data;

          // Bucket vibrant pixels across 12 hue sectors and pick the strongest accent
          var buckets = [];
          for (var bIdx = 0; bIdx < 12; bIdx++) {
            buckets.push({ weight: 0, r: 0, g: 0, b: 0 });
          }
          for (var i = 0; i < data.length; i += 4) {
            var pr = data[i], pg = data[i + 1], pb = data[i + 2], pa = data[i + 3];
            if (pa < 200) continue;
            var hsl = rgbToHsl(pr, pg, pb);
            var sat = hsl[1], light = hsl[2];
            if (sat < 0.22 || light < 0.14 || light > 0.86) continue;
            var sector = Math.min(11, Math.floor(hsl[0] * 12));
            var weight = sat * sat * (1 - Math.abs(light - 0.5) * 1.2);
            buckets[sector].weight += weight;
            buckets[sector].r += pr * weight;
            buckets[sector].g += pg * weight;
            buckets[sector].b += pb * weight;
          }

          var best = null;
          for (var k = 0; k < buckets.length; k++) {
            if (buckets[k].weight > 0.4 && (!best || buckets[k].weight > best.weight)) {
              best = buckets[k];
            }
          }
          if (!best) {
            cache.posterAccent[imageUrl] = fallback;
            return;
          }
          var avgR = best.r / best.weight;
          var avgG = best.g / best.weight;
          var avgB = best.b / best.weight;
          var bestHsl = rgbToHsl(avgR, avgG, avgB);
          // Normalize into a vivid, high-contrast TV UI accent
          var normS = Math.max(0.68, Math.min(0.92, bestHsl[1] * 1.15));
          var normL = Math.max(0.54, Math.min(0.62, bestHsl[2] < 0.45 ? 0.57 : bestHsl[2]));
          var accentRgb = hslToRgb(bestHsl[0], normS, normL);
          cache.posterAccent[imageUrl] = accentRgb;
          onColor(accentRgb);
        } catch (e) {
          // Canvas tainted by CORS — keep genre fallback silently
        }
      };
      probe.src = imageUrl;
    } catch (e) {
      // Ignore probe errors
    }
  }

  function extractHeroFocalPoint(imageUrl, onFocalPoint) {
    var fallback = { x: 50, y: 12 };
    if (!imageUrl) {
      onFocalPoint(fallback);
      return;
    }
    if (cache.heroFocalPoint[imageUrl]) {
      onFocalPoint(cache.heroFocalPoint[imageUrl]);
      return;
    }
    onFocalPoint(fallback);

    try {
      var probe = new Image();
      probe.crossOrigin = "anonymous";
      probe.onload = function () {
        try {
          var natW = probe.naturalWidth || 64;
          var natH = probe.naturalHeight || 96;
          var w = 64;
          var h = clamp(Math.round((w * natH) / Math.max(1, natW)), 16, 96);
          var canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext("2d");
          if (!ctx) return;
          ctx.drawImage(probe, 0, 0, w, h);
          var data = ctx.getImageData(0, 0, w, h).data;

          var finish = function (faceBoxes) {
            var pt = computeHeroFocalPoint(data, w, h, faceBoxes);
            cache.heroFocalPoint[imageUrl] = pt;
            onFocalPoint(pt);
          };

          if (typeof window !== "undefined" && typeof window.FaceDetector === "function") {
            try {
              var detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 5 });
              detector.detect(probe).then(
                function (faces) {
                  var boxes = [];
                  if (Array.isArray(faces)) {
                    for (var i = 0; i < faces.length; i++) {
                      var bb = faces[i] && faces[i].boundingBox;
                      if (bb && bb.width > 0 && bb.height > 0) {
                        boxes.push({
                          x: bb.x / Math.max(1, natW),
                          y: bb.y / Math.max(1, natH),
                          width: bb.width / Math.max(1, natW),
                          height: bb.height / Math.max(1, natH),
                        });
                      }
                    }
                  }
                  finish(boxes);
                },
                function () {
                  finish(null);
                }
              );
              return;
            } catch (e) {
              // FaceDetector unavailable at runtime — fall back to pixel saliency
            }
          }
          finish(null);
        } catch (e) {
          // Canvas tainted by CORS — keep default focal point silently
        }
      };
      probe.src = imageUrl;
    } catch (e) {
      // Ignore probe errors
    }
  }

  // ---------- Focus Engine ----------

  function setFocusRows(rows, targetRow, targetCol) {
    focusRows = rows.filter(function (r) {
      return r && r.length > 0;
    });
    if (focusRows.length === 0) {
      focusRow = 0;
      focusCol = 0;
      return;
    }
    focusRow = clamp(typeof targetRow === "number" ? targetRow : 0, 0, focusRows.length - 1);
    focusCol = clamp(
      typeof targetCol === "number" ? targetCol : 0,
      0,
      focusRows[focusRow].length - 1
    );
    applyFocus(false);
  }

  // Horizontal rows fade their cropped peek card at the right edge, unless
  // the row is scrolled to its end (or does not overflow at all).
  function syncTrackFade(track) {
    if (!track || !track.classList) return;
    var atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    track.classList.toggle("tv-track-at-end", atEnd);
  }

  function syncEpGridScroll(grid) {
    if (!grid || !grid.classList) return;
    var atTop = grid.scrollTop <= 2;
    var atBottom = grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 2;
    var wrap = grid.parentNode;
    if (wrap && wrap.classList && wrap.classList.contains("tv-ep-scroll-wrap")) {
      wrap.classList.toggle("tv-ep-scroll-at-top", atTop);
      wrap.classList.toggle("tv-ep-scroll-at-bottom", atBottom);
    }
  }

  function syncAllTrackFades() {
    var tracks = document.querySelectorAll(".tv-row-track, .tv-strip-track");
    for (var i = 0; i < tracks.length; i++) {
      syncTrackFade(tracks[i]);
    }
    var epGrids = document.querySelectorAll(".tv-ep-grid");
    for (var g = 0; g < epGrids.length; g++) {
      syncEpGridScroll(epGrids[g]);
    }
  }

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener(
      "scroll",
      function (event) {
        var t = event.target;
        if (!t || !t.classList) return;
        if (
          t.classList.contains("tv-row-track") ||
          t.classList.contains("tv-strip-track")
        ) {
          syncTrackFade(t);
        } else if (t.classList.contains("tv-ep-grid")) {
          syncEpGridScroll(t);
        }
      },
      true
    );
  }

  // Track active input modality so sticky TV WebView :hover never highlights
  // a second card alongside D-pad .tv-focused, while real mouse hover moves
  // the single .tv-focused highlight cleanly.
  var tvInputMode = "remote";
  var lastPointerX = null;
  var lastPointerY = null;

  function setTvInputMode(mode) {
    var next = mode === "pointer" ? "pointer" : "remote";
    if (tvInputMode === next) return;
    tvInputMode = next;
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.setAttribute("data-tv-input", next);
    }
  }

  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.setAttribute("data-tv-input", tvInputMode);
  }
  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener(
      "pointermove",
      function (ev) {
        if (!ev || (ev.pointerType && ev.pointerType !== "mouse")) return;
        if (lastPointerX === null || lastPointerY === null) {
          lastPointerX = ev.clientX;
          lastPointerY = ev.clientY;
          return;
        }
        if (Math.abs(ev.clientX - lastPointerX) > 3 || Math.abs(ev.clientY - lastPointerY) > 3) {
          lastPointerX = ev.clientX;
          lastPointerY = ev.clientY;
          setTvInputMode("pointer");
        }
      },
      { passive: true }
    );
  }

  function applyFocus(shouldScroll) {
    if (typeof document !== "undefined" && document.querySelectorAll) {
      var prevFocused = document.querySelectorAll(".tv-focused");
      for (var pf = 0; pf < prevFocused.length; pf++) {
        prevFocused[pf].classList.remove("tv-focused");
      }
    }
    for (var r = 0; r < focusRows.length; r++) {
      var rowItems = focusRows[r];
      for (var c = 0; c < rowItems.length; c++) {
        var item = rowItems[c];
        if (!item || !item.el) continue;
        if (r === focusRow && c === focusCol) {
          item.el.classList.add("tv-focused");
        } else {
          item.el.classList.remove("tv-focused");
        }
      }
    }

    var active = getFocusedItem();
    if (!active || !active.el) return;

    try {
      active.el.focus({ preventScroll: true });
    } catch (e) {
      active.el.focus();
    }

    if (infoTitleEl) infoTitleEl.textContent = active.title || "ArvlFlix";
    if (infoSubEl) infoSubEl.textContent = active.subtitle || "";

    if (prefetchTimer) {
      clearTimeout(prefetchTimer);
      prefetchTimer = null;
    }
    if (active.prefetchKind === "movie" && active.prefetchId) {
      var pfId = active.prefetchId;
      prefetchTimer = setTimeout(function () {
        fetchDetailPayload("movie", pfId).catch(function () {});
      }, 200);
    }

    if (shouldScroll !== false) {
      var scrollBehavior = getLowEndMode() ? "auto" : "smooth";
      if (focusRow === 0 && !document.body.classList.contains("tv-player-mode")) {
        try {
          window.scrollTo({ top: 0, behavior: scrollBehavior });
        } catch (e) {
          window.scrollTo(0, 0);
        }
      } else {
        var scrollEl = active.scrollEl || active.el;
        if (scrollEl && typeof scrollEl.scrollIntoView === "function") {
          scrollEl.scrollIntoView({ block: "center", inline: "center", behavior: scrollBehavior });
        }
        if (focusCol === 0 && typeof active.el.closest === "function") {
          var rowTrack = active.el.closest(".tv-row-track");
          if (rowTrack) {
            if (typeof rowTrack.scrollTo === "function") {
              rowTrack.scrollTo({ left: 0, behavior: scrollBehavior });
            } else {
              rowTrack.scrollLeft = 0;
            }
          }
        }
      }
    }

    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(syncAllTrackFades);
    } else {
      syncAllTrackFades();
    }
  }

  function getFocusedItem() {
    if (!focusRows[focusRow]) return null;
    return focusRows[focusRow][focusCol] || null;
  }

  function bindFocusable(elNode, rowIdx, colIdx, meta) {
    elNode.setAttribute("tabindex", "0");
    elNode.classList.add("tv-focusable");
    elNode._tvCoords = { row: rowIdx, col: colIdx, meta: meta };
    if (elNode._tvBound) return;
    elNode._tvBound = true;
    elNode.addEventListener("click", function (e) {
      e.preventDefault();
      var info = elNode._tvCoords;
      if (!info) return;
      focusRow = info.row;
      focusCol = info.col;
      applyFocus(false);
      if (info.meta && !info.meta.disabled && info.meta.onActivate) info.meta.onActivate();
    });
    elNode.addEventListener("mouseenter", function () {
      if (tvInputMode !== "pointer") return;
      var activeModal = activeUpdateModal || activeHelpModal || activeSettingsModal || activeSeasonModal;
      if (activeModal && activeModal.el && !activeModal.el.contains(elNode)) {
        return;
      }
      var info = elNode._tvCoords;
      if (!info) return;
      if (focusRow !== info.row || focusCol !== info.col) {
        focusRow = info.row;
        focusCol = info.col;
        applyFocus(false);
      }
    });
    elNode.addEventListener("focus", function () {
      var activeModal = activeUpdateModal || activeHelpModal || activeSettingsModal || activeSeasonModal;
      if (activeModal && activeModal.el && !activeModal.el.contains(elNode)) {
        return;
      }
      var info = elNode._tvCoords;
      if (!info) return;
      if (focusRow !== info.row || focusCol !== info.col) {
        focusRow = info.row;
        focusCol = info.col;
        applyFocus(false);
      }
    });
  }

  function registerRows(rows, targetRow, targetCol) {
    var clean = rows.filter(function (r) {
      return r && r.length > 0;
    });
    // Don't let async background page renders steal remote focus while a modal is open.
    var activeModal = activeUpdateModal || activeHelpModal || activeSettingsModal || activeSeasonModal;
    if (activeModal && activeModal.el && clean.length > 0) {
      var firstEl = clean[0][0] && clean[0][0].el;
      if (firstEl && !activeModal.el.contains(firstEl)) {
        activeModal.prevRows = clean;
        activeModal.prevRow = typeof targetRow === "number" ? targetRow : 0;
        activeModal.prevCol = typeof targetCol === "number" ? targetCol : 0;
        return;
      }
    }
    for (var r = 0; r < clean.length; r++) {
      for (var c = 0; c < clean[r].length; c++) {
        bindFocusable(clean[r][c].el, r, c, clean[r][c]);
      }
    }
    setFocusRows(clean, targetRow, targetCol);
  }

  // ---------- TV-Only Navigation (replaceState only) ----------

  function routeToUrl(route) {
    var url = route.path;
    var params = [];
    if (route.scope) params.push("scope=" + encodeURIComponent(route.scope));
    if (route.genre && route.genre !== "All") params.push("genre=" + encodeURIComponent(route.genre));
    if (route.sport) params.push("sport=" + encodeURIComponent(route.sport));
    if (route.tournament) params.push("tournament=" + encodeURIComponent(route.tournament));
    if (route.live) params.push("live=1");
    if (route.page && route.page > 1) params.push("page=" + route.page);
    if (route.query) params.push("q=" + encodeURIComponent(route.query));
    if (route.season && route.season > 0) params.push("season=" + route.season);
    if (route.episode && route.episode > 0) params.push("episode=" + route.episode);
    return params.length ? url + "?" + params.join("&") : url;
  }

  function navigate(nextRoute, options) {
    var opts = options || {};
    var parsed = parseTvPath(nextRoute.path, "");
    var merged = {
      path: parsed.path,
      page: nextRoute.page || parsed.page || 1,
      scope: nextRoute.scope !== undefined ? nextRoute.scope : parsed.scope,
      query: nextRoute.query !== undefined ? nextRoute.query : parsed.query,
      genre: nextRoute.genre !== undefined ? nextRoute.genre : parsed.genre,
      sport: nextRoute.sport !== undefined ? nextRoute.sport : parsed.sport,
      tournament: nextRoute.tournament !== undefined ? nextRoute.tournament : parsed.tournament,
      live: nextRoute.live !== undefined ? Boolean(nextRoute.live) : parsed.live,
      season: nextRoute.season !== undefined ? nextRoute.season : parsed.season,
      episode: nextRoute.episode !== undefined ? nextRoute.episode : parsed.episode,
      mediaType: nextRoute.mediaType || parsed.mediaType,
      mediaId: nextRoute.mediaId || parsed.mediaId,
    };

    var pushedHistory = false;
    if (currentRoute && !opts.replace) {
      try {
        if (typeof window.history.pushState === "function") {
          window.history.pushState({ tvRoute: merged }, "", routeToUrl(merged));
          pushedHistory = true;
        }
      } catch (e) {
        // Ignore history errors
      }
      navStack.push({
        route: currentRoute,
        focusRow: focusRow,
        focusCol: focusCol,
        hasHistory: pushedHistory,
      });
    }
    currentRoute = merged;
    if (!pushedHistory) {
      try {
        window.history.replaceState({ tvRoute: merged }, "", routeToUrl(merged));
      } catch (e) {
        // Ignore history errors
      }
    }
    renderCurrentRoute(opts.focusRow, opts.focusCol, opts.keepPagerId || null);
  }

  function goBack(fromPopstate, popEvent) {
    if (closeUpdateModal() || closeSeasonModal() || closeHelpModal() || closeSettingsModal()) {
      if (fromPopstate) {
        try {
          window.history.pushState({ tvRoute: currentRoute }, "", routeToUrl(currentRoute));
        } catch (e) {
          // Ignore
        }
      }
      return;
    }

    if (currentRoute && currentRoute._onBack && currentRoute._onBack()) {
      if (fromPopstate) {
        try {
          window.history.pushState({ tvRoute: currentRoute }, "", routeToUrl(currentRoute));
        } catch (e) {
          // Ignore
        }
      }
      return;
    }

    if (navStack.length > 0) {
      if (!fromPopstate && navStack[navStack.length - 1].hasHistory && typeof window.history.back === "function") {
        // Keep WebView/browser history aligned with navStack; popstate completes the transition.
        window.history.back();
        return;
      }
      var prev = navStack.pop();
      currentRoute = prev.route;
      try {
        window.history.replaceState({ tvRoute: prev.route }, "", routeToUrl(prev.route));
      } catch (e) {
        // Ignore
      }
      renderCurrentRoute(prev.focusRow, prev.focusCol, null);
      return;
    }

    if (fromPopstate) {
      var poppedRoute =
        (popEvent && popEvent.state && popEvent.state.tvRoute) ||
        parseTvPath(window.location.pathname, window.location.search);
      currentRoute = poppedRoute;
      renderCurrentRoute(undefined, undefined, null);
      return;
    }

    if (!currentRoute || currentRoute.path === "/tv") {
      focusRow = 0;
      focusCol = 0;
      applyFocus(true);
      return;
    }

    navigate({ path: "/tv", page: 1, scope: "", query: "", genre: "All" }, { replace: true, focusRow: 0, focusCol: 0 });
  }

  function updateStaticChromeLanguage() {
    var hintEl = document.querySelector(".tv-info-hint");
    if (hintEl) {
      hintEl.innerHTML =
        currentUiLang === "tl"
          ? "<strong>Mga Arrow</strong> Gumalaw &nbsp;&nbsp; <strong>OK</strong> Piliin &nbsp;&nbsp; <strong>Back</strong> Bumalik"
          : "<strong>Arrows</strong> Move &nbsp;&nbsp; <strong>OK</strong> Select &nbsp;&nbsp; <strong>Back</strong> Return";
    }
  }

  function setTvUiLang(lang) {
    currentUiLang = normalizeTvUiLang(lang);
    try {
      window.localStorage.setItem(TV_UI_LANG_KEY, currentUiLang);
    } catch (e) {
      // Ignore storage errors
    }
    document.documentElement.setAttribute("lang", currentUiLang);
    updateStaticChromeLanguage();
  }

  function getTvUiLanguageToggleLabel() {
    return currentUiLang === "tl" ? uiText("switchToEnglish") : uiText("switchToTagalog");
  }

  // English <-> Tagalog toggle. The player updates in place (re-rendering
  // it would restart playback); every other page re-renders in the new
  // language with focus restored to the same row/column.
  function toggleTvUiLanguage() {
    setTvUiLang(currentUiLang === "tl" ? "en" : "tl");
    if (currentRoute && typeof currentRoute._applyUiLanguage === "function") {
      currentRoute._applyUiLanguage();
      return;
    }
    renderCurrentRoute(focusRow, focusCol, null);
  }

  function makeUiLanguageButton() {
    return makeIconButton("dark", ICONS.language, getTvUiLanguageToggleLabel());
  }

  function makeUiLanguageFocusItem(btn) {
    return {
      el: btn,
      title: uiText("language"),
      subtitle: uiText("languageSwitchSub"),
      onActivate: toggleTvUiLanguage,
    };
  }

  function openFixturesHub() {
    navigate({
      path: "/tv/sports",
      page: 1,
      sport: "",
      tournament: "",
      live: false,
      scope: "",
      query: "",
      genre: "All",
    });
  }

  function openDetail(kind, item) {
    var id = kind === "sports" ? item.slug : String(item.id);
    cache.itemPreview[kind + ":" + id] = item;
    navigate({
      path: "/tv/watch/" + kind + "/" + encodeURIComponent(id),
      mediaType: kind,
      mediaId: id,
    });
  }

  function requestTvBrowserFullscreen() {
    if (getTvApkBridge()) return;
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      var target = document.documentElement;
      if (!target) return;
      var req =
        target.requestFullscreen ||
        target.webkitRequestFullscreen ||
        target.mozRequestFullScreen ||
        target.msRequestFullscreen;
      if (typeof req === "function") {
        var res = req.call(target);
        if (res && typeof res.catch === "function") res.catch(function () {});
      }
    } catch (e) {
      // Ignore fullscreen rejections (unsupported browser or non-gesture)
    }
  }

  function exitTvBrowserFullscreen() {
    if (getTvApkBridge()) return;
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) return;
      var exit =
        document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.mozCancelFullScreen ||
        document.msExitFullscreen;
      if (typeof exit === "function") {
        var res = exit.call(document);
        if (res && typeof res.catch === "function") res.catch(function () {});
      }
    } catch (e) {
      // Ignore
    }
  }

  function openPlayer(kind, id, season, episode) {
    requestTvBrowserFullscreen();
    navigate({
      path: "/tv/play/" + kind + "/" + encodeURIComponent(id),
      mediaType: kind,
      mediaId: String(id),
      season: season || 0,
      episode: episode || 0,
    });
  }

  function getTvAppContext() {
    var search = (window.location && window.location.search) || "";
    var stored = null;
    try {
      stored = window.localStorage.getItem(APP_CONTEXT_KEY);
    } catch (e) {
      stored = null;
    }
    var isStandalone = false;
    try {
      isStandalone = Boolean(
        (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
        (window.navigator && window.navigator.standalone)
      );
    } catch (e) {
      isStandalone = false;
    }
    var ctx = resolveTvAppContext({
      search: search,
      userAgent: (window.navigator && window.navigator.userAgent) || "",
      hasTvAppBridge: Boolean(window.ArvlFlixTvApp),
      hasMobileAppBridge: Boolean(window.ArvlFlixMobileApp),
      isStandalone: isStandalone,
      storedContext: stored,
    });
    try {
      var qFlag = parseAppQueryFlag(search);
      if (qFlag === "browser") {
        window.localStorage.removeItem(APP_CONTEXT_KEY);
      } else if (ctx === "tv-app" || ctx === "phone-app") {
        window.localStorage.setItem(APP_CONTEXT_KEY, ctx);
      }
    } catch (e) {
      // Ignore
    }
    return ctx;
  }

  function exitToFullDesign() {
    if (!shouldShowFullDesignButton(getTvAppContext())) return;
    try {
      window.localStorage.setItem(TV_MODE_KEY, "standard");
      window.localStorage.removeItem(LEGACY_TV_MODE_KEY);
    } catch (e) {
      // Ignore
    }
    window.location.href = "/";
  }

  // ---------- Storage Helpers (My List & Last Watched) ----------

  function readSavedMovies() {
    try {
      var raw = window.localStorage.getItem(MY_LIST_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function isInSavedList(id) {
    var list = readSavedMovies();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) return true;
    }
    return false;
  }

  function toggleSavedItem(item) {
    var list = readSavedMovies();
    var exists = false;
    var next = [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(item.id)) {
        exists = true;
      } else {
        next.push(list[i]);
      }
    }
    if (!exists) {
      next.unshift(item);
    }
    try {
      window.localStorage.setItem(MY_LIST_KEY, JSON.stringify(next));
    } catch (e) {
      // Ignore
    }
    // Keep the navbar Saved-count badge in sync without a page re-render
    var savedTotal = String(readSavedMovies().length);
    var badges = document.querySelectorAll(".tv-nav-saved-count");
    for (var b = 0; b < badges.length; b++) {
      badges[b].textContent = savedTotal;
    }
    return !exists;
  }

  function readLastWatched(kind, id) {
    try {
      var raw = window.localStorage.getItem(LAST_WATCHED_KEY);
      if (!raw) return null;
      var map = JSON.parse(raw);
      return map && map[kind + ":" + id] ? map[kind + ":" + id] : null;
    } catch (e) {
      return null;
    }
  }

  function saveLastWatched(kind, id, season, episode) {
    try {
      var raw = window.localStorage.getItem(LAST_WATCHED_KEY);
      var map = raw ? JSON.parse(raw) : {};
      if (!map || typeof map !== "object") map = {};
      map[kind + ":" + id] = { season: season || 1, episode: episode || 1, updatedAt: Date.now() };
      window.localStorage.setItem(LAST_WATCHED_KEY, JSON.stringify(map));
    } catch (e) {
      // Ignore
    }
  }

  function getContinueWatchingItems() {
    try {
      var raw = window.localStorage.getItem(CONTINUE_WATCHING_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (item) {
        return (
          item &&
          item.key &&
          item.id &&
          (item.kind === "movie" || item.kind === "series" || item.kind === "anime") &&
          item.title &&
          (typeof item.progress !== "number" || item.progress < 95)
        );
      });
    } catch (e) {
      return [];
    }
  }

  function getContinueWatchingEntry(key) {
    var list = getContinueWatchingItems();
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) return list[i];
    }
    return null;
  }

  function removeTvContinueWatching(key) {
    try {
      var current = getContinueWatchingItems();
      var next = current.filter(function (item) { return item.key !== key; });
      if (next.length !== current.length) {
        window.localStorage.setItem(CONTINUE_WATCHING_KEY, JSON.stringify(next));
      }
    } catch (e) {
      // Ignore
    }
  }

  function upsertTvContinueWatching(patch) {
    try {
      var current = getContinueWatchingItems();
      var existing = null;
      for (var i = 0; i < current.length; i++) {
        if (current[i].key === patch.key) {
          existing = current[i];
          break;
        }
      }
      var entry = buildContinueWatchingEntry(existing, patch);
      if (!entry) {
        removeTvContinueWatching(patch.key);
        return;
      }
      var next = [entry].concat(
        current.filter(function (item) { return item.key !== entry.key; })
      ).slice(0, CONTINUE_WATCHING_MAX);
      window.localStorage.setItem(CONTINUE_WATCHING_KEY, JSON.stringify(next));
    } catch (e) {
      // Ignore
    }
  }

  // ---------- Data Fetching (Reusing Existing APIs) ----------

  function fetchJsonWithMeta(url, signal) {
    var opts = signal ? { signal: signal } : undefined;
    return fetch(url, opts).then(function (res) {
      if (!res.ok) {
        var err = new Error("HTTP " + res.status);
        err.status = res.status;
        throw err;
      }
      var totalPages = parseInt(res.headers.get("X-Total-Pages") || "0", 10);
      var hasMore = res.headers.get("X-Has-More") === "true";
      return res.json().then(function (data) {
        return { data: data, totalPages: isNaN(totalPages) ? 0 : totalPages, hasMore: hasMore };
      });
    });
  }

  function fetchHomeMovies() {
    if (cache.homeMovies) return Promise.resolve(cache.homeMovies);
    return fetchJsonWithMeta("/api/movies?category=home").then(function (res) {
      var d = res.data || {};
      var combined = []
        .concat(Array.isArray(d.topTen) ? d.topTen : [])
        .concat(Array.isArray(d.trending) ? d.trending : [])
        .concat(Array.isArray(d.newReleases) ? d.newReleases : []);
      var seen = {};
      var deduped = [];
      for (var i = 0; i < combined.length; i++) {
        var m = combined[i];
        if (!m || seen[m.id]) continue;
        seen[m.id] = true;
        deduped.push(m);
      }
      cache.homeMovies = deduped;
      return deduped;
    });
  }

  function fetchMoviesPage(tvPage, size, genre, sort) {
    var pageSize = size || POSTER_PAGE_SIZE;
    var activeGenre = genre && genre !== "All" ? genre : "";
    var activeSort = sort || "";
    var streamKey = "movies:" + pageSize + ":" + activeGenre + ":" + activeSort;

    return fetchDedupedCatalogPage(
      cache.catalogStreams,
      streamKey,
      tvPage,
      pageSize,
      "movies",
      function (apiPage) {
        var categoryParam = activeSort ? activeSort : "all";
        var url = "/api/movies?category=" + encodeURIComponent(categoryParam) + "&limit=" + pageSize + "&page=" + apiPage;
        if (activeGenre) url += "&genre=" + encodeURIComponent(activeGenre);
        return fetchJsonWithMeta(url);
      },
      !activeGenre && !activeSort ? fetchHomeMovies : null
    );
  }

  function fetchSeriesPage(page, limit, genre, sort) {
    var size = limit || POSTER_PAGE_SIZE;
    var activeGenre = genre && genre !== "All" ? genre : "";
    var activeSort = sort || "";
    var streamKey = "series:" + size + ":" + activeGenre + ":" + activeSort;

    return fetchDedupedCatalogPage(
      cache.catalogStreams,
      streamKey,
      page,
      size,
      "series",
      function (apiPage) {
        var url = "/api/series?limit=" + size + "&page=" + apiPage;
        if (activeGenre) url += "&genre=" + encodeURIComponent(activeGenre);
        if (activeSort) {
          var seriesSort = activeSort === "latest" ? "newest" : activeSort;
          url += "&sort=" + encodeURIComponent(seriesSort);
        }
        return fetchJsonWithMeta(url);
      },
      null
    );
  }

  function fetchAnimePage(page, limit, genre, sort) {
    var size = limit || POSTER_PAGE_SIZE;
    var activeGenre = genre && genre !== "All" ? genre : "";
    var activeSort = sort || "";
    var streamKey = "anime:" + size + ":" + activeGenre + ":" + activeSort;

    return fetchDedupedCatalogPage(
      cache.catalogStreams,
      streamKey,
      page,
      size,
      "anime",
      function (apiPage) {
        var url = "/api/anime?limit=" + size + "&page=" + apiPage;
        if (activeGenre) url += "&genre=" + encodeURIComponent(activeGenre);
        if (activeSort) {
          var animeFilter =
            activeSort === "latest"
              ? "newest"
              : activeSort === "airing"
                ? "airing"
                : activeSort === "top_rated"
                  ? "top_rated"
                  : "bypopularity";
          url += "&filter=" + encodeURIComponent(animeFilter);
        }
        return fetchJsonWithMeta(url);
      },
      null
    );
  }

  function fetchAllSports() {
    if (cache.sportsAll) return Promise.resolve(cache.sportsAll);
    return fetchJsonWithMeta("/api/sports/events").then(function (res) {
      var list = Array.isArray(res.data) ? res.data : [];
      cache.sportsAll = list;
      return list;
    });
  }

  function fetchFixturesSidebar() {
    if (cache.fixturesSidebar) return Promise.resolve(cache.fixturesSidebar);
    return fetch("/api/sports/sportplus/sidebar?lang=en", { headers: { Accept: "application/json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (list) {
        var arr = Array.isArray(list) ? list : [];
        arr.forEach(function (sp) {
          if (sp && typeof sp.id === "number" && sp.name) {
            cache.fixtureSportNames[String(sp.id)] = sp.name;
          }
          if (sp && Array.isArray(sp.tournaments)) {
            sp.tournaments.forEach(function (t) {
              if (t && typeof t.id === "number" && t.name && !cache.fixtureTournamentNames[String(t.id)]) {
                cache.fixtureTournamentNames[String(t.id)] = t.name;
              }
            });
          }
        });
        cache.fixturesSidebar = arr;
        return arr;
      });
  }

  var FIXTURES_CACHE_TTL_MS = 30000;

  function fetchFixturesMatches(sportId, tournamentId) {
    var sKey = sportId ? String(sportId) : "";
    var tKey = tournamentId ? String(tournamentId) : "";
    var key = sKey + ":" + tKey;
    var cachedAt = cache.fixturesMatchesAt[key] || 0;
    if (cache.fixturesMatches[key] && Date.now() - cachedAt < FIXTURES_CACHE_TTL_MS) {
      return Promise.resolve(cache.fixturesMatches[key]);
    }

    var qs = ["lang=en"];
    if (sKey) qs.push("sport_id=" + encodeURIComponent(sKey));
    if (tKey) qs.push("tournament_id=" + encodeURIComponent(tKey));

    return fetch("/api/sports/sportplus/matches?" + qs.join("&"), { headers: { Accept: "application/json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (payload) {
        var items = payload && Array.isArray(payload.items) ? payload.items : [];
        items.forEach(function (m) {
          if (!m) return;
          if (typeof m.sport_id === "number" && m.sport_name) {
            cache.fixtureSportNames[String(m.sport_id)] = m.sport_name;
          }
          if (typeof m.tournament_id === "number" && m.tournament_name) {
            cache.fixtureTournamentNames[String(m.tournament_id)] = m.tournament_name;
          }
        });
        cache.fixturesMatches[key] = items;
        cache.fixturesMatchesAt[key] = Date.now();
        cache.fixturesLastList = items;
        return items;
      });
  }

  function buildInstantFixtureDetail(fixture) {
    if (!fixture || !Array.isArray(fixture.embed_streams) || fixture.embed_streams.length === 0) {
      return null;
    }
    return Object.assign({}, fixture, {
      sport_name: fixture.sport_name || cache.fixtureSportNames[String(fixture.sport_id)] || null,
      tournament_name: fixture.tournament_name || cache.fixtureTournamentNames[String(fixture.tournament_id)] || null,
      main_odds: Array.isArray(fixture.main_odds) ? fixture.main_odds : (fixture.odds && Array.isArray(fixture.odds.e) ? fixture.odds.e : []),
      embed_streams: fixture.embed_streams,
    });
  }

  function fetchDetailPayload(kind, id) {
    var key = kind + ":" + id;
    if (cache.detail[key]) return Promise.resolve(cache.detail[key]);
    if (cache.detailInFlight[key]) return cache.detailInFlight[key];

    if (kind === "fixture") {
      var preview = cache.itemPreview[key] || null;
      var instant = buildInstantFixtureDetail(preview);
      if (instant) {
        cache.detail[key] = instant;
        return Promise.resolve(instant);
      }
      var fQs = ["lang=en"];
      if (preview && preview.sport_id) fQs.push("sport_id=" + encodeURIComponent(String(preview.sport_id)));
      if (preview && preview.tournament_id) fQs.push("tournament_id=" + encodeURIComponent(String(preview.tournament_id)));
      var fReq = fetch("/api/sports/sportplus/matches/" + encodeURIComponent(id) + "?" + fQs.join("&"), {
        headers: { Accept: "application/json" },
      })
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(function (data) {
          cache.detail[key] = data;
          delete cache.detailInFlight[key];
          return data;
        })
        .catch(function (err) {
          delete cache.detailInFlight[key];
          throw err;
        });
      cache.detailInFlight[key] = fReq;
      return fReq;
    }

    var url =
      kind === "movie"
        ? "/api/movies/" + encodeURIComponent(id) + "?lite=1"
        : kind === "series"
          ? "/api/series/" + encodeURIComponent(id)
          : kind === "anime"
            ? "/api/anime/" + encodeURIComponent(id)
            : "/api/sports/events/" + encodeURIComponent(id);

    var req = fetchJsonWithMeta(url)
      .then(function (res) {
        cache.detail[key] = res.data;
        delete cache.detailInFlight[key];
        return res.data;
      })
      .catch(function (err) {
        delete cache.detailInFlight[key];
        throw err;
      });
    cache.detailInFlight[key] = req;
    return req;
  }

  // ---------- Card & Shared Top Nav Builders ----------

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function makePillButton(variant, iconHtml, label) {
    var btn = el("button", "tv-btn tv-btn-" + variant);
    btn.type = "button";
    btn.innerHTML = (iconHtml || "") + "<span>" + escapeHtml(label) + "</span>";
    return btn;
  }

  // Icon-only pill: no visible text. The label stays available to screen
  // readers (aria-label) and in the focus info bar (title/subtitle).
  function makeIconButton(variant, iconHtml, label) {
    var btn = el("button", "tv-btn tv-btn-" + variant + " tv-btn-icon-only");
    btn.type = "button";
    btn.innerHTML = iconHtml || "";
    btn.setAttribute("aria-label", label);
    btn.title = label;
    return btn;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stripHtml(str) {
    return String(str || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }

  function formatRating(rating) {
    var n = Number(rating);
    return n > 0 ? n.toFixed(1) + "/10" : "";
  }

  function formatSportsTime(ev) {
    if (ev.status === "in") return uiText("liveBadge");
    if (ev.status === "post") {
      return ev.home_score && ev.away_score
        ? uiText("finalBadge") + " " + ev.home_score + "-" + ev.away_score
        : uiText("finalBadge");
    }
    if (!ev.starts_at) return uiText("upcomingBadge");
    try {
      var d = new Date(ev.starts_at);
      var datePart = d
        .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
        .toUpperCase();
      var timePart = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toUpperCase();
      return datePart + " · " + timePart;
    } catch (e) {
      return uiText("upcomingBadge");
    }
  }

  function getSportsBackdropLogo(text) {
    var s = String(text || "").toLowerCase();
    if (/\bnba\b/.test(s)) return { src: "/tv/nba-bg.png", theme: "nba" };
    if (/\bnhl\b/.test(s)) return { src: "/tv/nhl-bg.png", theme: "nhl" };
    if (/\bnfl\b/.test(s)) return { src: "/tv/nfl-bg.png", theme: "nfl" };
    if (/\bmlb\b/.test(s)) return { src: "/tv/mlb-bg.png", theme: "mlb" };
    if (/\bufc\b|\bmma\b/.test(s)) return { src: "/tv/ufc-bg.png", theme: "ufc" };
    if (/\bboxing\b/.test(s)) return { src: "/tv/boxing-bg.svg", theme: "boxing" };
    return null;
  }

  var sessionBrokenServers = {};

  function markSessionServerBroken(kind, idx) {
    if (!kind || typeof idx !== "number" || idx < 0) return;
    if (!sessionBrokenServers[kind]) sessionBrokenServers[kind] = {};
    sessionBrokenServers[kind][idx] = true;
  }

  function getSessionBrokenMap(kind, totalServers) {
    var map = sessionBrokenServers[kind];
    if (!map) return {};
    var count = 0;
    for (var k in map) {
      if (Object.prototype.hasOwnProperty.call(map, k) && map[k]) count += 1;
    }
    // Reset if every server has been marked broken so the user is never locked out.
    if (typeof totalServers === "number" && totalServers > 0 && count >= totalServers) {
      sessionBrokenServers[kind] = {};
      return {};
    }
    return map;
  }

  function getSportsSdFirstPref() {
    try {
      var raw = window.localStorage.getItem(SPORTS_QUALITY_PREF_KEY);
      if (raw === "sd" || raw === "hd") return raw;
      return "auto";
    } catch (e) {
      return "auto";
    }
  }

  function saveSportsSdFirstPref(pref) {
    var val = pref === "sd" || pref === "hd" ? pref : "auto";
    try {
      window.localStorage.setItem(SPORTS_QUALITY_PREF_KEY, val);
    } catch (e) {
      // Ignore storage errors
    }
  }

  function shouldPreferSdSports() {
    var pref = getSportsSdFirstPref();
    if (pref === "sd") return true;
    if (pref === "hd") return false;
    var conn =
      typeof navigator !== "undefined" &&
      (navigator.connection || navigator.mozConnection || navigator.webkitConnection);
    return getLowEndMode() || isSlowNetworkConnection(conn);
  }

  function getLowEndMode() {
    try {
      return parseLowEndModeValue(window.localStorage.getItem(LOW_END_MODE_STORAGE_KEY));
    } catch (e) {
      return false;
    }
  }

  function applyLowEndModeAttr(enabled) {
    if (typeof document === "undefined" || !document.documentElement) return;
    if (enabled) {
      document.documentElement.dataset.lowEndMode = "true";
    } else {
      delete document.documentElement.dataset.lowEndMode;
    }
  }

  function syncLowEndButtons(enabled) {
    if (typeof document === "undefined") return;
    var btns = document.querySelectorAll("[data-tv-low-end-toggle]");
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      var stateLabel = enabled ? uiText("lowEndOn") : uiText("lowEndOff");
      var fullLabel = uiText("lowEndDevices") + ": " + stateLabel;
      btn.setAttribute("aria-pressed", enabled ? "true" : "false");
      btn.setAttribute("aria-label", fullLabel);
      btn.title = fullLabel;
      btn.classList.toggle("tv-btn-low-end-active", enabled);
      if (btn._tvCoords && btn._tvCoords.meta) {
        btn._tvCoords.meta.title = fullLabel;
        btn._tvCoords.meta.subtitle = enabled ? uiText("lowEndOnSub") : uiText("lowEndOffSub");
      }
    }
  }

  function saveLowEndMode(next) {
    var enabled = Boolean(next);
    try {
      window.localStorage.setItem(LOW_END_MODE_STORAGE_KEY, enabled ? "true" : "false");
    } catch (e) {
      // Ignore storage errors
    }
    applyLowEndModeAttr(enabled);
    syncLowEndButtons(enabled);
    var active = getFocusedItem();
    if (active && active.el && active.el.hasAttribute("data-tv-low-end-toggle")) {
      if (infoTitleEl) infoTitleEl.textContent = active.title || "ArvlFlix";
      if (infoSubEl) infoSubEl.textContent = active.subtitle || "";
    }
  }

  function makeLowEndToggleButton() {
    var enabled = getLowEndMode();
    var stateLabel = enabled ? uiText("lowEndOn") : uiText("lowEndOff");
    var fullLabel = uiText("lowEndDevices") + ": " + stateLabel;
    var btn = el(
      "button",
      "tv-btn tv-btn-dark tv-btn-low-end" + (enabled ? " tv-btn-low-end-active" : "")
    );
    btn.type = "button";
    btn.setAttribute("data-tv-low-end-toggle", "true");
    btn.setAttribute("aria-pressed", enabled ? "true" : "false");
    btn.setAttribute("aria-label", fullLabel);
    btn.title = fullLabel;
    btn.innerHTML =
      '<svg class="tv-boost-bolt" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>' +
      '<span class="tv-boost-label">Boost</span>';
    return btn;
  }

  function makeLowEndFocusItem(btn) {
    var enabled = getLowEndMode();
    return {
      el: btn,
      title: uiText("lowEndDevices") + ": " + (enabled ? uiText("lowEndOn") : uiText("lowEndOff")),
      subtitle: enabled ? uiText("lowEndOnSub") : uiText("lowEndOffSub"),
      onActivate: function () {
        saveLowEndMode(!getLowEndMode());
      },
    };
  }

  var TV_LAST_SEEN_VERSION_KEY = "arvlflix_tv_last_seen_version_v1";
  var TV_PENDING_WHATS_NEW_KEY = "arvlflix_tv_pending_whats_new_v1";
  var activeUpdateModal = null;
  var tvUpdateRemote = null;
  var tvUpdateDismissedVersion = 0;
  var tvUpdateState = { state: "idle", progress: 0, message: "" };
  var tvModalSavedScrollY = 0;

  function setTvModalScrollLock(locked) {
    if (typeof document === "undefined") return;
    var html = document.documentElement;
    var body = document.body;
    if (!html || !body) return;
    if (locked) {
      if (!body.classList.contains("tv-modal-open")) {
        tvModalSavedScrollY = window.scrollY || window.pageYOffset || 0;
        html.classList.add("tv-modal-open");
        body.classList.add("tv-modal-open");
        body.style.top = "-" + tvModalSavedScrollY + "px";
      }
    } else if (body.classList.contains("tv-modal-open")) {
      html.classList.remove("tv-modal-open");
      body.classList.remove("tv-modal-open");
      body.style.top = "";
      window.scrollTo(0, tvModalSavedScrollY);
    }
  }

  function readTvStoredNum(key) {
    try {
      return Number(window.localStorage.getItem(key) || "0") || 0;
    } catch (e) {
      return 0;
    }
  }

  function writeTvStoredNum(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (e) {
      // Ignore storage errors
    }
  }

  function shouldShowTvWhatsNew() {
    var currentCode = getTvInstalledVersionCode();
    if (currentCode <= 0) return false;
    var bridge = getTvApkBridge();
    try {
      if (bridge && typeof bridge.wasJustUpdated === "function" && bridge.wasJustUpdated()) {
        return true;
      }
    } catch (e) {
      // Ignore bridge errors
    }
    var lastSeen = readTvStoredNum(TV_LAST_SEEN_VERSION_KEY);
    var pendingTarget = readTvStoredNum(TV_PENDING_WHATS_NEW_KEY);
    if (pendingTarget > 0 && currentCode >= pendingTarget) return true;
    if (lastSeen > 0 && currentCode > lastSeen) return true;
    if (lastSeen === 0) writeTvStoredNum(TV_LAST_SEEN_VERSION_KEY, currentCode);
    return false;
  }

  function markTvWhatsNewSeen() {
    var bridge = getTvApkBridge();
    try {
      if (bridge && typeof bridge.clearJustUpdated === "function") {
        bridge.clearJustUpdated();
      }
    } catch (e) {
      // Ignore bridge errors
    }
    var currentCode = getTvInstalledVersionCode();
    if (currentCode > 0) writeTvStoredNum(TV_LAST_SEEN_VERSION_KEY, currentCode);
    try {
      window.localStorage.removeItem(TV_PENDING_WHATS_NEW_KEY);
    } catch (e) {
      // Ignore storage errors
    }
  }

  function buildTvChangesCard(changes, notes) {
    var items =
      Array.isArray(changes) && changes.length > 0
        ? changes
        : notes
          ? [notes]
          : [];
    if (!items.length) return null;
    var card = el("div", "tv-update-changes");
    card.appendChild(el("div", "tv-update-changes-title", uiText("whatsNew")));
    var ul = el("ul", "tv-update-changes-list");
    items.forEach(function (line) {
      var li = el("li", "tv-update-changes-item");
      var bullet = el("span", "tv-update-changes-check");
      bullet.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
      li.appendChild(bullet);
      li.appendChild(el("span", "", String(line)));
      ul.appendChild(li);
    });
    card.appendChild(ul);
    return card;
  }

  function getTvApkBridge() {
    try {
      var bridge = typeof window !== "undefined" ? window.ArvlFlixTvApp : null;
      if (bridge && typeof bridge.isTvApk === "function" && bridge.isTvApk()) {
        return bridge;
      }
    } catch (e) {
      // Ignore bridge access errors
    }
    return null;
  }

  function getTvInstalledVersionCode() {
    var bridge = getTvApkBridge();
    if (!bridge || typeof bridge.getVersionCode !== "function") return 0;
    try {
      return Number(bridge.getVersionCode()) || 0;
    } catch (e) {
      return 0;
    }
  }

  function getTvInstalledVersionName() {
    var bridge = getTvApkBridge();
    if (!bridge || typeof bridge.getVersionName !== "function") return "";
    try {
      return String(bridge.getVersionName() || "");
    } catch (e) {
      return "";
    }
  }

  function hasTvAppUpdate() {
    return Boolean(
      getTvApkBridge() &&
        tvUpdateRemote &&
        typeof tvUpdateRemote.versionCode === "number" &&
        tvUpdateRemote.versionCode > getTvInstalledVersionCode()
    );
  }

  function syncTvUpdateButtons() {
    if (typeof document === "undefined") return;
    var ready = hasTvAppUpdate();
    var btns = document.querySelectorAll("[data-tv-update-btn]");
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      btn.classList.toggle("tv-btn-update-ready", ready);
      var sub =
        ready && tvUpdateRemote
          ? uiText("updateAvailableSub", { version: tvUpdateRemote.versionName || "" })
          : uiText("checkUpdateSub");
      btn.setAttribute("aria-label", ready ? uiText("updateAvailable") : uiText("update"));
      btn.title = sub;
      if (btn._tvCoords && btn._tvCoords.meta) {
        btn._tvCoords.meta.title = ready ? uiText("updateAvailable") : uiText("update");
        btn._tvCoords.meta.subtitle = sub;
      }
    }
  }

  function makeTvUpdateButton() {
    var ready = hasTvAppUpdate();
    var btn = makePillButton("dark", ICONS.download, uiText("update"));
    btn.classList.add("tv-btn-update");
    if (ready) btn.classList.add("tv-btn-update-ready");
    btn.setAttribute("data-tv-update-btn", "true");
    btn.insertAdjacentHTML("beforeend", '<span class="tv-update-dot" aria-hidden="true"></span>');
    return btn;
  }

  function startTvApkUpdate() {
    if (!tvUpdateRemote || !tvUpdateRemote.apkUrl) return;
    writeTvStoredNum(TV_PENDING_WHATS_NEW_KEY, tvUpdateRemote.versionCode);
    var bridge = getTvApkBridge();
    var sep = tvUpdateRemote.apkUrl.indexOf("?") >= 0 ? "&" : "?";
    var versionedUrl =
      tvUpdateRemote.apkUrl +
      sep +
      "v=" +
      encodeURIComponent(tvUpdateRemote.versionName || String(tvUpdateRemote.versionCode));

    if (bridge && typeof bridge.downloadAndInstallUpdate === "function") {
      tvUpdateState = { state: "downloading", progress: 0, message: "" };
      refreshActiveUpdateModal();
      bridge.downloadAndInstallUpdate(versionedUrl);
    } else {
      tvUpdateState = { state: "fallback", progress: 0, message: "" };
      refreshActiveUpdateModal();
      var a = document.createElement("a");
      a.href = versionedUrl;
      var versionLabel = tvUpdateRemote.versionName || String(tvUpdateRemote.versionCode || "");
      a.download = versionLabel ? "ArvlFlix-TV-v" + versionLabel + ".apk" : "ArvlFlix-TV.apk";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  }

  function closeUpdateModal() {
    if (!activeUpdateModal) return false;
    // Mandatory update cannot be dismissed — consume Back without closing.
    if (activeUpdateModal.mandatory) {
      return true;
    }
    var state = activeUpdateModal;
    activeUpdateModal = null;
    setTvModalScrollLock(false);
    try {
      var bridge = getTvApkBridge();
      if (bridge && typeof bridge.setMandatoryUpdateOpen === "function") {
        bridge.setMandatoryUpdateOpen(false);
      }
    } catch (e) {
      // Ignore bridge errors
    }
    if (typeof state.onCloseExtra === "function") {
      state.onCloseExtra();
    }
    if (state.el && state.el.parentNode) {
      state.el.parentNode.removeChild(state.el);
    }
    if (state.prevRows && state.prevRows.length > 0) {
      registerRows(state.prevRows, state.prevRow, state.prevCol);
    }
    return true;
  }

  function refreshActiveUpdateModal() {
    if (!activeUpdateModal) return;
    var st = tvUpdateState.state;
    var busy = st === "downloading" || st === "installing";

    if (activeUpdateModal.statusEl) {
      var msg = "";
      var cls = "tv-update-status";
      if (st === "permission") {
        msg = tvUpdateState.message || uiText("updateInstallHint");
        cls += " tv-update-status-warn";
      } else if (st === "fallback") {
        msg = uiText("updateFallbackHint");
        cls += " tv-update-status-info";
      } else if (st === "error" && tvUpdateState.message) {
        msg = tvUpdateState.message;
        cls += " tv-update-status-error";
      }
      activeUpdateModal.statusEl.className = cls;
      activeUpdateModal.statusEl.style.display = msg ? "block" : "none";
      activeUpdateModal.statusEl.textContent = msg;
    }

    if (activeUpdateModal.btnPrimary) {
      activeUpdateModal.btnPrimary.disabled = busy;
      activeUpdateModal.btnPrimary.classList.toggle("tv-btn-busy", busy);
      var labelSpan = activeUpdateModal.btnPrimary.querySelector(".tv-btn-label");
      if (labelSpan) {
        if (st === "downloading") {
          labelSpan.textContent =
            uiText("downloadingUpdate") +
            (tvUpdateState.progress > 0 ? " " + tvUpdateState.progress + "%" : "");
        } else if (st === "installing") {
          labelSpan.textContent = uiText("installingUpdate");
        } else if (st === "error" || st === "permission") {
          labelSpan.textContent = uiText("tryAgain");
        } else {
          labelSpan.textContent = uiText("updateNow");
        }
      }
    }
  }

  function openTvWhatsNewModal() {
    if (!getTvApkBridge() || !tvUpdateRemote || activeUpdateModal) return;
    var prevRows = focusRows.slice();
    var prevRow = focusRow;
    var prevCol = focusCol;
    var installedName = getTvInstalledVersionName() || tvUpdateRemote.versionName || "";

    var overlay = el("div", "tv-help-modal tv-update-modal");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute(
      "aria-label",
      uiText("updatedToVersion", { version: installedName })
    );

    var panel = el("div", "tv-help-panel tv-update-panel tv-whats-new-panel");
    var logoBox = el("div", "tv-update-logo-box tv-whats-new-logo-box");
    var logoImg = document.createElement("img");
    logoImg.src = "/icons/logo-mark.png";
    logoImg.alt = "";
    logoImg.className = "tv-update-logo";
    logoBox.appendChild(logoImg);
    var checkBadge = el("span", "tv-whats-new-check");
    checkBadge.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    logoBox.appendChild(checkBadge);
    panel.appendChild(logoBox);

    panel.appendChild(
      el(
        "h2",
        "tv-help-title tv-update-title",
        uiText("updatedToVersion", { version: installedName })
      )
    );

    var changesCard = buildTvChangesCard(tvUpdateRemote.changes, tvUpdateRemote.notes);
    if (changesCard) panel.appendChild(changesCard);

    var btnRow = el("div", "tv-update-actions");
    var btnOk = makePillButton("primary", "", uiText("ok"));
    btnRow.appendChild(btnOk);
    panel.appendChild(btnRow);

    function closeWhatsNew() {
      markTvWhatsNewSeen();
      closeUpdateModal();
    }

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    setTvModalScrollLock(true);

    activeUpdateModal = {
      el: overlay,
      mandatory: false,
      prevRows: prevRows,
      prevRow: prevRow,
      prevCol: prevCol,
      onCloseExtra: markTvWhatsNewSeen,
    };

    registerRows(
      [
        [
          {
            el: btnOk,
            title: uiText("ok"),
            subtitle: uiText("whatsNew"),
            onActivate: closeWhatsNew,
          },
        ],
      ],
      0,
      0
    );
  }

  function openUpdateModal() {
    if (!getTvApkBridge()) return;
    if (activeUpdateModal) return;

    var prevRows = focusRows.slice();
    var prevRow = focusRow;
    var prevCol = focusCol;
    var ready = hasTvAppUpdate();
    var installedName = getTvInstalledVersionName();

    var overlay = el("div", "tv-help-modal tv-update-modal");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute(
      "aria-label",
      ready ? uiText("updateAvailable") : uiText("upToDate")
    );

    var panel = el("div", "tv-help-panel tv-update-panel");

    var logoBox = el("div", "tv-update-logo-box");
    var logoImg = document.createElement("img");
    logoImg.src = "/icons/logo-mark.png";
    logoImg.alt = "";
    logoImg.className = "tv-update-logo";
    logoBox.appendChild(logoImg);
    panel.appendChild(logoBox);

    panel.appendChild(
      el(
        "h2",
        "tv-help-title tv-update-title",
        ready ? uiText("updateAvailable") : uiText("upToDate")
      )
    );

    var badgeText = ready && tvUpdateRemote
      ? installedName
        ? "v" + installedName + " → v" + tvUpdateRemote.versionName
        : "v" + tvUpdateRemote.versionName
      : installedName
        ? "v" + installedName
        : "";
    if (badgeText) {
      panel.appendChild(el("div", "tv-update-badge", badgeText));
    }

    if (ready && tvUpdateRemote) {
      panel.appendChild(el("p", "tv-update-notes", uiText("updateRequiredDesc")));
      var changesCard = buildTvChangesCard(tvUpdateRemote.changes, tvUpdateRemote.notes);
      if (changesCard) panel.appendChild(changesCard);
    } else {
      panel.appendChild(
        el(
          "p",
          "tv-update-notes",
          uiText("upToDateSub", { version: installedName || "latest" })
        )
      );
      if (tvUpdateRemote) {
        var latestChanges = buildTvChangesCard(tvUpdateRemote.changes, tvUpdateRemote.notes);
        if (latestChanges) panel.appendChild(latestChanges);
      }
    }

    var statusEl = el("p", "tv-update-status", "");
    statusEl.style.display = "none";
    panel.appendChild(statusEl);

    var btnRow = el("div", "tv-update-actions");
    var focusItems = [];
    var btnPrimary = null;

    function dismissTvUpdate() {
      if (tvUpdateRemote && tvUpdateRemote.versionCode) {
        tvUpdateDismissedVersion = tvUpdateRemote.versionCode;
      }
      closeUpdateModal();
    }

    if (ready) {
      btnPrimary = makePillButton("primary", ICONS.download, uiText("updateNow"));
      btnRow.appendChild(btnPrimary);
      focusItems.push({
        el: btnPrimary,
        title: uiText("updateNow"),
        subtitle:
          tvUpdateRemote && tvUpdateRemote.versionName
            ? uiText("updateAvailableSub", { version: tvUpdateRemote.versionName })
            : uiText("updateAvailable"),
        onActivate: startTvApkUpdate,
      });

      var btnLater = makePillButton("dark", "", uiText("notNow"));
      btnRow.appendChild(btnLater);
      focusItems.push({
        el: btnLater,
        title: uiText("notNow"),
        subtitle: uiText("close"),
        onActivate: dismissTvUpdate,
      });
    } else {
      var btnClose = makePillButton("primary", "", uiText("ok"));
      btnRow.appendChild(btnClose);
      focusItems.push({
        el: btnClose,
        title: uiText("ok"),
        subtitle: uiText("upToDate"),
        onActivate: function () {
          closeUpdateModal();
        },
      });
    }

    panel.appendChild(btnRow);
    panel.appendChild(
      el(
        "p",
        "tv-help-remote-hint tv-update-hint",
        uiText("helpRemoteHint")
      )
    );

    overlay.appendChild(panel);
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) {
        if (ready) {
          dismissTvUpdate();
        } else {
          closeUpdateModal();
        }
      }
    });
    document.body.appendChild(overlay);
    setTvModalScrollLock(true);

    try {
      var bridge = getTvApkBridge();
      if (bridge && typeof bridge.setMandatoryUpdateOpen === "function") {
        bridge.setMandatoryUpdateOpen(false);
      }
    } catch (e) {
      // Ignore bridge errors
    }

    activeUpdateModal = {
      el: overlay,
      mandatory: false,
      prevRows: prevRows,
      prevRow: prevRow,
      prevCol: prevCol,
      statusEl: statusEl,
      btnPrimary: btnPrimary,
      onCloseExtra: ready
        ? function () {
            if (tvUpdateRemote && tvUpdateRemote.versionCode) {
              tvUpdateDismissedVersion = tvUpdateRemote.versionCode;
            }
          }
        : null,
    };

    refreshActiveUpdateModal();
    registerRows([focusItems], 0, 0);
  }

  function fetchTvAppUpdateManifest(autoPrompt) {
    if (!getTvApkBridge()) return Promise.resolve(null);
    return fetch("/downloads/tv-app-version.json?t=" + Date.now(), {
      cache: "no-store",
    })
      .then(function (res) {
        return res && res.ok ? res.json() : null;
      })
      .then(function (data) {
        if (data && typeof data.versionCode === "number" && data.apkUrl) {
          tvUpdateRemote = data;
          syncTvUpdateButtons();
          if (autoPrompt) {
            if (hasTvAppUpdate()) {
              if (tvUpdateRemote.versionCode !== tvUpdateDismissedVersion) {
                if (activeHelpModal) closeHelpModal();
                if (activeSettingsModal) closeSettingsModal();
                if (!activeUpdateModal) {
                  openUpdateModal();
                }
              }
            } else if (shouldShowTvWhatsNew()) {
              var inPlayer = Boolean(
                document.body && document.body.classList.contains("tv-player-mode")
              );
              if (!inPlayer && !activeHelpModal && !activeSettingsModal && !activeUpdateModal && !activeSeasonModal) {
                openTvWhatsNewModal();
              }
            }
          }
        }
        return tvUpdateRemote;
      })
      .catch(function () {
        return null;
      });
  }

  var activeHelpModal = null;
  var activeSettingsModal = null;
  var activeSeasonModal = null;

  function closeSeasonModal(skipRestore) {
    if (!activeSeasonModal) return false;
    var state = activeSeasonModal;
    activeSeasonModal = null;
    if (state.el && state.el.parentNode) {
      state.el.parentNode.removeChild(state.el);
    }
    if (!skipRestore && state.prevRows && state.prevRows.length > 0) {
      registerRows(state.prevRows, state.prevRow, state.prevCol);
    }
    return true;
  }

  function openSeasonModal(opts) {
    if (!opts || !Array.isArray(opts.items) || opts.items.length === 0) return;
    if (activeSeasonModal) {
      closeSeasonModal();
      return;
    }

    var prevRows = focusRows.slice();
    var prevRow = focusRow;
    var prevCol = focusCol;

    var overlay = el("div", "tv-season-modal");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", uiText("selectSeasonTitle"));

    var panel = el("div", "tv-season-modal-panel");

    var head = el("div", "tv-season-modal-head");
    head.appendChild(el("h2", "tv-season-modal-title", uiText("selectSeasonTitle")));
    head.appendChild(
      el(
        "span",
        "tv-ep-pill",
        uiText(opts.items.length === 1 ? "seasonCountOne" : "seasonCountMany", {
          count: opts.items.length,
        })
      )
    );
    panel.appendChild(head);

    var listEl = el("div", "tv-season-modal-list");
    var modalRows = [];
    var activeIdx = 0;
    var checkSvg =
      '<svg class="tv-season-option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

    opts.items.forEach(function (entry, idx) {
      if (entry.active) activeIdx = idx;
      var optBtn = el(
        "button",
        "tv-season-option" + (entry.active ? " tv-season-option-active" : "")
      );
      optBtn.type = "button";
      optBtn.setAttribute("role", "option");
      optBtn.setAttribute("aria-selected", entry.active ? "true" : "false");

      var textCol = el("div", "tv-season-option-text");
      textCol.appendChild(el("span", "tv-season-option-label", entry.label));
      if (entry.subtitle) {
        textCol.appendChild(el("span", "tv-season-option-sub", entry.subtitle));
      }
      optBtn.appendChild(textCol);

      if (entry.active) {
        var checkWrap = el("span", "tv-season-option-check-wrap");
        checkWrap.innerHTML = checkSvg;
        optBtn.appendChild(checkWrap);
      }

      listEl.appendChild(optBtn);
      modalRows.push([
        {
          el: optBtn,
          title: entry.label,
          subtitle: entry.subtitle || "",
          onActivate: function () {
            if (entry.active) {
              closeSeasonModal();
              return;
            }
            closeSeasonModal(true);
            if (entry.onSelect) entry.onSelect();
          },
        },
      ]);
    });

    panel.appendChild(listEl);
    panel.appendChild(el("div", "tv-season-modal-hint", uiText("seasonPickerHint")));

    overlay.appendChild(panel);
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) closeSeasonModal();
    });
    document.body.appendChild(overlay);

    activeSeasonModal = {
      el: overlay,
      prevRows: prevRows,
      prevRow: prevRow,
      prevCol: prevCol,
    };

    registerRows(modalRows, activeIdx, 0);
  }

  function closeSettingsModal() {
    if (!activeSettingsModal) return false;
    var state = activeSettingsModal;
    activeSettingsModal = null;
    if (state.el && state.el.parentNode) {
      state.el.parentNode.removeChild(state.el);
    }
    if (state.prevRows && state.prevRows.length > 0) {
      registerRows(state.prevRows, state.prevRow, state.prevCol);
    }
    return true;
  }

  function openSettingsModal(initialRow, savedPrev) {
    if (activeSettingsModal) {
      closeSettingsModal();
      return;
    }

    var prevRows = savedPrev && savedPrev.prevRows ? savedPrev.prevRows : focusRows.slice();
    var prevRow = savedPrev && typeof savedPrev.prevRow === "number" ? savedPrev.prevRow : focusRow;
    var prevCol = savedPrev && typeof savedPrev.prevCol === "number" ? savedPrev.prevCol : focusCol;

    var overlay = el("div", "tv-help-modal tv-settings-modal");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", uiText("settingsModalTitle"));

    var panel = el("div", "tv-help-panel tv-settings-panel");
    var head = el("div", "tv-settings-head");
    head.appendChild(el("h2", "tv-settings-title", uiText("settingsModalTitle")));
    head.appendChild(el("p", "tv-settings-subtitle", uiText("settingsModalSubtitle")));
    panel.appendChild(head);

    var listEl = el("div", "tv-settings-list");
    var modalRows = [];
    var chevronSvg =
      '<svg class="tv-settings-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

    function makeSettingsRow(opts) {
      var rowBtn = el("button", "tv-settings-item");
      rowBtn.type = "button";
      var iconBox = el("span", "tv-settings-icon" + (opts.iconActive ? " tv-settings-icon-active" : ""));
      iconBox.innerHTML = opts.icon;
      var textWrap = el("span", "tv-settings-text");
      textWrap.appendChild(el("span", "tv-settings-row-title", opts.title));
      textWrap.appendChild(el("span", "tv-settings-row-desc", opts.desc));
      rowBtn.appendChild(iconBox);
      rowBtn.appendChild(textWrap);
      var rightWrap = el("span", "tv-settings-right");
      if (opts.rightEl) {
        rightWrap.appendChild(opts.rightEl);
      } else if (opts.chevron) {
        rightWrap.innerHTML = chevronSvg;
      }
      rowBtn.appendChild(rightWrap);
      listEl.appendChild(rowBtn);
      return {
        btn: rowBtn,
        iconBox: iconBox,
        rightWrap: rightWrap,
      };
    }

    // 1. Low-end device mode (with On/Off toggle switch)
    var lowEndOn = getLowEndMode();
    var toggleWrap = el("span", "tv-settings-toggle-wrap");
    var toggleLabel = el("span", "tv-settings-toggle-label", lowEndOn ? uiText("lowEndOnLabel") : uiText("lowEndOffLabel"));
    var toggleTrack = el("span", "tv-toggle-switch" + (lowEndOn ? " tv-toggle-switch-on" : ""));
    toggleTrack.appendChild(el("span", "tv-toggle-knob"));
    toggleWrap.appendChild(toggleLabel);
    toggleWrap.appendChild(toggleTrack);

    var lowEndRow = makeSettingsRow({
      icon: ICONS.bolt,
      iconActive: lowEndOn,
      title: uiText("settingsLowEndTitle"),
      desc: uiText("settingsLowEndDesc"),
      rightEl: toggleWrap,
    });
    var lowEndFocusItem = {
      el: lowEndRow.btn,
      title: uiText("settingsLowEndTitle") + ": " + (lowEndOn ? uiText("lowEndOn") : uiText("lowEndOff")),
      subtitle: lowEndOn ? uiText("lowEndOnSub") : uiText("lowEndOffSub"),
      onActivate: function () {
        var next = !getLowEndMode();
        saveLowEndMode(next);
        lowEndRow.iconBox.classList.toggle("tv-settings-icon-active", next);
        toggleLabel.textContent = next ? uiText("lowEndOnLabel") : uiText("lowEndOffLabel");
        toggleTrack.classList.toggle("tv-toggle-switch-on", next);
        lowEndFocusItem.title =
          uiText("settingsLowEndTitle") + ": " + (next ? uiText("lowEndOn") : uiText("lowEndOff"));
        lowEndFocusItem.subtitle = next ? uiText("lowEndOnSub") : uiText("lowEndOffSub");
        if (infoTitleEl) infoTitleEl.textContent = lowEndFocusItem.title;
        if (infoSubEl) infoSubEl.textContent = lowEndFocusItem.subtitle;
      },
    };
    modalRows.push([lowEndFocusItem]);

    // 2. Language (English / Tagalog segmented pill)
    var langSeg = el("span", "tv-lang-segment");
    langSeg.appendChild(
      el("span", "tv-lang-opt" + (currentUiLang !== "tl" ? " tv-lang-opt-active" : ""), "English")
    );
    langSeg.appendChild(
      el("span", "tv-lang-opt" + (currentUiLang === "tl" ? " tv-lang-opt-active" : ""), "Tagalog")
    );
    var langRow = makeSettingsRow({
      icon: ICONS.language,
      iconActive: false,
      title: uiText("settingsLangTitle"),
      desc: uiText("settingsLangDesc"),
      rightEl: langSeg,
    });
    modalRows.push([
      {
        el: langRow.btn,
        title: uiText("settingsLangTitle"),
        subtitle: uiText("languageSwitchSub"),
        onActivate: function () {
          var restoreState = activeSettingsModal
            ? {
                prevRows: activeSettingsModal.prevRows,
                prevRow: activeSettingsModal.prevRow,
                prevCol: activeSettingsModal.prevCol,
              }
            : null;
          if (activeSettingsModal && activeSettingsModal.el && activeSettingsModal.el.parentNode) {
            activeSettingsModal.el.parentNode.removeChild(activeSettingsModal.el);
          }
          activeSettingsModal = null;
          setTvUiLang(currentUiLang === "tl" ? "en" : "tl");
          if (currentRoute && typeof currentRoute._applyUiLanguage === "function") {
            currentRoute._applyUiLanguage();
          } else {
            renderCurrentRoute(
              restoreState ? restoreState.prevRow : 0,
              restoreState ? restoreState.prevCol : 0,
              null
            );
          }
          openSettingsModal(1, {
            prevRows: focusRows.slice(),
            prevRow: restoreState ? restoreState.prevRow : 0,
            prevCol: restoreState ? restoreState.prevCol : 0,
          });
        },
      },
    ]);

    // 3. Help
    var helpRow = makeSettingsRow({
      icon: ICONS.help,
      iconActive: false,
      title: uiText("help"),
      desc: uiText("settingsHelpDesc"),
      chevron: true,
    });
    modalRows.push([
      {
        el: helpRow.btn,
        title: uiText("help"),
        subtitle: uiText("settingsHelpDesc"),
        onActivate: function () {
          var restoreState = activeSettingsModal
            ? {
                prevRows: activeSettingsModal.prevRows,
                prevRow: activeSettingsModal.prevRow,
                prevCol: activeSettingsModal.prevCol,
              }
            : null;
          if (activeSettingsModal && activeSettingsModal.el && activeSettingsModal.el.parentNode) {
            activeSettingsModal.el.parentNode.removeChild(activeSettingsModal.el);
          }
          activeSettingsModal = null;
          openHelpModal(function () {
            openSettingsModal(2, restoreState);
          });
        },
      },
    ]);

    // 4. Exit TV Mode (if available)
    if (shouldShowFullDesignButton(getTvAppContext())) {
      var fullRow = makeSettingsRow({
        icon: ICONS.monitor,
        iconActive: false,
        title: uiText("settingsExitTitle"),
        desc: uiText("settingsExitDesc"),
        chevron: true,
      });
      modalRows.push([
        {
          el: fullRow.btn,
          title: uiText("settingsExitTitle"),
          subtitle: uiText("settingsExitDesc"),
          onActivate: function () {
            closeSettingsModal();
            exitToFullDesign();
          },
        },
      ]);
    }

    panel.appendChild(listEl);

    var footer = el("div", "tv-settings-footer");
    var hints = el("div", "tv-settings-hints");
    hints.innerHTML =
      '<span class="tv-settings-hint-group"><kbd class="tv-settings-kbd tv-settings-kbd-arrows" aria-hidden="true">' +
        '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 2.5 12 7H4l4-4.5Zm0 11L4 9h8l-4 4.5Z"/></svg>' +
      '</kbd><span>' + uiText("hintMove") + '</span></span>' +
      '<span class="tv-settings-hint-group"><kbd class="tv-settings-kbd">OK</kbd><span>' + uiText("hintSelect") + '</span></span>' +
      '<span class="tv-settings-hint-group"><kbd class="tv-settings-kbd">Back</kbd><span>' + uiText("close") + '</span></span>';
    footer.appendChild(hints);

    var btnClose = el("button", "tv-settings-close", uiText("close"));
    btnClose.type = "button";
    footer.appendChild(btnClose);
    panel.appendChild(footer);
    modalRows.push([
      {
        el: btnClose,
        title: uiText("close"),
        subtitle: uiText("settingsModalTitle"),
        onActivate: closeSettingsModal,
      },
    ]);

    overlay.appendChild(panel);
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) closeSettingsModal();
    });
    document.body.appendChild(overlay);

    activeSettingsModal = {
      el: overlay,
      prevRows: prevRows,
      prevRow: prevRow,
      prevCol: prevCol,
    };

    var startRow =
      typeof initialRow === "number" && initialRow >= 0 && initialRow < modalRows.length
        ? initialRow
        : 0;
    registerRows(modalRows, startRow, 0);
  }

  function closeHelpModal() {
    if (!activeHelpModal) return false;
    var state = activeHelpModal;
    activeHelpModal = null;
    if (state.el && state.el.parentNode) {
      state.el.parentNode.removeChild(state.el);
    }
    if (typeof state.onClose === "function") {
      state.onClose();
    } else if (state.prevRows && state.prevRows.length > 0) {
      registerRows(state.prevRows, state.prevRow, state.prevCol);
    }
    return true;
  }

  function openHelpModal(onClose) {
    if (activeHelpModal) {
      closeHelpModal();
      return;
    }

    var prevRows = focusRows.slice();
    var prevRow = focusRow;
    var prevCol = focusCol;

    var overlay = el("div", "tv-help-modal");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", uiText("helpModalTitle"));

    var panel = el("div", "tv-help-panel");
    var head = el("div", "tv-help-head");
    var titleWrap = el("div", "tv-help-title-wrap");
    titleWrap.appendChild(el("h2", "tv-help-title", uiText("helpModalTitle")));
    titleWrap.appendChild(el("p", "tv-help-subtitle", uiText("helpModalSubtitle")));
    head.appendChild(titleWrap);
    panel.appendChild(head);

    var lowEndEnabled = getLowEndMode();
    var items = [
      {
        icon: ICONS.bolt,
        iconActive: lowEndEnabled,
        title:
          uiText("lowEndDevices") +
          " (" +
          (lowEndEnabled ? uiText("lowEndOn") : uiText("lowEndOff")) +
          ")",
        desc: uiText("helpLowEndDesc"),
      },
      {
        icon: ICONS.search,
        iconActive: false,
        title: uiText("search"),
        desc: uiText("helpSearchDesc"),
      },
      {
        icon: ICONS.language,
        iconActive: false,
        title: uiText("helpLanguageTitle"),
        desc: uiText("helpLanguageDesc"),
      },
    ];

    if (shouldShowFullDesignButton(getTvAppContext())) {
      items.push({
        icon: ICONS.monitor,
        iconActive: false,
        title: uiText("fullDesign"),
        desc: uiText("helpFullDesignDesc"),
      });
    }

    var listEl = el("div", "tv-help-list");
    items.forEach(function (entry) {
      var rowEl = el("div", "tv-help-item");
      var badge = el("div", "tv-help-icon-box" + (entry.iconActive ? " tv-help-icon-box-active" : ""));
      badge.innerHTML = entry.icon;
      var textWrap = el("div", "tv-help-item-text");
      textWrap.appendChild(el("div", "tv-help-item-title", entry.title));
      textWrap.appendChild(el("div", "tv-help-item-desc", entry.desc));
      rowEl.appendChild(badge);
      rowEl.appendChild(textWrap);
      listEl.appendChild(rowEl);
    });
    panel.appendChild(listEl);

    var footer = el("div", "tv-help-footer");
    footer.appendChild(el("span", "tv-help-remote-hint", uiText("helpRemoteHint")));
    var btnClose = makePillButton("primary", "", uiText("close"));
    footer.appendChild(btnClose);
    panel.appendChild(footer);

    overlay.appendChild(panel);
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) closeHelpModal();
    });
    document.body.appendChild(overlay);

    activeHelpModal = {
      el: overlay,
      prevRows: prevRows,
      prevRow: prevRow,
      prevCol: prevCol,
      onClose: typeof onClose === "function" ? onClose : null,
    };

    registerRows(
      [
        [
          {
            el: btnClose,
            title: uiText("close"),
            subtitle: uiText("helpModalTitle"),
            onActivate: closeHelpModal,
          },
        ],
      ],
      0,
      0
    );
  }

  function buildTopNav(activeTab, searchScope) {
    var bgHost = el("div", "");
    appEl.appendChild(bgHost);

    var header = el("header", "tv-header");
    var left = el("div", "tv-header-left");

    var brand = el("div", "tv-brand");
    var logoText = el("div", "tv-logo-text");
    logoText.innerHTML = 'Arvl<span class="tv-logo-accent">Flix</span>';
    brand.appendChild(logoText);
    left.appendChild(brand);

    var navPills = el("nav", "tv-nav-pills");
    navPills.setAttribute("aria-label", "TV Mode sections");

    var savedCount = readSavedMovies().length;
    var navLabelKeys = {
      home: "tabHome",
      movies: "tabMovies",
      series: "tabSeries",
      anime: "tabAnime",
      sports: "tabSports",
      saved: "tabSaved",
    };
    var navSubKeys = {
      home: "navHomeSub",
      movies: "navMoviesSub",
      series: "navSeriesSub",
      anime: "navAnimeSub",
      sports: "navSportsSub",
    };
    var tabs = TV_NAV_TABS.map(function (t) {
      return Object.assign({}, t, {
        label: navLabelKeys[t.id] ? uiText(navLabelKeys[t.id]) : t.label,
        sub:
          t.id === "saved"
            ? uiText("yourSavedTitlesCount", { count: savedCount })
            : navSubKeys[t.id]
              ? uiText(navSubKeys[t.id])
              : t.sub,
      });
    });

    var topRow = [];
    tabs.forEach(function (t) {
      var tabBtn = el("button", "tv-nav-tab" + (activeTab === t.id ? " tv-nav-tab-active" : ""));
      tabBtn.type = "button";
      tabBtn.appendChild(el("span", "tv-nav-tab-label", t.label));
      if (t.id === "saved") {
        tabBtn.appendChild(el("span", "tv-nav-saved-count", String(savedCount)));
      }
      navPills.appendChild(tabBtn);
      topRow.push({
        el: tabBtn,
        title: t.id === "saved" ? formatSavedNavLabel(savedCount) : t.label,
        subtitle: t.sub,
        onActivate: function () {
          if (currentRoute && currentRoute.path === t.path) return;
          navigate({ path: t.path, page: 1, scope: "", query: "", genre: "All" });
        },
      });
    });

    left.appendChild(navPills);

    var actions = el("div", "tv-header-actions");
    var btnUpdate = getTvApkBridge() ? makeTvUpdateButton() : null;
    var btnLowEnd = makeLowEndToggleButton();
    var btnSave = makeIconButton(
      "dark",
      activeTab === "saved" ? ICONS.savedFilled : ICONS.saved,
      formatSavedNavLabel(savedCount)
    );
    btnSave.classList.add("tv-btn-nav-saved");
    if (activeTab === "saved") btnSave.classList.add("tv-btn-saved-active");
    if (savedCount > 0) {
      btnSave.appendChild(el("span", "tv-nav-saved-count tv-btn-saved-badge", String(savedCount)));
    }
    var hideTopSearch =
      activeTab === "movies" ||
      activeTab === "series" ||
      activeTab === "anime" ||
      activeTab === "sports";
    var btnSearch = hideTopSearch ? null : makeIconButton("dark", ICONS.search, uiText("search"));
    var btnMenu = makeIconButton("dark", ICONS.menu, uiText("settingsMenu"));
    btnMenu.classList.add("tv-btn-menu");

    if (btnUpdate) actions.appendChild(btnUpdate);
    actions.appendChild(btnLowEnd);
    actions.appendChild(btnSave);
    if (btnSearch) actions.appendChild(btnSearch);
    actions.appendChild(btnMenu);

    var scopeLabelKeys = {
      movies: "tabMovies",
      series: "tabSeries",
      anime: "tabAnime",
      sports: "tabSports",
      fixtures: "globalFixturesTitle",
    };
    var scopeDisplay = searchScope
      ? scopeLabelKeys[searchScope]
        ? uiText(scopeLabelKeys[searchScope])
        : searchScope
      : "";
    if (btnUpdate) {
      topRow.push({
        el: btnUpdate,
        title: hasTvAppUpdate() ? uiText("updateAvailable") : uiText("update"),
        subtitle:
          hasTvAppUpdate() && tvUpdateRemote
            ? uiText("updateAvailableSub", { version: tvUpdateRemote.versionName || "" })
            : uiText("checkUpdateSub"),
        onActivate: function () {
          fetchTvAppUpdateManifest(false).then(function () {
            openUpdateModal();
          });
        },
      });
    }
    topRow.push(makeLowEndFocusItem(btnLowEnd));
    topRow.push({
      el: btnSave,
      title: formatSavedNavLabel(savedCount),
      subtitle: uiText("yourSavedTitlesCount", { count: savedCount }),
      onActivate: function () {
        if (currentRoute && currentRoute.path === "/tv/saved") return;
        navigate({ path: "/tv/saved", page: 1, scope: "", query: "", genre: "All" });
      },
    });
    if (btnSearch) {
      topRow.push({
        el: btnSearch,
        title: searchScope ? uiText("searchTitleScope", { scope: scopeDisplay }) : uiText("search"),
        subtitle: searchScope
          ? uiText("searchWithinSub", { scope: scopeDisplay })
          : uiText("searchSub"),
        onActivate: function () {
          navigate({ path: "/tv/search", page: 1, scope: searchScope || "", query: "" });
        },
      });
    }
    topRow.push({
      el: btnMenu,
      title: uiText("settingsMenu"),
      subtitle: uiText("settingsMenuSub"),
      onActivate: openSettingsModal,
    });

    header.appendChild(left);
    header.appendChild(actions);
    return { header: header, topRow: topRow };
  }

  function extractTvBestSeeds(raw) {
    if (!raw || !Array.isArray(raw.torrents) || raw.torrents.length === 0) return 0;
    var best = 0;
    for (var i = 0; i < raw.torrents.length; i++) {
      var s = Number(raw.torrents[i] && raw.torrents[i].seeds);
      if (isFinite(s) && s > best) best = Math.floor(s);
    }
    return best;
  }

  function normalizeItem(kind, raw) {
    var resolution = resolveTvItemResolution(kind, raw);
    var yearStr = extractTvItemYear(kind, raw);
    var primaryGenre = Array.isArray(raw && raw.genres) && raw.genres[0] ? String(raw.genres[0]) : "";
    var ratingNum = Number((raw && (raw.rating || raw.vote_average)) || 0);
    if (!isFinite(ratingNum) || ratingNum < 0) ratingNum = 0;
    if (kind === "movie") {
      var title = raw.title_english || raw.title || uiText("untitled");
      var poster = toSmallPoster(raw.large_cover_image || raw.medium_cover_image || "");
      var backdrop = toSmallBackdrop(raw.background_image || raw.background_image_original || "") || poster;
      var parts = [uiText("kindMovie")];
      if (raw.year) parts.push(String(raw.year));
      if (raw.rating) parts.push(formatRating(raw.rating));
      if (raw.genres && raw.genres.length) parts.push(raw.genres.slice(0, 2).join(", "));
      return { kind: "movie", raw: raw, title: title, subtitle: parts.join(" · "), poster: poster, backdrop: backdrop, resolution: resolution, year: yearStr, genre: primaryGenre, rating: ratingNum, seeds: extractTvBestSeeds(raw) };
    }
    if (kind === "series") {
      var sTitle = raw.name || uiText("untitledSeries");
      var sPoster = toSmallPoster(raw.poster || "");
      var sBackdrop = toSmallBackdrop(raw.backdrop || "") || sPoster;
      var sParts = [uiText("kindSeries")];
      if (raw.year) sParts.push(String(raw.year));
      if (raw.rating) sParts.push(formatRating(raw.rating));
      if (raw.genres && raw.genres.length) sParts.push(raw.genres.slice(0, 2).join(", "));
      return { kind: "series", raw: raw, title: sTitle, subtitle: sParts.join(" · "), poster: sPoster, backdrop: sBackdrop, resolution: resolution, year: yearStr, genre: primaryGenre, rating: ratingNum, seeds: 0 };
    }
    if (kind === "anime") {
      var aTitle = raw.title_english || raw.title || uiText("untitledAnime");
      var aPoster = toSmallPoster(raw.poster || "");
      var aBackdrop = toSmallBackdrop(raw.backdrop || "") || aPoster;
      var aParts = [uiText("kindAnime")];
      if (raw.year) aParts.push(String(raw.year));
      if (raw.rating) aParts.push(formatRating(raw.rating));
      if (raw.episodes_count) aParts.push(uiText("epsCount", { count: raw.episodes_count }));
      return { kind: "anime", raw: raw, title: aTitle, subtitle: aParts.join(" · "), poster: aPoster, backdrop: aBackdrop, resolution: resolution, year: yearStr, genre: primaryGenre, rating: ratingNum, seeds: 0 };
    }
    if (kind === "fixture") {
      var homeName = (raw.home && raw.home.name) || "Home";
      var awayName = (raw.away && raw.away.name) || "Away";
      var fTitle = raw.name || (homeName + " vs " + awayName);
      var fSport = raw.sport_name || cache.fixtureSportNames[String(raw.sport_id)] || "Global Sports";
      var fTourney = raw.tournament_name || cache.fixtureTournamentNames[String(raw.tournament_id)] || "";
      var fTime = raw.is_live ? uiText("liveBadge") : formatFixtureStart(raw.start);
      var fParts = [fSport];
      if (fTourney) fParts.push(fTourney);
      fParts.push(fTime);
      return {
        kind: "fixture",
        raw: raw,
        title: fTitle,
        subtitle: fParts.join(" · "),
        resolution: resolution,
        year: yearStr,
      };
    }
    var spTitle = raw.title || (raw.home + " vs " + raw.away);
    var spTime = formatSportsTime(raw);
    return {
      kind: "sports",
      raw: raw,
      title: spTitle,
      subtitle: (raw.league ? raw.league.toUpperCase() + " · " : "") + spTime,
      timeLabel: spTime,
      isLive: raw.status === "in",
      league: raw.league || "SPORTS",
      resolution: resolution,
      year: yearStr,
    };
  }

  function makeHeroSkeleton() {
    var hero = el("div", "tv-skel-hero");
    hero.setAttribute("aria-hidden", "true");
    hero.appendChild(el("div", "tv-skel-bar tv-skel-hero-eyebrow"));
    hero.appendChild(el("div", "tv-skel-bar tv-skel-hero-title"));
    hero.appendChild(el("div", "tv-skel-bar tv-skel-hero-meta"));
    var btns = el("div", "tv-skel-hero-btns");
    btns.appendChild(el("div", "tv-skel-pill"));
    btns.appendChild(el("div", "tv-skel-pill"));
    hero.appendChild(btns);
    return hero;
  }

  function fillRowSkeleton(track, count, variant) {
    track.innerHTML = "";
    for (var i = 0; i < count; i++) {
      if (variant === "poster") {
        var tile = el("div", "tv-skel-poster-tile");
        tile.setAttribute("aria-hidden", "true");
        tile.appendChild(el("div", "tv-skel-box tv-skel-poster"));
        tile.appendChild(el("div", "tv-skel-bar tv-skel-caption"));
        track.appendChild(tile);
      } else if (variant === "sports") {
        var sp = el("div", "tv-skel-box tv-skel-sports");
        sp.setAttribute("aria-hidden", "true");
        track.appendChild(sp);
      } else {
        var wd = el("div", "tv-skel-box tv-skel-wide");
        wd.setAttribute("aria-hidden", "true");
        track.appendChild(wd);
      }
    }
  }

  function makeGridSkeleton(isSports, count) {
    var grid = el("div", "tv-grid " + (isSports ? "tv-grid-sports" : "tv-grid-posters"));
    grid.setAttribute("aria-hidden", "true");
    for (var i = 0; i < count; i++) {
      if (isSports) {
        grid.appendChild(el("div", "tv-skel-box tv-skel-grid-card"));
      } else {
        var tile = el("div", "tv-skel-poster-tile");
        tile.appendChild(el("div", "tv-skel-box tv-skel-poster"));
        tile.appendChild(el("div", "tv-skel-bar tv-skel-caption"));
        grid.appendChild(tile);
      }
    }
    return grid;
  }

  function makeDetailSkeleton() {
    var main = el("div", "tv-detail-main");
    main.setAttribute("aria-hidden", "true");
    var pCol = el("div", "tv-detail-poster-col");
    pCol.appendChild(el("div", "tv-skel-box tv-detail-poster"));
    main.appendChild(pCol);

    var iCol = el("div", "tv-detail-info");
    iCol.appendChild(el("div", "tv-skel-bar tv-skel-hero-title"));
    iCol.appendChild(el("div", "tv-skel-bar tv-skel-hero-meta"));
    iCol.appendChild(el("div", "tv-skel-bar tv-skel-hero-eyebrow"));
    iCol.appendChild(el("div", "tv-skel-pill"));
    main.appendChild(iCol);
    return main;
  }

  function makeTvResolutionBadge(tier, isPosterOverlay) {
    var parsed = parseTvResolutionLabel(tier);
    if (!parsed) return null;
    var toneClass = isTvCamLabel(parsed) ? "tv-res-badge-cam" : "tv-res-badge-4k";
    var badge = el(
      "span",
      "tv-res-badge " + toneClass + (isPosterOverlay ? " tv-res-badge-poster" : ""),
      parsed
    );
    var labelDesc =
      parsed.indexOf("/") !== -1
        ? "Torrent: " + parsed.split("/")[0] + " / Embedded: " + parsed.split("/")[1]
        : parsed + " quality";
    badge.setAttribute("aria-label", labelDesc);
    badge.title = labelDesc;
    return badge;
  }

  function makeTvCardMetaRow(resolution, yearStr, extraClass) {
    var badge = makeTvResolutionBadge(resolution);
    var hasYear = Boolean(yearStr);
    if (!badge && !hasYear) return null;
    var row = el("div", "tv-card-meta" + (extraClass ? " " + extraClass : ""));
    if (badge) row.appendChild(badge);
    if (hasYear) row.appendChild(el("span", "tv-card-year", String(yearStr)));
    return row;
  }

  function appendTvThreeRowMeta(container, norm) {
    var line2Parts = [];
    if (norm.year) line2Parts.push(String(norm.year));
    if (norm.genre) line2Parts.push(String(norm.genre));
    if (line2Parts.length > 0) {
      container.appendChild(el("div", "tv-card-meta-line2", line2Parts.join(" · ")));
    }

    var line3 = el("div", "tv-card-meta-line3");
    if (norm.rating > 0) {
      var rSpan = el("span", "tv-meta-rating");
      rSpan.appendChild(el("span", "tv-meta-star", "★"));
      rSpan.appendChild(el("span", "", norm.rating.toFixed(1)));
      line3.appendChild(rSpan);
    } else {
      line3.appendChild(el("span", "tv-meta-na", "N/A"));
    }
    if (norm.seeds > 0) {
      var sSpan = el("span", "tv-meta-seeds");
      sSpan.appendChild(el("span", "tv-meta-seed-dot"));
      sSpan.appendChild(el("span", "", norm.seeds + " seeds"));
      line3.appendChild(sSpan);
    }
    container.appendChild(line3);
  }

  function makeHomePosterTile(norm) {
    var tile = el("div", "tv-poster-tile");
    var btn = el("button", "tv-poster-card");
    btn.type = "button";
    var wrap = el("div", "tv-poster-wrap");
    if (norm.poster) {
      var img = document.createElement("img");
      img.className = "tv-poster-img";
      img.src = norm.poster;
      img.alt = norm.title;
      img.loading = "lazy";
      img.decoding = "async";
      img.onerror = function () {
        wrap.innerHTML = "";
        wrap.appendChild(el("div", "tv-poster-fallback", norm.title));
      };
      wrap.appendChild(img);
    } else {
      wrap.appendChild(el("div", "tv-poster-fallback", norm.title));
    }
    var posterBadge = makeTvResolutionBadge(norm.resolution, true);
    if (posterBadge) wrap.appendChild(posterBadge);
    btn.appendChild(wrap);
    tile.appendChild(btn);
    var info = el("div", "tv-poster-info");
    info.appendChild(el("div", "tv-poster-caption", norm.title));
    appendTvThreeRowMeta(info, norm);
    tile.appendChild(info);
    return {
      tileEl: tile,
      el: btn,
      title: norm.title,
      subtitle: norm.subtitle,
      prefetchKind: norm.kind,
      prefetchId: norm.id,
      onActivate: function () {
        openDetail(norm.kind, norm.raw);
      },
    };
  }

  function makeContinueWatchingCard(entry, onRemoved) {
    var ep = parseContinueWatchingEpisode(entry);
    var wrap = el("div", "tv-continue-item");
    var btn = el("button", "tv-continue-card");
    btn.type = "button";

    var thumbUrl = entry.backdrop || entry.poster || "";
    var thumbWrap = el("div", "tv-continue-thumb");
    if (thumbUrl) {
      var img = document.createElement("img");
      img.className = "tv-continue-img";
      img.src = toSmallBackdrop(thumbUrl);
      img.alt = entry.title;
      img.loading = "lazy";
      img.decoding = "async";
      img.onerror = function () {
        if (entry.poster && img.src !== toSmallPoster(entry.poster)) {
          img.src = toSmallPoster(entry.poster);
          return;
        }
        thumbWrap.innerHTML = "";
        thumbWrap.appendChild(el("div", "tv-continue-fallback", (entry.title[0] || "A").toUpperCase()));
      };
      thumbWrap.appendChild(img);
    } else {
      thumbWrap.appendChild(el("div", "tv-continue-fallback", (entry.title[0] || "A").toUpperCase()));
    }
    btn.appendChild(thumbWrap);

    var badgeText =
      entry.kind === "series"
        ? "S" + ep.season + " E" + ep.episode
        : entry.kind === "anime"
          ? "EP " + ep.episode
          : uiText("kindMovie");

    var timeText = formatContinueTimeLeft(entry.currentTime, entry.duration);
    var subText = timeText
      ? badgeText + ", " + timeText
      : entry.subtitle || (badgeText + ", " + uiText("resumeWatching"));

    var meta = el("div", "tv-continue-meta");
    meta.appendChild(el("div", "tv-continue-title", entry.title));
    var continueSub = el("div", "tv-continue-sub");
    var continueBadge = makeTvResolutionBadge(resolveTvItemResolution(entry.kind, entry));
    if (continueBadge) continueSub.appendChild(continueBadge);
    var continueYear = extractTvItemYear(entry.kind, entry);
    if (continueYear) continueSub.appendChild(el("span", "tv-card-year", continueYear));
    continueSub.appendChild(el("span", "tv-continue-sub-text", (continueYear ? "· " : "") + subText));
    meta.appendChild(continueSub);
    btn.appendChild(meta);

    var playCircle = el("span", "tv-continue-play");
    playCircle.setAttribute("aria-hidden", "true");
    playCircle.innerHTML = ICONS.play;
    btn.appendChild(playCircle);

    var pct =
      typeof entry.progress === "number" && entry.progress > 0
        ? Math.min(100, Math.max(4, entry.progress))
        : 10;
    var bar = el("div", "tv-continue-progress");
    var fill = el("div", "tv-continue-progress-fill");
    fill.style.width = pct + "%";
    bar.appendChild(fill);
    btn.appendChild(bar);

    var removeBtn = el("button", "tv-continue-remove");
    removeBtn.type = "button";
    removeBtn.setAttribute("aria-label", uiText("removeTitle", { title: entry.title }));
    removeBtn.title = uiText("removeFromRecentlyPlayed");
    removeBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true">' +
      '<path d="M18 6 6 18M6 6l12 12"/></svg>';

    wrap.appendChild(btn);
    wrap.appendChild(removeBtn);

    return {
      itemEl: wrap,
      cardFocus: {
        el: btn,
        scrollEl: wrap,
        title: entry.title,
        subtitle: subText,
        prefetchKind: entry.kind,
        prefetchId: String(entry.id),
        onActivate: function () {
          if (!cache.itemPreview[entry.kind + ":" + entry.id]) {
            cache.itemPreview[entry.kind + ":" + entry.id] = {
              id: entry.id,
              title: entry.title,
              name: entry.title,
              poster: entry.poster || "",
              medium_cover_image: entry.poster || "",
              large_cover_image: entry.poster || "",
              backdrop: entry.backdrop || "",
              background_image: entry.backdrop || "",
              year: entry.year,
              rating: entry.rating,
            };
          }
          openPlayer(entry.kind, entry.id, ep.season, ep.episode);
        },
      },
      removeFocus: {
        el: removeBtn,
        scrollEl: wrap,
        title: uiText("removeTitle", { title: entry.title }),
        subtitle: uiText("removeFromRecentlyPlayed"),
        onActivate: function () {
          removeTvContinueWatching(entry.key);
          if (typeof onRemoved === "function") onRemoved(entry.key);
        },
      },
    };
  }

  function makeMediaCard(norm, cardClass, useBackdrop) {
    var btn = el("button", cardClass || "tv-card");
    btn.type = "button";
    var wrap = el("div", "tv-poster-wrap");
    var imgSrc = useBackdrop ? norm.backdrop || norm.poster : norm.poster;
    if (imgSrc) {
      var img = document.createElement("img");
      img.className = "tv-poster-img";
      img.src = imgSrc;
      img.alt = norm.title;
      img.loading = "lazy";
      img.decoding = "async";
      img.onerror = function () {
        wrap.innerHTML = "";
        wrap.appendChild(el("div", "tv-poster-fallback", norm.title));
      };
      wrap.appendChild(img);
    } else {
      wrap.appendChild(el("div", "tv-poster-fallback", norm.title));
    }
    var cardPosterBadge = makeTvResolutionBadge(norm.resolution, true);
    if (cardPosterBadge) wrap.appendChild(cardPosterBadge);
    var footer = el("div", "tv-card-footer");
    footer.appendChild(el("div", "tv-card-title", norm.title));
    if (cardClass === "tv-more-card") {
      if (norm.year || norm.genre) {
        var metaLine = el("div", "tv-more-card-meta");
        metaLine.appendChild(el("span", "tv-more-card-year", norm.year ? String(norm.year) : ""));
        if (norm.genre) {
          metaLine.appendChild(el("span", "tv-more-card-genre", String(norm.genre)));
        }
        footer.appendChild(metaLine);
      }
    } else {
      appendTvThreeRowMeta(footer, norm);
    }
    btn.appendChild(wrap);
    btn.appendChild(footer);
    return {
      el: btn,
      title: norm.title,
      subtitle: norm.subtitle,
      prefetchKind: norm.kind,
      prefetchId: norm.id,
      onActivate: function () {
        openDetail(norm.kind, norm.raw);
      },
    };
  }

  function makeSportsLogoNode(logoUrl, teamName, abbr) {
    var wrap = el("div", "tv-sports-logo-wrap");
    var fallbackText = (abbr || teamName || "?").slice(0, 3).toUpperCase();
    if (logoUrl) {
      var img = document.createElement("img");
      img.className = "tv-sports-logo";
      img.src = logoUrl;
      img.alt = teamName || "";
      img.loading = "lazy";
      img.decoding = "async";
      img.onerror = function () {
        wrap.innerHTML = "";
        wrap.appendChild(el("span", "tv-sports-logo-fallback", fallbackText));
      };
      wrap.appendChild(img);
    } else {
      wrap.appendChild(el("span", "tv-sports-logo-fallback", fallbackText));
    }
    return wrap;
  }

  function getSportIconSvg(league) {
    var l = String(league || "").toLowerCase();
    // Basketball (NBA, WNBA, NCAAB, EuroLeague)
    if (l.indexOf("nba") !== -1 || l.indexOf("basket") !== -1 || l.indexOf("ncaa") !== -1) {
      return (
        '<svg class="tv-sport-badge-icon" viewBox="0 0 24 24" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="10" fill="#ea580c"/>' +
        '<path d="M2.2 12h19.6M12 2.2v19.6M5 5.2c3.5 3.6 3.5 10 0 13.6M19 5.2c-3.5 3.6-3.5 10 0 13.6" fill="none" stroke="#431407" stroke-width="1.5"/>' +
        "</svg>"
      );
    }
    // American Football (NFL)
    if (l.indexOf("nfl") !== -1 || l.indexOf("cfb") !== -1) {
      return (
        '<svg class="tv-sport-badge-icon" viewBox="0 0 24 24" aria-hidden="true">' +
        '<ellipse cx="12" cy="12" rx="10" ry="6.2" transform="rotate(-30 12 12)" fill="#9a3412"/>' +
        '<path d="M9 12h6M10.5 10.5v3M12 10.2v3.6M13.5 10.5v3" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>' +
        "</svg>"
      );
    }
    // Hockey (NHL)
    if (l.indexOf("nhl") !== -1 || l.indexOf("hockey") !== -1) {
      return (
        '<svg class="tv-sport-badge-icon" viewBox="0 0 24 24" aria-hidden="true">' +
        '<path d="M16 4l-6 13.5a2 2 0 0 1-1.8 1.2H5" fill="none" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<ellipse cx="16.5" cy="18.5" rx="3.2" ry="1.6" fill="#94a3b8"/>' +
        "</svg>"
      );
    }
    // Baseball (MLB)
    if (l.indexOf("mlb") !== -1 || l.indexOf("base") !== -1) {
      return (
        '<svg class="tv-sport-badge-icon" viewBox="0 0 24 24" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="9.5" fill="#f8fafc"/>' +
        '<path d="M7.5 4.8c2.2 4 2.2 10.4 0 14.4M16.5 4.8c-2.2 4-2.2 10.4 0 14.4" fill="none" stroke="#ef4444" stroke-width="1.6"/>' +
        "</svg>"
      );
    }
    // Default / Soccer
    return (
      '<svg class="tv-sport-badge-icon" viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="9.5" fill="#e2e8f0"/>' +
      '<polygon points="12,7.5 15.8,10.3 14.4,14.8 9.6,14.8 8.2,10.3" fill="#1e293b"/>' +
      "</svg>"
    );
  }

  function makeSportsTeamRow(logoUrl, teamName, abbr, score, isWinner, isLoser) {
    var row = el(
      "div",
      "tv-sports-row" +
        (isWinner ? " tv-sports-row-winner" : "") +
        (isLoser ? " tv-sports-row-loser" : "")
    );
    row.appendChild(makeSportsLogoNode(logoUrl, teamName, abbr));
    row.appendChild(el("span", "tv-sports-team-name", teamName));
    if (score !== null && score !== undefined && score !== "") {
      row.appendChild(el("span", "tv-sports-score", String(score)));
    }
    return row;
  }

  function makeSportsCard(norm) {
    var raw = norm.raw || {};
    var isUpcoming = isSportsEventUpcoming(raw);
    var btn = el("button", "tv-sports-card" + (isUpcoming ? " tv-card-disabled tv-sports-card-upcoming" : ""));
    btn.type = "button";
    if (isUpcoming) {
      btn.setAttribute("aria-disabled", "true");
    }
    var meta = el("div", "tv-sports-meta");
    var leagueWrap = el("span", "tv-sports-league");
    leagueWrap.innerHTML = getSportIconSvg(norm.league) + "<span>" + escapeHtml(norm.league) + "</span>";
    meta.appendChild(leagueWrap);
    if (norm.isLive) {
      var liveStatus = el("span", "tv-sports-status tv-sports-status-live");
      liveStatus.appendChild(el("span", "tv-sports-live-dot"));
      liveStatus.appendChild(el("span", "", uiText("liveBadge")));
      meta.appendChild(liveStatus);
    } else if (raw.status === "post") {
      meta.appendChild(el("span", "tv-sports-status", uiText("finalBadge")));
    } else {
      var upcomingWrap = el("span", "tv-sports-upcoming-meta");
      upcomingWrap.appendChild(el("span", "tv-sports-status-upcoming", uiText("upcomingBadge")));
      if (norm.timeLabel && norm.timeLabel !== uiText("upcomingBadge")) {
        upcomingWrap.appendChild(el("span", "tv-sports-time", norm.timeLabel));
      }
      meta.appendChild(upcomingWrap);
    }
    btn.appendChild(meta);

    if (raw.home && raw.away) {
      var isStarted = raw.status === "in" || raw.status === "post";
      var hasScores =
        isStarted &&
        raw.home_score !== undefined &&
        raw.home_score !== null &&
        raw.home_score !== "" &&
        raw.away_score !== undefined &&
        raw.away_score !== null &&
        raw.away_score !== "";
      var homeScoreNum = hasScores ? Number(raw.home_score) : NaN;
      var awayScoreNum = hasScores ? Number(raw.away_score) : NaN;
      var isFinal =
        raw.status === "post" &&
        hasScores &&
        !isNaN(homeScoreNum) &&
        !isNaN(awayScoreNum);
      var homeWinner = isFinal && homeScoreNum > awayScoreNum;
      var awayWinner = isFinal && awayScoreNum > homeScoreNum;

      var rows = el("div", "tv-sports-rows");
      rows.appendChild(
        makeSportsTeamRow(
          raw.home_logo,
          raw.home,
          raw.home_abbr,
          hasScores ? raw.home_score : null,
          homeWinner,
          isFinal && !homeWinner
        )
      );
      rows.appendChild(
        makeSportsTeamRow(
          raw.away_logo,
          raw.away,
          raw.away_abbr,
          hasScores ? raw.away_score : null,
          awayWinner,
          isFinal && !awayWinner
        )
      );
      btn.appendChild(rows);
    } else {
      btn.appendChild(el("div", "tv-sports-teams", norm.title));
    }

    var spMetaRow = makeTvCardMetaRow(norm.resolution, norm.year, "tv-sports-card-meta");
    if (spMetaRow) btn.appendChild(spMetaRow);

    return {
      el: btn,
      title: norm.title,
      subtitle: isUpcoming
        ? uiText("upcomingUnavailableSub", { time: norm.timeLabel || uiText("upcomingBadge") })
        : norm.subtitle,
      disabled: isUpcoming,
      onActivate: isUpcoming
        ? null
        : function () {
            openDetail("sports", raw);
          },
    };
  }

  function makeFixtureAvatar(teamName, isLarge) {
    var box = el(
      "div",
      "tv-fixture-avatar tv-fixture-avatar-" + getTeamAvatarVariant(teamName) + (isLarge ? " tv-fixture-avatar-lg" : ""),
      getTeamInitials(teamName)
    );
    return box;
  }

  var TV_SPORT_IMAGES = {
    basketball: "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=640&q=75",
    football: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=640&q=75",
    nfl: "https://images.unsplash.com/photo-1566577739112-5180d4bf9390?auto=format&fit=crop&w=640&q=75",
    hockey: "https://images.unsplash.com/photo-1580748141549-71748dbe0bdc?auto=format&fit=crop&w=640&q=75",
    fight: "https://images.unsplash.com/photo-1549719386-74dfcbf7dbed?auto=format&fit=crop&w=640&q=75",
    cricket: "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=640&q=75",
    motorsport: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=640&q=75",
    rugby: "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=640&q=75",
    tennis: "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=640&q=75",
    golf: "https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=640&q=75",
    baseball: "https://images.unsplash.com/photo-1508344928928-7165b67de128?auto=format&fit=crop&w=640&q=75",
    darts: "https://images.unsplash.com/photo-1545041552-becc2efcccc4?auto=format&fit=crop&w=640&q=75",
    snooker: "https://images.unsplash.com/photo-1599474924187-334a4ae5bd3c?auto=format&fit=crop&w=640&q=75",
    stadium: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=640&q=75",
  };

  function getFixtureSportImage(sportLabel, tourneyLabel, title) {
    var combined = (
      String(tourneyLabel || "") + " " + String(sportLabel || "") + " " + String(title || "")
    ).toLowerCase();
    if (/nfl|american football|gridiron|redzone|super bowl/.test(combined)) return TV_SPORT_IMAGES.nfl;
    if (/nba|basketball|ncaab|euroleague|wnba|hoops|nbl/.test(combined)) return TV_SPORT_IMAGES.basketball;
    if (/nhl|hockey|ice hockey/.test(combined)) return TV_SPORT_IMAGES.hockey;
    if (/ufc|mma|boxing|fight|wwe|aew|wrestling|combat|kickboxing|bkfc/.test(combined)) return TV_SPORT_IMAGES.fight;
    if (/cricket|ipl|ashes|willow/.test(combined)) return TV_SPORT_IMAGES.cricket;
    if (/darts|pdc/.test(combined)) return TV_SPORT_IMAGES.darts;
    if (/snooker|billiard|pool/.test(combined)) return TV_SPORT_IMAGES.snooker;
    if (/formula|f1|motor|racing|nascar|rally|motogp|indy/.test(combined)) return TV_SPORT_IMAGES.motorsport;
    if (/rugby|afl|footy|australian football/.test(combined)) return TV_SPORT_IMAGES.rugby;
    if (/tennis|atp|wta|wimbledon/.test(combined)) return TV_SPORT_IMAGES.tennis;
    if (/golf|pga|masters/.test(combined)) return TV_SPORT_IMAGES.golf;
    if (/mlb|baseball/.test(combined)) return TV_SPORT_IMAGES.baseball;
    if (/football|soccer|premier|epl|laliga|champions|serie a|bundesliga|fifa|golazo|uefa|liga|cup/.test(combined)) return TV_SPORT_IMAGES.football;
    return TV_SPORT_IMAGES.stadium;
  }

  function makeFixtureCard(fixture) {
    var isUpcoming = isFixtureUpcoming(fixture);
    var btn = el("button", "tv-fixture-card" + (isUpcoming ? " tv-card-disabled tv-fixture-card-upcoming" : ""));
    btn.type = "button";
    if (isUpcoming) {
      btn.setAttribute("aria-disabled", "true");
    }

    var sportLabel = fixture.sport_name || cache.fixtureSportNames[String(fixture.sport_id)] || "Sports";
    var tourneyLabel = fixture.tournament_name || cache.fixtureTournamentNames[String(fixture.tournament_id)] || "";
    var displayTitle = getFixtureDisplayTitle(fixture);
    var isLive = Boolean(fixture.is_live);
    var hasStream =
      Boolean(fixture.has_chan) ||
      (Array.isArray(fixture.embed_streams) && fixture.embed_streams.length > 0);
    var hasScores =
      fixture.home_score !== null &&
      fixture.home_score !== undefined &&
      fixture.away_score !== null &&
      fixture.away_score !== undefined;

    var formattedStart = formatFixtureStart(fixture.start);
    var fallbackSportImg = getFixtureSportImage(sportLabel, tourneyLabel, displayTitle);
    var primaryBannerImg =
      fixture.poster && /^https?:\/\//i.test(fixture.poster) ? fixture.poster : fallbackSportImg;

    // Top Visual Banner with real sport photo + LIVE/Upcoming badge + sport pill
    var banner = el("div", "tv-fixture-card-banner");
    var bannerImg = document.createElement("img");
    bannerImg.className = "tv-fixture-card-banner-img";
    bannerImg.alt = "";
    bannerImg.loading = "lazy";
    bannerImg.decoding = "async";
    bannerImg.src = primaryBannerImg;
    bannerImg.onerror = function () {
      if (bannerImg.src !== fallbackSportImg) {
        bannerImg.src = fallbackSportImg;
      } else {
        bannerImg.style.display = "none";
      }
    };
    banner.appendChild(bannerImg);
    banner.appendChild(el("div", "tv-fixture-card-banner-scrim"));

    var bannerTop = el("div", "tv-fixture-banner-top");
    if (isLive) {
      var liveStatus = el("span", "tv-fixture-banner-live");
      liveStatus.appendChild(el("span", "tv-sports-live-dot"));
      liveStatus.appendChild(el("span", "", uiText("liveBadge")));
      bannerTop.appendChild(liveStatus);
    } else if (isUpcoming) {
      var upBadge = el("span", "tv-fixture-banner-upcoming", formattedStart || uiText("upcomingBadge"));
      bannerTop.appendChild(upBadge);
    } else {
      bannerTop.appendChild(el("span", "tv-fixture-banner-upcoming", formattedStart));
    }
    banner.appendChild(bannerTop);

    var bannerBottom = el("div", "tv-fixture-banner-bottom");
    bannerBottom.appendChild(el("span", "tv-fixture-banner-tag", sportLabel));
    banner.appendChild(bannerBottom);

    btn.appendChild(banner);

    // Bottom Info Body: bold title + league/tournament subtitle
    var body = el("div", "tv-fixture-card-body");
    var titleEl = el("div", "tv-fixture-card-title", displayTitle);
    if (hasScores) {
      titleEl.appendChild(
        el("span", "tv-fixture-inline-score", fixture.home_score + " - " + fixture.away_score)
      );
    }
    body.appendChild(titleEl);

    var channelText = tourneyLabel || (hasStream ? uiText("liveStreamTag") : uiText("matchCenterTag"));
    var fxRes = resolveTvItemResolution("fixture", fixture);
    var fxYear = extractTvItemYear("fixture", fixture);
    var fxMetaRow = el("div", "tv-fixture-meta-row");
    var fxBadge = makeTvResolutionBadge(fxRes);
    if (fxBadge) fxMetaRow.appendChild(fxBadge);
    if (fxYear) fxMetaRow.appendChild(el("span", "tv-card-year", fxYear));
    fxMetaRow.appendChild(
      el("span", "tv-fixture-channel-tag", (fxYear ? "· " : "") + channelText)
    );
    body.appendChild(fxMetaRow);
    btn.appendChild(body);

    var leagueText = tourneyLabel ? sportLabel + " · " + tourneyLabel : sportLabel;
    var statusText = isLive ? uiText("liveBadge") : formattedStart;
    var subParts = [leagueText, statusText];

    return {
      el: btn,
      title: displayTitle,
      subtitle: isUpcoming
        ? uiText("upcomingUnavailableSub", { time: formattedStart })
        : subParts.join(" · "),
      disabled: isUpcoming,
      onActivate: isUpcoming
        ? null
        : function () {
            openDetail("fixture", fixture);
          },
    };
  }

  function makeFixtureGridSkeleton(count) {
    var grid = el("div", "tv-grid tv-grid-fixtures");
    grid.setAttribute("aria-hidden", "true");
    for (var i = 0; i < count; i++) {
      grid.appendChild(el("div", "tv-skel-box tv-skel-fixture-card"));
    }
    return grid;
  }

  function makeFixturesCard() {
    var btn = el("button", "tv-fixtures-card");
    btn.type = "button";
    btn.innerHTML =
      '<svg class="tv-fixtures-art" viewBox="0 0 340 210" aria-hidden="true">' +
        '<line x1="255" y1="0" x2="255" y2="210" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>' +
        '<circle cx="255" cy="105" r="46" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>' +
        /* Basketball */
        '<g transform="translate(178 62)">' +
          '<circle r="31" fill="#ea580c" stroke="#7c2d12" stroke-width="2"/>' +
          '<path d="M-30 0h60M0 -30v60M-21 -21c12 12 12 30 0 42M21 -21c-12 12-12 30 0 42" fill="none" stroke="#431407" stroke-width="2"/>' +
        '</g>' +
        /* Soccer ball */
        '<g transform="translate(128 96)">' +
          '<circle r="24" fill="#f1f5f9" stroke="#94a3b8" stroke-width="1.5"/>' +
          '<polygon points="0,-10 9.5,-3 6,8 -6,8 -9.5,-3" fill="#1e293b"/>' +
          '<path d="M0,-10 L0,-23 M9.5,-3 L21,-8 M6,8 L14,19 M-6,8 L-14,19 M-9.5,-3 L-21,-8" stroke="#334155" stroke-width="1.8"/>' +
        '</g>' +
        /* Hockey stick + puck */
        '<g transform="translate(215 62)">' +
          '<path d="M44 0 L16 52 Q12 58 4 58 L-8 56" fill="none" stroke="#f59e0b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M44 0 L32 22" fill="none" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>' +
          '<ellipse cx="32" cy="58" rx="11" ry="5" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>' +
        '</g>' +
        /* American Football */
        '<g transform="translate(284 44) rotate(-32)">' +
          '<ellipse rx="28" ry="15" fill="#9a3412" stroke="#431407" stroke-width="2"/>' +
          '<path d="M-14 -12 v24 M14 -12 v24" stroke="#ffffff" stroke-width="2.5" opacity="0.85"/>' +
          '<path d="M-9 0 h18 M-5 -4 v8 M0 -4.5 v9 M5 -4 v8" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>' +
        '</g>' +
      '</svg>' +
      '<div class="tv-fixtures-top"><span class="tv-fixtures-live"><span class="tv-fixtures-live-dot"></span>LIVE NOW</span></div>' +
      '<div class="tv-fixtures-bottom">' +
        '<div class="tv-fixtures-copy">' +
          '<div class="tv-fixtures-eyebrow">' +
          escapeHtml(uiText("fixturesEyebrow")) +
          "</div>" +
          '<div class="tv-fixtures-title">' +
          escapeHtml(uiText("fixturesTitleMain")) +
          ' <span class="tv-fixtures-accent">' +
          (currentUiLang === "tl" ? escapeHtml(uiText("fixturesAnd")) : "&amp;") +
          '</span><br/><span class="tv-fixtures-accent">' +
          escapeHtml(uiText("fixturesOddsWord")) +
          "</span></div>" +
        '</div>' +
        '<div class="tv-fixtures-arrow" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M7 17L17 7M9 7h8v8" fill="none" stroke="#052e16" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</div>' +
      '</div>';
    return {
      el: btn,
      title: uiText("globalFixturesOdds"),
      subtitle: uiText("fixturesCardSub"),
      onActivate: openFixturesHub,
    };
  }

  function populateSeeMoreCard(btn, headingText, subText) {
    btn.innerHTML =
      '<div class="tv-seemore-visual" aria-hidden="true">' +
        '<div class="tv-seemore-stack">' +
          '<span class="tv-seemore-poster tv-seemore-poster-left"></span>' +
          '<span class="tv-seemore-poster tv-seemore-poster-right"></span>' +
          '<span class="tv-seemore-poster tv-seemore-poster-front">' +
            '<span class="tv-seemore-line tv-seemore-line-lg"></span>' +
            '<span class="tv-seemore-line tv-seemore-line-sm"></span>' +
          '</span>' +
        '</div>' +
        '<span class="tv-seemore-arrow">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M5 12h14"></path>' +
            '<path d="m13 6 6 6-6 6"></path>' +
          '</svg>' +
        '</span>' +
      '</div>' +
      '<div class="tv-seemore-copy">' +
        '<span class="tv-seemore-heading"></span>' +
        '<span class="tv-seemore-sub"></span>' +
      '</div>';
    var headingEl = btn.querySelector(".tv-seemore-heading");
    var subEl = btn.querySelector(".tv-seemore-sub");
    if (headingEl) headingEl.textContent = headingText || uiText("seeMoreLabel");
    if (subEl) subEl.textContent = subText || "";
  }

  function makeSeeMoreCard(label, categoryPath, isWide) {
    var subText = uiText("seeMoreSub", { label: label.toLowerCase() });
    var btn = el("button", "tv-seemore-card" + (isWide ? " tv-seemore-card-wide" : ""));
    btn.type = "button";
    populateSeeMoreCard(btn, uiText("seeMoreLabel"), subText);
    return {
      el: btn,
      title: uiText("seeMoreTitle", { label: label }),
      subtitle: subText,
      onActivate: function () {
        navigate({ path: categoryPath, page: 1, scope: "", query: "", genre: "All" });
      },
    };
  }

  // ---------- Home Page (/tv) ----------

  function renderHome(token, restoreRow, restoreCol) {
    appEl.innerHTML = "";

    var nav = buildTopNav("home", "");
    appEl.appendChild(nav.header);
    var topRow = nav.topRow;

    var heroHost = el("div", "");
    heroHost.appendChild(makeHeroSkeleton());
    appEl.appendChild(heroHost);

    var rowsContainer = el("div", "");
    appEl.appendChild(rowsContainer);

    var continueItems = getContinueWatchingItems();
    var continueSectionEl = null;
    var continueTrack = null;
    if (continueItems.length > 0) {
      continueSectionEl = el("section", "tv-section tv-section-continue");
      continueSectionEl.appendChild(el("h2", "tv-continue-label", uiText("continueLabel")));
      continueTrack = el("div", "tv-row-track tv-continue-track");
      continueSectionEl.appendChild(continueTrack);
      rowsContainer.appendChild(continueSectionEl);
    }

    var sections = [
      { key: "movies", label: uiText("tabMovies"), path: "/tv/movies", wide: false },
      { key: "series", label: uiText("tabSeries"), path: "/tv/series", wide: false },
      { key: "anime", label: uiText("tabAnime"), path: "/tv/anime", wide: false },
      { key: "sports", label: uiText("tabSports"), path: "/tv/sports", wide: true },
    ];

    var sectionTracks = {};
    sections.forEach(function (sec) {
      var sectionEl = el("section", "tv-section");
      sectionEl.appendChild(el("h2", "tv-row-title", sec.label));
      var track = el("div", "tv-row-track");
      fillRowSkeleton(track, sec.wide ? 4 : 7, sec.wide ? "sports" : "poster");
      sectionEl.appendChild(track);
      rowsContainer.appendChild(sectionEl);
      sectionTracks[sec.key] = track;
    });

    registerRows([topRow], 0, 0);

    Promise.all([
      fetchHomeMovies().then(function (list) { return { items: list }; }).catch(function () { return { items: [] }; }),
      fetchSeriesPage(1, HOME_ROW_LIMIT).catch(function () { return { items: [] }; }),
      fetchAnimePage(1, HOME_ROW_LIMIT).catch(function () { return { items: [] }; }),
      fetchFixturesMatches("", "").catch(function () { return []; }),
    ]).then(function (results) {
      if (token !== renderToken) return;

      var allRows = [topRow];
      var moviesList = results[0].items || [];

      // Featured Hero Banner (dynamic poster-colored showcase with up to 4 featured movies)
      heroHost.innerHTML = "";
      if (moviesList.length > 0) {
        var heroLists = {
          movie: moviesList,
          series: results[1].items || [],
          anime: results[2].items || [],
        };
        var heroKind = "movie";
        function buildFeaturedPool(kind) {
          var src = heroLists[kind] || [];
          var withBd = [];
          var withoutBd = [];
          for (var fi = 0; fi < src.length; fi++) {
            if (pickDistinctBackdrop(src[fi], kind, false)) withBd.push(src[fi]);
            else withoutBd.push(src[fi]);
            if (withBd.length >= 4) break;
          }
          return withBd.concat(withoutBd).slice(0, Math.min(4, src.length));
        }
        var featuredPool = buildFeaturedPool(heroKind);
        var heroIdx = 0;
        var hero = el("section", "tv-hero");
        var bgImg = document.createElement("img");
        bgImg.className = "tv-hero-bg";
        bgImg.alt = "";
        bgImg.onerror = function () {
          bgImg.style.display = "none";
        };
        hero.appendChild(bgImg);
        hero.appendChild(el("div", "tv-hero-scrim"));
        var heroWatermark = el("div", "tv-hero-watermark");
        heroWatermark.innerHTML = 'Arvl<span class="tv-logo-accent">Flix</span>';
        hero.appendChild(heroWatermark);

        var heroArt = el("div", "tv-hero-art");
        hero.appendChild(heroArt);

        var content = el("div", "tv-hero-content");
        var badgesRow = el("div", "tv-hero-badges");
        var titleEl = el("h1", "tv-hero-title");
        var ratingRow = el("div", "tv-hero-rating-row");
        var actions = el("div", "tv-hero-actions");
        var btnPlay = makePillButton("hero-watch", ICONS.play, uiText("watchNow"));
        var btnSave = makePillButton("hero-save", ICONS.saved, uiText("save"));
        actions.appendChild(btnPlay);
        actions.appendChild(btnSave);

        content.appendChild(badgesRow);
        content.appendChild(titleEl);
        content.appendChild(ratingRow);
        content.appendChild(actions);
        hero.appendChild(content);

        // Selectable category capsule (Movies / Series / Anime) built once
        var heroTabEls = [];
        var heroTabsRow = [];
        [
          { kind: "movie", key: "tabMovies" },
          { kind: "series", key: "tabSeries" },
          { kind: "anime", key: "tabAnime" },
        ].forEach(function (def) {
          var tabBtn = el("button", "tv-hero-tab", uiText(def.key));
          tabBtn.type = "button";
          badgesRow.appendChild(tabBtn);
          heroTabEls.push({ el: tabBtn, kind: def.kind });
          heroTabsRow.push({
            el: tabBtn,
            title: uiText(def.key),
            subtitle: uiText("featured"),
            onActivate: function () {
              if (heroKind === def.kind) return;
              var pool = buildFeaturedPool(def.kind);
              if (!pool.length) return;
              heroKind = def.kind;
              featuredPool = pool;
              while (dotsHost.firstChild) dotsHost.removeChild(dotsHost.firstChild);
              dotEls.length = 0;
              for (var dd = 0; dd < featuredPool.length; dd++) {
                var nd = el("div", "tv-hero-dot");
                dotsHost.appendChild(nd);
                dotEls.push(nd);
              }
              paintHeroSlide(0);
            },
          });
        });

        var dotsHost = el("div", "tv-hero-dots");
        dotsHost.setAttribute("aria-hidden", "true");
        var dotEls = [];
        for (var dIdx = 0; dIdx < featuredPool.length; dIdx++) {
          var dot = el("div", "tv-hero-dot" + (dIdx === 0 ? " tv-hero-dot-active" : ""));
          dotsHost.appendChild(dot);
          dotEls.push(dot);
        }
        hero.appendChild(dotsHost);
        heroHost.appendChild(hero);

        var activeFeaturedRaw = featuredPool[0];
        var activeFeatured = normalizeItem(heroKind, activeFeaturedRaw);

        var heroPlayFocus = {
          el: btnPlay,
          title: activeFeatured.title,
          subtitle: uiText("openPreviewSub", { subtitle: activeFeatured.subtitle }),
          prefetchKind: heroKind,
          prefetchId: String(activeFeaturedRaw.id),
          onActivate: function () {
            // Same destination as clicking any other movie card: the detail
            // page, whose Play button then starts the player.
            openDetail(heroKind, activeFeaturedRaw);
          },
        };
        var heroSaveFocus = {
          el: btnSave,
          title: uiText("saveTitleFor", { title: activeFeatured.title }),
          subtitle: uiText("addRemoveSaved"),
          onActivate: function () {
            var nowSaved = toggleSavedItem(Object.assign({}, activeFeaturedRaw, { _tvKind: heroKind }));
            btnSave.innerHTML =
              (nowSaved ? ICONS.savedFilled : ICONS.saved) +
              "<span>" + (nowSaved ? uiText("saved") : uiText("save")) + "</span>";
            btnSave.classList.toggle("tv-btn-saved-active", nowSaved);
          },
        };

        function paintHeroSlide(idx) {
          heroIdx = idx % featuredPool.length;
          activeFeaturedRaw = featuredPool[heroIdx];
          activeFeatured = normalizeItem(heroKind, activeFeaturedRaw);
          heroPlayFocus.prefetchKind = heroKind;

          var lowEndNow = getLowEndMode();
          var heroBgUrl = pickDistinctBackdrop(activeFeaturedRaw, heroKind, false);
          var slideToken = heroIdx;
          if (heroBgUrl) {
            bgImg.src = heroBgUrl;
            bgImg.style.display = "block";
            if (!lowEndNow) {
              extractHeroFocalPoint(heroBgUrl, function (pt) {
                if (token !== renderToken || heroIdx !== slideToken) return;
                bgImg.style.objectPosition = pt.x + "% " + pt.y + "%";
              });
            } else {
              bgImg.style.objectPosition = "50% 25%";
            }
          } else {
            bgImg.removeAttribute("src");
            bgImg.style.display = "none";
          }

          heroArt.innerHTML = "";
          if (activeFeatured.poster) {
            var pImg = document.createElement("img");
            pImg.src = activeFeatured.poster;
            pImg.alt = activeFeatured.title;
            pImg.decoding = "async";
            pImg.onerror = function () {
              heroArt.innerHTML = "";
              heroArt.appendChild(el("div", "tv-poster-fallback", activeFeatured.title));
            };
            heroArt.appendChild(pImg);
          } else {
            heroArt.appendChild(el("div", "tv-poster-fallback", activeFeatured.title));
          }
          heroArt.appendChild(el("span", "tv-hero-art-badge", uiText("featured")));

          // Dynamic accent color from poster (skip canvas sampling in Low End Mode)
          if (!lowEndNow) {
            extractPosterAccent(activeFeatured.poster, activeFeaturedRaw.genres, function (rgb) {
              if (token !== renderToken || heroIdx !== slideToken) return;
              applyHeroAccent(hero, rgb);
            });
          }

          // Category capsule (display only): Movies / Series / Anime
          heroTabEls.forEach(function (t) {
            t.el.classList.toggle("tv-hero-tab-active", t.kind === heroKind);
          });

          // Split solid + outlined title
          titleEl.innerHTML = "";
          var split = splitHeroTitle(activeFeatured.title);
          titleEl.appendChild(document.createTextNode(split.solid));
          if (split.outline) {
            titleEl.appendChild(el("span", "tv-hero-title-outline", split.outline));
          }

          // Rating ring + metadata stack
          ratingRow.innerHTML = "";
          var ratingNum = Number(activeFeaturedRaw.rating) || 0;
          if (ratingNum > 0) {
            var clampedR = Math.max(0, Math.min(10, ratingNum));
            var circ = 2 * Math.PI * 18;
            var dashOffset = circ * (1 - clampedR / 10);
            var ring = el("div", "tv-rating-ring");
            ring.innerHTML =
              '<svg viewBox="0 0 44 44" aria-hidden="true">' +
                '<circle class="tv-rating-ring-track" cx="22" cy="22" r="18"></circle>' +
                '<circle class="tv-rating-ring-fill" cx="22" cy="22" r="18" stroke-dasharray="' +
                  circ.toFixed(1) + '" stroke-dashoffset="' + dashOffset.toFixed(1) + '"></circle>' +
              '</svg>' +
              '<span class="tv-rating-ring-val">' + clampedR.toFixed(1) + "</span>";
            ratingRow.appendChild(ring);
          }

          var metaStack = el("div", "tv-hero-meta-stack");
          var topMeta = [];
          if (activeFeaturedRaw.year) topMeta.push(String(activeFeaturedRaw.year));
          topMeta.push(
            uiText(heroKind === "series" ? "kindSeries" : heroKind === "anime" ? "kindAnime" : "kindMovie")
          );
          var metaTop = el("div", "tv-hero-meta-top");
          var heroResBadge = makeTvResolutionBadge(activeFeatured.resolution);
          topMeta.forEach(function (part, idx) {
            if (idx > 0) metaTop.appendChild(el("i", "tv-hero-meta-sep", "|"));
            metaTop.appendChild(el("span", "", part));
          });
          if (heroResBadge) {
            if (topMeta.length > 0) metaTop.appendChild(el("i", "tv-hero-meta-sep", "|"));
            metaTop.appendChild(heroResBadge);
          }
          metaStack.appendChild(metaTop);
          var genreText = Array.isArray(activeFeaturedRaw.genres)
            ? activeFeaturedRaw.genres.slice(0, 3).join(", ")
            : "";
          genreText = genreText || uiText("featuredPick");
          // Genres sit on their own line under the rating row (mobile layout)
          var oldGenres = content.querySelector(".tv-hero-genres");
          if (oldGenres) oldGenres.remove();
          var genresEl = el("div", "tv-hero-genres", genreText);
          content.insertBefore(genresEl, actions);
          ratingRow.appendChild(metaStack);

          var isSaved = isInSavedList(activeFeaturedRaw.id);
          btnSave.innerHTML =
            (isSaved ? ICONS.savedFilled : ICONS.saved) +
            "<span>" + (isSaved ? uiText("saved") : uiText("save")) + "</span>";
          btnSave.classList.toggle("tv-btn-saved-active", isSaved);

          heroPlayFocus.title = activeFeatured.title;
          heroPlayFocus.subtitle = uiText("openPreviewSub", { subtitle: activeFeatured.subtitle });
          heroPlayFocus.prefetchId = String(activeFeaturedRaw.id);
          heroSaveFocus.title = uiText("saveTitleFor", { title: activeFeatured.title });

          for (var di = 0; di < dotEls.length; di++) {
            if (di === heroIdx) dotEls[di].classList.add("tv-hero-dot-active");
            else dotEls[di].classList.remove("tv-hero-dot-active");
          }
        }

        paintHeroSlide(0);

        if (featuredPool.length > 1 && !getLowEndMode()) {
          var heroTimer = setInterval(function () {
            if (token !== renderToken) {
              clearInterval(heroTimer);
              return;
            }
            if (document.hidden || focusRow === 1 || focusRow === 2 || getLowEndMode()) return;
            paintHeroSlide((heroIdx + 1) % featuredPool.length);
          }, 8000);
          activeCleanup = function () {
            clearInterval(heroTimer);
          };
        }

        var heroRow = [heroPlayFocus, heroSaveFocus];
        heroRow._resetColOnEnter = true;
        heroTabsRow._resetColOnEnter = true;
        allRows.push(heroTabsRow);
        allRows.push(heroRow);
      }

      var homeRowLimit = getHomeRowLimit(getLowEndMode());

      // Recently Played / Continue Watching strip (unfinished movies, series, anime)
      var continueRowIdx = -1;
      function rebuildContinueRow(keepFocus) {
        if (!continueTrack || !continueSectionEl) return;
        var fresh = getContinueWatchingItems().slice(0, homeRowLimit);
        continueTrack.innerHTML = "";
        if (fresh.length === 0) {
          continueSectionEl.remove();
          continueSectionEl = null;
          continueTrack = null;
          if (continueRowIdx >= 0 && allRows[continueRowIdx]) {
            allRows.splice(continueRowIdx, 1);
            continueRowIdx = -1;
          }
          if (keepFocus) {
            registerRows(allRows, Math.min(focusRow, allRows.length - 1), 0);
          }
          return;
        }
        var nextRow = [];
        fresh.forEach(function (cwItem) {
          var built = makeContinueWatchingCard(cwItem, function () {
            rebuildContinueRow(true);
          });
          continueTrack.appendChild(built.itemEl);
          nextRow.push(built.cardFocus);
          nextRow.push(built.removeFocus);
        });
        nextRow._resetColOnEnter = true;
        if (continueRowIdx >= 0) {
          allRows[continueRowIdx] = nextRow;
          if (keepFocus) {
            registerRows(allRows, continueRowIdx, Math.min(Math.max(0, focusCol - 1), nextRow.length - 1));
          }
        } else {
          continueRowIdx = allRows.length;
          allRows.push(nextRow);
        }
      }
      if (continueTrack && continueItems.length > 0) {
        rebuildContinueRow(false);
      }

      // Movies row (vertical poster tiles + caption below + See more > at the end)
      var movieTrack = sectionTracks.movies;
      movieTrack.innerHTML = "";
      var movieRow = [];
      moviesList.slice(0, homeRowLimit).forEach(function (m) {
        var card = makeHomePosterTile(normalizeItem("movie", m));
        movieTrack.appendChild(card.tileEl);
        movieRow.push(card);
      });
      var moreMovies = makeSeeMoreCard(uiText("tabMovies"), "/tv/movies", false);
      movieTrack.appendChild(moreMovies.el);
      movieRow.push(moreMovies);
      movieRow._resetColOnEnter = true;
      allRows.push(movieRow);

      // Series row (vertical poster tiles + caption below + See more > at the end)
      var seriesTrack = sectionTracks.series;
      seriesTrack.innerHTML = "";
      var seriesRow = [];
      results[1].items.slice(0, homeRowLimit).forEach(function (s) {
        var card = makeHomePosterTile(normalizeItem("series", s));
        seriesTrack.appendChild(card.tileEl);
        seriesRow.push(card);
      });
      var moreSeries = makeSeeMoreCard(uiText("tabSeries"), "/tv/series", false);
      seriesTrack.appendChild(moreSeries.el);
      seriesRow.push(moreSeries);
      seriesRow._resetColOnEnter = true;
      allRows.push(seriesRow);

      // Anime row (vertical poster tiles + caption below + See more > at the end)
      var animeTrack = sectionTracks.anime;
      animeTrack.innerHTML = "";
      var animeRow = [];
      results[2].items.slice(0, homeRowLimit).forEach(function (a) {
        var card = makeHomePosterTile(normalizeItem("anime", a));
        animeTrack.appendChild(card.tileEl);
        animeRow.push(card);
      });
      var moreAnime = makeSeeMoreCard(uiText("tabAnime"), "/tv/anime", false);
      animeTrack.appendChild(moreAnime.el);
      animeRow.push(moreAnime);
      animeRow._resetColOnEnter = true;
      allRows.push(animeRow);

      // Sports row (Global Fixtures live & upcoming matches, See more > at the end)
      var sportsTrack = sectionTracks.sports;
      sportsTrack.innerHTML = "";
      var sportsRow = [];
      var homeFixtures = (results[3] || []).filter(function (f) {
        if (!f) return false;
        var sp = String(f.sport_name || "").toLowerCase();
        return sp !== "iptv live" && sp !== "24/7 streams";
      });
      homeFixtures.slice(0, homeRowLimit).forEach(function (ev) {
        var card = makeFixtureCard(ev);
        sportsTrack.appendChild(card.el);
        sportsRow.push(card);
      });
      var moreSports = makeSeeMoreCard(uiText("tabSports"), "/tv/sports", true);
      sportsTrack.appendChild(moreSports.el);
      sportsRow.push(moreSports);
      sportsRow._resetColOnEnter = true;
      allRows.push(sportsRow);

      // Default focus on Home tab (row 0, col 0) when opening fresh
      var defaultRow = 0;
      registerRows(
        allRows,
        typeof restoreRow === "number" ? restoreRow : defaultRow,
        typeof restoreCol === "number" ? restoreCol : 0
      );
    });
  }

  // ---------- Mobile-Style Catalog Helpers (Shared across Movies, Series, Anime, Sports) ----------

  var catalogUiState = {
    movies: { sort: "popular", viewMode: "grid", yearFilter: "all", ratingFilter: "any", sortMenuOpen: false, filtersOpen: false },
    series: { sort: "popular", viewMode: "grid", yearFilter: "all", ratingFilter: "any", sortMenuOpen: false, filtersOpen: false },
    anime: { sort: "popular", viewMode: "grid", yearFilter: "all", ratingFilter: "any", sortMenuOpen: false, filtersOpen: false },
    sports: { viewMode: "grid", statusTab: "all" },
  };

  function getCatalogSortOptions(kind) {
    return [
      { id: "popular", label: "Popular" },
      { id: "latest", label: "Latest" },
      { id: "top_rated", label: "Top Rated" },
    ];
  }

  function buildViewToggleCapsule(viewMode, onChange) {
    var group = el("div", "tv-view-toggle");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "Layout view");

    var btnGrid = el("button", "tv-view-toggle-btn" + (viewMode === "grid" ? " tv-view-toggle-btn-active" : ""));
    btnGrid.type = "button";
    btnGrid.setAttribute("aria-pressed", viewMode === "grid" ? "true" : "false");
    btnGrid.setAttribute("aria-label", "Grid view");
    btnGrid.innerHTML = ICONS.grid;

    var btnList = el("button", "tv-view-toggle-btn" + (viewMode === "list" ? " tv-view-toggle-btn-active" : ""));
    btnList.type = "button";
    btnList.setAttribute("aria-pressed", viewMode === "list" ? "true" : "false");
    btnList.setAttribute("aria-label", "List view");
    btnList.innerHTML = ICONS.list;

    group.appendChild(btnGrid);
    group.appendChild(btnList);

    var row = [
      {
        el: btnGrid,
        title: "Grid View",
        subtitle: "Show items in poster grid layout",
        onActivate: function () {
          if (viewMode !== "grid") onChange("grid");
        },
      },
      {
        el: btnList,
        title: "List View",
        subtitle: "Show items in compact list layout",
        onActivate: function () {
          if (viewMode !== "list") onChange("list");
        },
      },
    ];
    return { el: group, row: row };
  }

  function buildMobilePageNumbers(current, total) {
    var effectiveTotal = Math.max(1, total || 1);
    if (effectiveTotal <= 4) {
      var all = [];
      for (var n = 1; n <= effectiveTotal; n++) all.push(n);
      return all;
    }
    if (current <= 3) {
      return [1, 2, 3, "ellipsis"];
    }
    if (current < effectiveTotal) {
      return [current - 1, current, current + 1, "ellipsis"];
    }
    return [effectiveTotal - 2, effectiveTotal - 1, effectiveTotal];
  }

  function buildMobilePagerDock(page, totalPages, onGoPage) {
    var effectiveTotal = Math.max(1, totalPages || 1);
    if (effectiveTotal <= 1 && page <= 1) return null;

    var pager = el("nav", "tv-pager");
    pager.setAttribute("aria-label", "Pagination");
    var row = [];

    var chevronLeftSvg =
      '<svg class="tv-pager-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
    var chevronRightSvg =
      '<svg class="tv-pager-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

    var hasPrev = page > 1;
    var btnPrev = el(
      "button",
      "tv-pager-prev tv-pager-icon-btn" + (hasPrev ? "" : " tv-pager-icon-btn-disabled")
    );
    btnPrev.type = "button";
    btnPrev.innerHTML = chevronLeftSvg;
    btnPrev.setAttribute("aria-label", uiText("previousPage"));
    if (!hasPrev) {
      btnPrev.disabled = true;
      btnPrev.setAttribute("aria-disabled", "true");
    }
    pager.appendChild(btnPrev);
    if (hasPrev) {
      row.push({
        el: btnPrev,
        pagerId: "prev",
        title: uiText("previousPage"),
        subtitle: uiText("goToPage", { page: page - 1, total: effectiveTotal }),
        onActivate: function () {
          onGoPage(page - 1, "prev");
        },
      });
    }

    pager.appendChild(
      el("span", "tv-pager-label", uiText("pageOf", { page: page, total: effectiveTotal }))
    );

    var hasNext = page < effectiveTotal;
    var btnNext = el(
      "button",
      "tv-pager-next tv-pager-icon-btn" +
        (hasNext ? " tv-pager-icon-btn-primary" : " tv-pager-icon-btn-disabled")
    );
    btnNext.type = "button";
    btnNext.innerHTML = chevronRightSvg;
    btnNext.setAttribute("aria-label", uiText("nextPage"));
    if (!hasNext) {
      btnNext.disabled = true;
      btnNext.setAttribute("aria-disabled", "true");
    }
    pager.appendChild(btnNext);
    if (hasNext) {
      row.push({
        el: btnNext,
        pagerId: "next",
        title: uiText("nextPage"),
        subtitle: uiText("goToPage", { page: page + 1, total: effectiveTotal }),
        onActivate: function () {
          onGoPage(page + 1, "next");
        },
      });
    }

    if (row.length === 0) return null;
    return { el: pager, row: row };
  }

  function makeCatalogListRow(norm) {
    var btn = el("button", "tv-list-row");
    btn.type = "button";

    var thumb = el("div", "tv-list-row-thumb");
    if (norm.poster) {
      var img = document.createElement("img");
      img.src = norm.poster;
      img.alt = norm.title;
      img.loading = "lazy";
      img.decoding = "async";
      img.onerror = function () {
        thumb.innerHTML = "";
        thumb.appendChild(el("div", "tv-list-row-fallback", (norm.title[0] || "A").toUpperCase()));
      };
      thumb.appendChild(img);
    } else {
      thumb.appendChild(el("div", "tv-list-row-fallback", (norm.title[0] || "A").toUpperCase()));
    }
    btn.appendChild(thumb);

    var meta = el("div", "tv-list-row-meta");
    meta.appendChild(el("div", "tv-list-row-title", norm.title));
    var subParts = [];
    if (norm.year) subParts.push(String(norm.year));
    if (norm.genre) subParts.push(String(norm.genre));
    var subText = subParts.join(" · ");
    if (subText) {
      meta.appendChild(el("div", "tv-list-row-sub", subText));
    }

    var badges = el("div", "tv-list-row-badges");
    if (norm.rating > 0) {
      var ratingPill = el("span", "tv-meta-rating");
      ratingPill.appendChild(el("span", "tv-meta-star", "★"));
      ratingPill.appendChild(el("span", "", norm.rating.toFixed(1)));
      badges.appendChild(ratingPill);
    } else {
      badges.appendChild(el("span", "tv-meta-na", "N/A"));
    }
    if (norm.seeds > 0) {
      var listSeeds = el("span", "tv-meta-seeds");
      listSeeds.appendChild(el("span", "tv-meta-seed-dot"));
      listSeeds.appendChild(el("span", "", norm.seeds + " seeds"));
      badges.appendChild(listSeeds);
    }
    var listResBadge = makeTvResolutionBadge(norm.resolution);
    if (listResBadge) {
      badges.appendChild(listResBadge);
    }
    meta.appendChild(badges);

    btn.appendChild(meta);

    var playCircle = el("span", "tv-list-row-play");
    playCircle.setAttribute("aria-hidden", "true");
    playCircle.innerHTML = ICONS.play;
    btn.appendChild(playCircle);

    return {
      el: btn,
      title: norm.title,
      subtitle: norm.subtitle || subText,
      prefetchKind: norm.kind,
      prefetchId: norm.id,
      onActivate: function () {
        openDetail(norm.kind, norm.raw);
      },
    };
  }

  function makeFixtureListRow(fixture) {
    var isUpcoming = isFixtureUpcoming(fixture);
    var isLive = Boolean(fixture.is_live);
    var btn = el("button", "tv-sports-list-row" + (isUpcoming ? " tv-card-disabled tv-fixture-card-upcoming" : ""));
    btn.type = "button";
    if (isUpcoming) btn.setAttribute("aria-disabled", "true");

    var sportLabel = fixture.sport_name || cache.fixtureSportNames[String(fixture.sport_id)] || "Sports";
    var tourneyLabel = fixture.tournament_name || cache.fixtureTournamentNames[String(fixture.tournament_id)] || "";
    var displayTitle = getFixtureDisplayTitle(fixture);
    var formattedStart = formatFixtureStart(fixture.start);
    var hasScores =
      fixture.home_score !== null &&
      fixture.home_score !== undefined &&
      fixture.away_score !== null &&
      fixture.away_score !== undefined;

    var timeCol = el("div", "tv-sports-list-time");
    if (isLive) {
      timeCol.innerHTML = '<span class="tv-sports-list-live"><span class="tv-fixtures-live-dot"></span>LIVE</span>';
      var minuteStr =
        typeof fixture.time_sec === "number" && fixture.time_sec > 0
          ? Math.max(1, Math.floor(fixture.time_sec / 60)) + "'"
          : fixture.status && fixture.status.length <= 6 && !/^live$/i.test(fixture.status)
            ? fixture.status
            : "NOW";
      timeCol.appendChild(el("span", "tv-sports-list-min", minuteStr));
    } else {
      timeCol.appendChild(el("span", "tv-sports-list-upcoming-lbl", formattedStart || "Upcoming"));
    }
    btn.appendChild(timeCol);

    var infoCol = el("div", "tv-sports-list-info");
    infoCol.appendChild(el("div", "tv-sports-list-title", displayTitle));
    var listLeagueRow = el("div", "tv-sports-list-league");
    var fxListBadge = makeTvResolutionBadge(resolveTvItemResolution("fixture", fixture));
    var fxListYear = extractTvItemYear("fixture", fixture);
    if (fxListBadge) listLeagueRow.appendChild(fxListBadge);
    if (fxListYear) listLeagueRow.appendChild(el("span", "tv-card-year", fxListYear));
    listLeagueRow.appendChild(
      el(
        "span",
        "tv-sports-list-league-text",
        (fxListYear ? "· " : "") + (tourneyLabel ? sportLabel + " · " + tourneyLabel : sportLabel)
      )
    );
    infoCol.appendChild(listLeagueRow);
    btn.appendChild(infoCol);

    if (hasScores) {
      btn.appendChild(el("div", "tv-sports-list-score", fixture.home_score + " - " + fixture.away_score));
    }

    var actionIcon = el("span", "tv-sports-list-action" + (isLive ? " tv-sports-list-action-live" : ""));
    actionIcon.innerHTML = isLive ? ICONS.play : ICONS.clock;
    btn.appendChild(actionIcon);

    return {
      el: btn,
      title: displayTitle,
      subtitle: isUpcoming
        ? uiText("upcomingUnavailableSub", { time: formattedStart })
        : (tourneyLabel ? sportLabel + " · " + tourneyLabel : sportLabel) + " · " + (isLive ? uiText("liveBadge") : formattedStart),
      disabled: isUpcoming,
      onActivate: isUpcoming
        ? null
        : function () {
            openDetail("fixture", fixture);
          },
    };
  }

  // ---------- Category Pages (/tv/movies, /tv/series, /tv/anime, /tv/sports) ----------

  function renderCategory(kind, page, genre, token, restoreRow, restoreCol, keepPagerId) {
    appEl.innerHTML = "";

    var titles = {
      movies: uiText("tabMovies"),
      series: uiText("tabSeries"),
      anime: uiText("tabAnime"),
      sports: uiText("tabSports"),
    };
    var label = titles[kind] || uiText("browse");
    var isSports = kind === "sports";
    var cols = isSports ? 3 : POSTER_GRID_COLS;
    var lowEndPage = getLowEndMode();
    var pageSize = isSports ? getSportsPageSize(lowEndPage) : getPosterPageSize(lowEndPage);
    var activeGenre = genre || "All";
    var ui = catalogUiState[kind] || catalogUiState.movies;
    var sortOptions = getCatalogSortOptions(kind);
    var activeSortLabel = "Popular";
    for (var so = 0; so < sortOptions.length; so++) {
      if (sortOptions[so].id === ui.sort) {
        activeSortLabel = sortOptions[so].label;
        break;
      }
    }

    var nav = buildTopNav(kind, "");
    appEl.appendChild(nav.header);
    var topRow = nav.topRow;
    var navFocus = getDefaultNavFocus(kind, restoreRow, restoreCol);

    function rerenderSelf(targetRow, targetCol) {
      renderCategory(kind, page, activeGenre, ++renderToken, targetRow, targetCol);
    }

    // Header Row: Title + Count subtitle (left) | Search + Grid/List Toggle (right)
    var heading = el("div", "tv-cat-heading tv-mobile-cat-heading");
    var titleStack = el("div", "tv-cat-title-stack");
    var titleEl = el("h1", "tv-page-title", label);
    titleStack.appendChild(titleEl);
    var countSubEl = el("p", "tv-page-count-sub", uiText("loading"));
    titleStack.appendChild(countSubEl);
    heading.appendChild(titleStack);

    var headerActions = el("div", "tv-cat-header-actions");
    var btnPageSearch = makeIconButton("dark", ICONS.search, uiText("search"));
    btnPageSearch.classList.add("tv-btn-page-search");
    headerActions.appendChild(btnPageSearch);

    var viewToggle = buildViewToggleCapsule(ui.viewMode, function (nextMode) {
      ui.viewMode = nextMode;
      rerenderSelf(1, nextMode === "grid" ? 1 : 2);
    });
    headerActions.appendChild(viewToggle.el);
    heading.appendChild(headerActions);

    var headerActionRow = [
      {
        el: btnPageSearch,
        title: uiText("search"),
        subtitle: uiText("searchWithinSub", { scope: label }),
        onActivate: function () {
          navigate({ path: "/tv/search", page: 1, scope: kind, query: "" });
        },
      },
    ].concat(viewToggle.row);
    appEl.appendChild(heading);

    // Controls Row: Separate Sort Pills (Popular | Latest | Top Rated)
    var controlsBar = el("div", "tv-controls-bar");
    var controlsRow = [];
    sortOptions.forEach(function (opt, idx) {
      var isActiveSort = opt.id === ui.sort;
      var sortBtn = el(
        "button",
        "tv-btn-control" + (isActiveSort ? " tv-btn-control-active" : ""),
        opt.label
      );
      sortBtn.type = "button";
      sortBtn.setAttribute("aria-pressed", isActiveSort ? "true" : "false");
      controlsBar.appendChild(sortBtn);
      controlsRow.push({
        el: sortBtn,
        title: opt.label,
        subtitle: "Sort " + label.toLowerCase() + " by " + opt.label.toLowerCase(),
        onActivate: function () {
          if (ui.sort === opt.id) return;
          ui.sort = opt.id;
          navigate(
            { path: currentRoute.path, page: 1, genre: activeGenre, scope: "", query: "" },
            { focusRow: 2, focusCol: idx }
          );
        },
      });
    });

    appEl.appendChild(controlsBar);

    // Genre Strip (matching Mobile Mode pill bar)
    var filterBar = el("div", "tv-filter-row tv-mobile-genre-strip");
    appEl.appendChild(filterBar);

    var topPagerHost = el("div", "tv-pager-host-top");
    appEl.appendChild(topPagerHost);

    var gridHost = el("div", "");
    gridHost.appendChild(makeGridSkeleton(isSports, pageSize));
    appEl.appendChild(gridHost);

    function buildFilterRow(filterLabels, liveCounts) {
      filterBar.innerHTML = "";
      var row = [];

      filterLabels.forEach(function (fLabel, idx) {
        var pill = el(
          "button",
          "tv-genre-pill" + (activeGenre === fLabel ? " tv-genre-pill-active" : ""),
          getTvGenreDisplayLabel(fLabel)
        );
        pill.type = "button";
        pill.setAttribute("aria-pressed", activeGenre === fLabel ? "true" : "false");
        filterBar.appendChild(pill);
        row.push({
          el: pill,
          title: label + " — " + getTvGenreDisplayLabel(fLabel),
          subtitle: uiText("browseKindGenreSub", {
            genre: getTvGenreDisplayLabel(fLabel).toLowerCase(),
            kind: label.toLowerCase(),
          }),
          onActivate: function () {
            if (activeGenre === fLabel) return;
            navigate(
              { path: currentRoute.path, page: 1, genre: fLabel, scope: "", query: "" },
              { focusRow: 3, focusCol: idx }
            );
          },
        });
      });
      row._resetColOnEnter = true;
      row._resetColOnLeaveDown = true;
      return row;
    }

    var baseFilters =
      kind === "movies" ? MOVIE_GENRES : kind === "series" ? SERIES_GENRES : kind === "anime" ? ANIME_GENRES : ["All"];
    var initialFilterRow = buildFilterRow(baseFilters);
    var initRows = [topRow, headerActionRow, controlsRow, initialFilterRow];
    registerRows(initRows, navFocus.row, navFocus.col);

    var loader;
    if (kind === "movies") {
      loader = fetchMoviesPage(page, pageSize, activeGenre, ui.sort);
    } else if (kind === "series") {
      loader = fetchSeriesPage(page, pageSize, activeGenre, ui.sort);
    } else if (kind === "anime") {
      loader = fetchAnimePage(page, pageSize, activeGenre, ui.sort);
    } else {
      loader = fetchAllSports().then(function (all) {
        var totalPages = computeTotalPages(all.length, pageSize);
        var safePage = clamp(page, 1, totalPages);
        var start = (safePage - 1) * pageSize;
        return { items: all.slice(start, start + pageSize), totalPages: totalPages, totalCount: all.length };
      });
    }

    loader
      .then(function (result) {
        if (token !== renderToken) return;
        gridHost.innerHTML = "";
        topPagerHost.innerHTML = "";
        var items = result.items || [];
        var totalPages = Math.max(1, result.totalPages || 1);

        var estimatedTotal =
          result.totalCount
            ? result.totalCount
            : totalPages > 1
              ? totalPages * pageSize
              : items.length;
        countSubEl.textContent = Number(estimatedTotal).toLocaleString() + " titles";

        var allRows = [topRow, headerActionRow, controlsRow, initialFilterRow];

        function goToPage(nextPage, dir) {
          navigate(
            { path: currentRoute.path, page: nextPage, genre: activeGenre, scope: "", query: "" },
            { keepPagerId: dir }
          );
        }

        // Top Pagination Dock
        var topPager = buildMobilePagerDock(page, totalPages, goToPage);
        var topPagerRowIndex = -1;
        if (topPager) {
          topPagerHost.appendChild(topPager.el);
          if (topPager.row.length > 0) {
            topPagerRowIndex = allRows.filter(function (r) {
              return r && r.length > 0;
            }).length;
            allRows.push(topPager.row);
          }
        }

        var firstGridRow = allRows.filter(function (r) {
          return r && r.length > 0;
        }).length;

        if (items.length === 0) {
          var emptyBox = el("div", "tv-status");
          emptyBox.textContent = uiText("noKindFound", {
            kind: label.toLowerCase(),
            genre: getTvGenreDisplayLabel(activeGenre),
          });
          gridHost.appendChild(emptyBox);
        } else if (ui.viewMode === "list") {
          var listWrap = el("div", "tv-catalog-list");
          var itemKindL = kind === "movies" ? "movie" : kind;
          for (var li = 0; li < items.length; li += 2) {
            var listLine = [];
            for (var lj = li; lj < Math.min(li + 2, items.length); lj++) {
              var normL = normalizeItem(itemKindL, items[lj]);
              var listCard = makeCatalogListRow(normL);
              listWrap.appendChild(listCard.el);
              listLine.push(listCard);
            }
            allRows.push(listLine);
          }
          gridHost.appendChild(listWrap);
        } else {
          var grid = el("div", "tv-grid " + (isSports ? "tv-grid-sports" : "tv-grid-posters"));
          var animatePager = Boolean(keepPagerId) && !getLowEndMode();
          if (animatePager) {
            grid.classList.add(keepPagerId === "next" ? "tv-enter-next" : "tv-enter-prev");
          }
          var itemKind = kind === "movies" ? "movie" : kind;
          for (var i = 0; i < items.length; i += cols) {
            var line = [];
            for (var j = i; j < Math.min(i + cols, items.length); j++) {
              var norm = normalizeItem(itemKind, items[j]);
              var card = isSports ? makeSportsCard(norm) : makeHomePosterTile(norm);
              var cardNode = isSports ? card.el : card.tileEl;
              grid.appendChild(cardNode);
              if (animatePager && cardNode && cardNode.classList) {
                cardNode.classList.add("tv-card-enter");
                cardNode.style.animationDelay = Math.min(j, 8) * 15 + "ms";
              }
              line.push(card);
            }
            allRows.push(line);
          }
          gridHost.appendChild(grid);
        }

        // Bottom Pagination Dock
        var bottomPager = buildMobilePagerDock(page, totalPages, goToPage);
        if (bottomPager) {
          gridHost.appendChild(bottomPager.el);
          if (bottomPager.row.length > 0) allRows.push(bottomPager.row);
        }

        var targetRow = navFocus.row;
        var targetCol = navFocus.col;
        var pagerFocus = resolvePagerFocusTarget(
          topPagerRowIndex,
          topPager ? topPager.row : null,
          keepPagerId,
          firstGridRow,
          items.length > 0
        );
        if (pagerFocus) {
          targetRow = pagerFocus.row;
          targetCol = pagerFocus.col;
        }

        registerRows(allRows, targetRow, targetCol);
      })
      .catch(function () {
        if (token !== renderToken) return;
        gridHost.innerHTML = "";
        countSubEl.textContent = "0 titles";
        gridHost.appendChild(
          el("div", "tv-status", uiText("failedLoadKind", { kind: label.toLowerCase() }))
        );
        registerRows(initRows, navFocus.row, navFocus.col);
      });
  }

  // ---------- Unified Sports Page (/tv/sports & /tv/fixtures) ----------

  var TV_SPORT_PRIORITY = {
    basketball: 1,
    football: 2,
    "american football": 3,
    hockey: 4,
    fight: 5,
    baseball: 6,
    tennis: 7,
    "motor sports": 8,
    cricket: 9,
    rugby: 10,
    golf: 11,
    darts: 12,
    snooker: 13,
    "iptv live": 98,
    "24/7 streams": 99,
  };

  function renderFixtures(sportId, tournamentId, liveOnly, page, token, restoreRow, restoreCol, keepPagerId) {
    appEl.innerHTML = "";
    var activeSportId = sportId ? String(sportId) : "";
    var activeTournamentId = tournamentId ? String(tournamentId) : "";
    var spUi = catalogUiState.sports;
    var activeStatusTab = liveOnly ? "live" : (spUi.statusTab || "all");
    if (liveOnly) spUi.statusTab = "live";
    var pageSize = getSportsPageSize(getLowEndMode());

    var nav = buildTopNav("sports", "");
    appEl.appendChild(nav.header);
    var topRow = nav.topRow;
    var navFocus = getDefaultNavFocus("sports", restoreRow, restoreCol);

    function rerenderSports(targetRow, targetCol, nextPage) {
      renderFixtures(
        activeSportId,
        activeTournamentId,
        spUi.statusTab === "live",
        nextPage || page,
        ++renderToken,
        targetRow,
        targetCol
      );
    }

    // Header Row: Title + Match count subtitle (left) | Search + Grid/List Toggle (right)
    var heading = el("div", "tv-cat-heading tv-mobile-cat-heading");
    var titleStack = el("div", "tv-cat-title-stack");
    var titleRow = el("div", "tv-cat-title-inline");
    titleRow.appendChild(el("h1", "tv-page-title", uiText("sportsEntertainmentTitle")));
    var liveSummaryEl = el("span", "tv-fixtures-live-badge");
    liveSummaryEl.style.display = "none";
    titleRow.appendChild(liveSummaryEl);
    titleStack.appendChild(titleRow);
    var sportsCountSubEl = el("p", "tv-page-count-sub", uiText("loading"));
    titleStack.appendChild(sportsCountSubEl);
    heading.appendChild(titleStack);

    var headerActions = el("div", "tv-cat-header-actions");
    var btnFxSearch = makeIconButton("dark", ICONS.search, uiText("search"));
    btnFxSearch.classList.add("tv-btn-page-search");
    headerActions.appendChild(btnFxSearch);

    var viewToggle = buildViewToggleCapsule(spUi.viewMode, function (nextMode) {
      spUi.viewMode = nextMode;
      rerenderSports(1, nextMode === "grid" ? 1 : 2);
    });
    headerActions.appendChild(viewToggle.el);
    heading.appendChild(headerActions);

    var searchRow = [
      {
        el: btnFxSearch,
        title: uiText("searchTitleScope", { scope: uiText("sportsEntertainmentTitle") }),
        subtitle: uiText("searchWithinSub", { scope: uiText("sportsEntertainmentTitle") }),
        onActivate: function () {
          navigate({ path: "/tv/search", page: 1, scope: "fixtures", query: "" });
        },
      },
    ].concat(viewToggle.row);
    appEl.appendChild(heading);

    // Sport Filter Chips Row (matching MobileSportsView)
    var sportFilterBar = el("div", "tv-filter-row tv-mobile-genre-strip");
    appEl.appendChild(sportFilterBar);

    // Segmented Status Bar: All [N] | Live [N] | Upcoming [N]
    var statusBar = el("div", "tv-sports-status-bar");
    statusBar.setAttribute("role", "tablist");
    statusBar.setAttribute("aria-label", "Match status");
    appEl.appendChild(statusBar);

    var tourneyFilterBar = el("div", "tv-filter-row tv-filter-row-sub tv-mobile-genre-strip");
    tourneyFilterBar.style.display = "none";
    appEl.appendChild(tourneyFilterBar);

    var topPagerHost = el("div", "tv-pager-host-top");
    appEl.appendChild(topPagerHost);

    var gridHost = el("div", "");
    gridHost.appendChild(makeFixtureGridSkeleton(pageSize));
    appEl.appendChild(gridHost);

    function buildStatusRow(counts) {
      statusBar.innerHTML = "";
      var row = [];
      [
        { id: "all", label: uiText("all"), count: counts.all },
        { id: "live", label: "Live", count: counts.live },
        { id: "upcoming", label: uiText("upcoming"), count: counts.upcoming },
      ].forEach(function (tab, ti) {
        var active = activeStatusTab === tab.id;
        var btn = el("button", "tv-sports-status-tab" + (active ? " tv-sports-status-tab-active" : ""));
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", active ? "true" : "false");
        btn.innerHTML =
          (tab.id === "live" ? '<span class="tv-status-live-dot"></span>' : "") +
          "<span>" + escapeHtml(tab.label) + "</span>" +
          '<span class="tv-status-count' +
          (tab.id === "live" && active ? " tv-status-count-live" : active ? " tv-status-count-active" : "") +
          '">' + tab.count + "</span>";
        statusBar.appendChild(btn);
        row.push({
          el: btn,
          title: tab.label + " (" + tab.count + ")",
          subtitle: "Show " + tab.label.toLowerCase() + " matches",
          onActivate: function () {
            if (activeStatusTab === tab.id) return;
            spUi.statusTab = tab.id;
            navigate(
              {
                path: "/tv/sports",
                page: 1,
                sport: activeSportId,
                tournament: activeTournamentId,
                live: tab.id === "live",
                scope: "",
                query: "",
                genre: "All",
              },
              { focusRow: 3, focusCol: ti }
            );
          },
        });
      });
      return row;
    }

    function buildSportFilterRow(sportsList, totalLiveCount) {
      sportFilterBar.innerHTML = "";
      var row = [];

      var allBtn = el("button", "tv-genre-pill" + (!activeSportId ? " tv-genre-pill-active" : ""));
      allBtn.type = "button";
      allBtn.innerHTML =
        "<span>" + escapeHtml(uiText("all")) + "</span>" +
        (totalLiveCount > 0 ? '<span class="tv-genre-pill-count">' + totalLiveCount + "</span>" : "");
      sportFilterBar.appendChild(allBtn);
      row.push({
        el: allBtn,
        title: uiText("tabSports") + " — " + uiText("all"),
        subtitle: uiText("showAllFixturesSub"),
        onActivate: function () {
          if (!activeSportId && !activeTournamentId && spUi.statusTab === "all") return;
          spUi.statusTab = "all";
          navigate(
            {
              path: "/tv/sports",
              page: 1,
              sport: "",
              tournament: "",
              live: false,
              scope: "",
              query: "",
              genre: "All",
            },
            { focusRow: 2, focusCol: 0 }
          );
        },
      });

      sportsList.forEach(function (sp, idx) {
        var spIdStr = String(sp.id);
        var spLive = sp.cs && typeof sp.cs.live === "number" ? sp.cs.live : 0;
        var pill = el("button", "tv-genre-pill" + (activeSportId === spIdStr ? " tv-genre-pill-active" : ""));
        pill.type = "button";
        pill.innerHTML =
          "<span>" + escapeHtml(sp.name) + "</span>" +
          (spLive > 0 ? '<span class="tv-genre-pill-count">' + spLive + "</span>" : "");
        sportFilterBar.appendChild(pill);
        row.push({
          el: pill,
          title: uiText("sportFixturesTitle", { sport: sp.name }),
          subtitle:
            spLive > 0
              ? uiText("sportLiveSub", { count: spLive, sport: sp.name })
              : uiText("sportBrowseSub", { sport: sp.name }),
          onActivate: function () {
            if (activeSportId === spIdStr && !activeTournamentId && spUi.statusTab === "all") return;
            spUi.statusTab = "all";
            navigate(
              {
                path: "/tv/sports",
                page: 1,
                sport: spIdStr,
                tournament: "",
                live: false,
                scope: "",
                query: "",
                genre: "All",
              },
              { focusRow: 2, focusCol: idx + 1 }
            );
          },
        });
      });

      row._resetColOnEnter = true;
      row._resetColOnLeaveDown = true;
      return row;
    }

    function buildTournamentFilterRow(sportObj) {
      tourneyFilterBar.innerHTML = "";
      if (!sportObj || !Array.isArray(sportObj.tournaments) || sportObj.tournaments.length <= 1) {
        tourneyFilterBar.style.display = "none";
        return [];
      }

      var sortedT = sportObj.tournaments.slice().sort(function (a, b) {
        var aLive = a.cs && a.cs.live ? a.cs.live : 0;
        var bLive = b.cs && b.cs.live ? b.cs.live : 0;
        if (aLive !== bLive) return bLive - aLive;
        return (b.priority || 0) - (a.priority || 0);
      }).slice(0, 12);

      tourneyFilterBar.style.display = "flex";
      var row = [];

      var allBtn = el(
        "button",
        "tv-genre-pill tv-genre-pill-sm" + (!activeTournamentId ? " tv-genre-pill-active" : ""),
        uiText("allLeagues")
      );
      allBtn.type = "button";
      tourneyFilterBar.appendChild(allBtn);
      row.push({
        el: allBtn,
        title: uiText("allLeaguesTitle", { sport: sportObj.name }),
        subtitle: uiText("showAllCompetitions", { sport: sportObj.name }),
        onActivate: function () {
          if (!activeTournamentId) return;
          navigate(
            {
              path: "/tv/sports",
              page: 1,
              sport: activeSportId,
              tournament: "",
              live: spUi.statusTab === "live",
              scope: "",
              query: "",
              genre: "All",
            },
            { focusRow: 4, focusCol: 0 }
          );
        },
      });

      sortedT.forEach(function (t, idx) {
        var tIdStr = String(t.id);
        var tLive = t.cs && typeof t.cs.live === "number" ? t.cs.live : 0;
        var pill = el(
          "button",
          "tv-genre-pill tv-genre-pill-sm" + (activeTournamentId === tIdStr ? " tv-genre-pill-active" : "")
        );
        pill.type = "button";
        pill.innerHTML =
          "<span>" + escapeHtml(t.name) + "</span>" +
          (tLive > 0 ? '<span class="tv-genre-pill-count">' + tLive + "</span>" : "");
        tourneyFilterBar.appendChild(pill);
        row.push({
          el: pill,
          title: t.name,
          subtitle:
            tLive > 0
              ? uiText("liveNowSubShort", { count: tLive })
              : uiText("filterBy", { label: t.name }),
          onActivate: function () {
            if (activeTournamentId === tIdStr) return;
            navigate(
              {
                path: "/tv/sports",
                page: 1,
                sport: activeSportId,
                tournament: tIdStr,
                live: spUi.statusTab === "live",
                scope: "",
                query: "",
                genre: "All",
              },
              { focusRow: 4, focusCol: idx + 1 }
            );
          },
        });
      });

      row._resetColOnEnter = true;
      row._resetColOnLeaveDown = true;
      return row;
    }

    var initialSportRow = buildSportFilterRow([], 0);
    var initialStatusRow = buildStatusRow({ live: 0, upcoming: 0, all: 0 });
    registerRows([topRow, searchRow, initialSportRow, initialStatusRow], navFocus.row, navFocus.col);

    function buildDerivedSportsList(allMatches) {
      var bySport = {};
      var list = [];
      allMatches.forEach(function (m) {
        if (!m || typeof m.sport_id !== "number") return;
        var sKey = String(m.sport_id);
        var sp = bySport[sKey];
        if (!sp) {
          sp = {
            id: m.sport_id,
            name: m.sport_name || cache.fixtureSportNames[sKey] || "Sports",
            cs: { live: 0, not_started: 0 },
            tournaments: [],
            _tMap: {},
          };
          bySport[sKey] = sp;
          list.push(sp);
        }
        var isLive = Boolean(m.is_live);
        if (isLive) sp.cs.live += 1;
        else sp.cs.not_started += 1;

        if (typeof m.tournament_id === "number") {
          var tKey = String(m.tournament_id);
          var tObj = sp._tMap[tKey];
          if (!tObj) {
            tObj = {
              id: m.tournament_id,
              name: m.tournament_name || cache.fixtureTournamentNames[tKey] || sp.name,
              cs: { live: 0, not_started: 0 },
            };
            sp._tMap[tKey] = tObj;
            sp.tournaments.push(tObj);
          }
          if (isLive) tObj.cs.live += 1;
          else tObj.cs.not_started += 1;
        }
      });

      list.sort(function (a, b) {
        var pa = TV_SPORT_PRIORITY[String(a.name || "").trim().toLowerCase()] || 50;
        var pb = TV_SPORT_PRIORITY[String(b.name || "").trim().toLowerCase()] || 50;
        if (pa !== pb) return pa - pb;
        if (b.cs.live !== a.cs.live) return b.cs.live - a.cs.live;
        return b.cs.not_started - a.cs.not_started;
      });
      list.forEach(function (sp) {
        sp.tournaments.sort(function (a, b) {
          if (b.cs.live !== a.cs.live) return b.cs.live - a.cs.live;
          return b.cs.not_started - a.cs.not_started;
        });
      });
      return list;
    }

    fetchFixturesMatches("", "")
      .catch(function () { return []; })
      .then(function (allMatches) {
        if (token !== renderToken) return;
        var matchesPool = Array.isArray(allMatches) ? allMatches : [];
        var sportsList = buildDerivedSportsList(matchesPool);

        var scopedMatches = matchesPool.filter(function (m) {
          if (!m) return false;
          if (!activeSportId && String(m.sport_name || "").toLowerCase() === "iptv live") {
            return false;
          }
          if (activeSportId && String(m.sport_id) !== activeSportId) return false;
          if (activeTournamentId && String(m.tournament_id) !== activeTournamentId) return false;
          return true;
        });

        var liveCount = scopedMatches.filter(function (m) {
          return Boolean(m && m.is_live);
        }).length;
        var upcomingCount = scopedMatches.length - liveCount;

        sportsCountSubEl.textContent = liveCount.toLocaleString() + " live";

        if (liveCount > 0) {
          liveSummaryEl.style.display = "inline-flex";
          liveSummaryEl.innerHTML =
            '<span class="tv-fixtures-live-dot"></span><span>' +
            escapeHtml(uiText("liveNowCount", { count: liveCount })) +
            "</span>";
        } else {
          liveSummaryEl.style.display = "none";
        }

        var filtered = dedupeCatalogItems(
          activeStatusTab === "live"
            ? scopedMatches.filter(function (m) {
                return Boolean(m && m.is_live);
              })
            : activeStatusTab === "upcoming"
              ? scopedMatches.filter(function (m) {
                  return Boolean(m && !m.is_live);
                })
              : scopedMatches,
          "fixture"
        );

        var allTabLiveTotal = matchesPool.filter(function (m) {
          if (!m) return false;
          if (String(m.sport_name || "").toLowerCase() === "iptv live") return false;
          return Boolean(m.is_live);
        }).length;

        var sportRow = buildSportFilterRow(sportsList, allTabLiveTotal);
        var statusRow = buildStatusRow({ live: liveCount, upcoming: upcomingCount, all: scopedMatches.length });
        var activeSportObj = null;
        for (var si = 0; si < sportsList.length; si++) {
          if (String(sportsList[si].id) === activeSportId) {
            activeSportObj = sportsList[si];
            break;
          }
        }
        var tourneyRow = buildTournamentFilterRow(activeSportObj);

        var allRows = [topRow, searchRow, sportRow, statusRow];
        if (tourneyRow.length > 0) {
          allRows.push(tourneyRow);
        }

        var totalPages = computeTotalPages(filtered.length, pageSize);
        var safePage = clamp(page, 1, totalPages);
        var start = (safePage - 1) * pageSize;
        var pageItems = filtered.slice(start, start + pageSize);

        function goToSportsPage(nextPage, dir) {
          navigate(
            {
              path: "/tv/sports",
              page: nextPage,
              sport: activeSportId,
              tournament: activeTournamentId,
              live: activeStatusTab === "live",
              scope: "",
              query: "",
              genre: "All",
            },
            { keepPagerId: dir }
          );
        }

        topPagerHost.innerHTML = "";
        var topPager = buildMobilePagerDock(safePage, totalPages, goToSportsPage);
        var topPagerRowIndex = -1;
        if (topPager) {
          topPagerHost.appendChild(topPager.el);
          if (topPager.row.length > 0) {
            topPagerRowIndex = allRows.filter(function (r) {
              return r && r.length > 0;
            }).length;
            allRows.push(topPager.row);
          }
        }

        var firstGridRow = allRows.filter(function (r) {
          return r && r.length > 0;
        }).length;

        gridHost.innerHTML = "";
        if (pageItems.length === 0) {
          var emptyMsg = activeStatusTab === "live" ? uiText("noLiveFixtures") : uiText("noFixturesSelection");
          gridHost.appendChild(el("div", "tv-status", emptyMsg));
        } else if (spUi.viewMode === "list") {
          var listWrap = el("div", "tv-sports-list");
          for (var li = 0; li < pageItems.length; li++) {
            var rowItem = makeFixtureListRow(pageItems[li]);
            listWrap.appendChild(rowItem.el);
            allRows.push([rowItem]);
          }
          gridHost.appendChild(listWrap);
        } else {
          var grid = el("div", "tv-grid tv-grid-fixtures");
          var animateFxPager = Boolean(keepPagerId) && !getLowEndMode();
          if (animateFxPager) {
            grid.classList.add(keepPagerId === "next" ? "tv-enter-next" : "tv-enter-prev");
          }
          for (var i = 0; i < pageItems.length; i += 4) {
            var line = [];
            for (var j = i; j < Math.min(i + 4, pageItems.length); j++) {
              var card = makeFixtureCard(pageItems[j]);
              grid.appendChild(card.el);
              if (animateFxPager && card.el && card.el.classList) {
                card.el.classList.add("tv-card-enter");
                card.el.style.animationDelay = Math.min(j, 8) * 15 + "ms";
              }
              line.push(card);
            }
            allRows.push(line);
          }
          gridHost.appendChild(grid);
        }

        var bottomPager = buildMobilePagerDock(safePage, totalPages, goToSportsPage);
        if (bottomPager) {
          gridHost.appendChild(bottomPager.el);
          if (bottomPager.row.length > 0) allRows.push(bottomPager.row);
        }

        var targetRow = navFocus.row;
        var targetCol = navFocus.col;
        var pagerFocus = resolvePagerFocusTarget(
          topPagerRowIndex,
          topPager ? topPager.row : null,
          keepPagerId,
          firstGridRow,
          pageItems.length > 0
        );
        if (pagerFocus) {
          targetRow = pagerFocus.row;
          targetCol = pagerFocus.col;
        }

        registerRows(allRows, targetRow, targetCol);
      })
      .catch(function () {
        if (token !== renderToken) return;
        gridHost.innerHTML = "";
        sportsCountSubEl.textContent = "0 live";
        gridHost.appendChild(el("div", "tv-status", uiText("failedGlobalFixtures")));
        registerRows([topRow, searchRow, initialSportRow, initialStatusRow], navFocus.row, navFocus.col);
      });
  }

  // ---------- Saved Page (/tv/saved) ----------

  function renderSaved(token, restoreRow, restoreCol) {
    appEl.innerHTML = "";
    var saved = readSavedMovies();

    var nav = buildTopNav("saved", "");
    appEl.appendChild(nav.header);
    var topRow = nav.topRow;

    var heading = el("div", "tv-cat-heading");
    var titleEl = el("h1", "tv-page-title", uiText("tabSaved"));
    titleEl.appendChild(el("span", "tv-page-count", "(" + saved.length + ")"));
    heading.appendChild(titleEl);
    heading.appendChild(el("span", "tv-page-subtitle", uiText("yourSavedTitles")));
    appEl.appendChild(heading);

    var allRows = [topRow];

    if (saved.length === 0) {
      appEl.appendChild(el("div", "tv-status", uiText("noSavedYet")));
    } else {
      var grid = el("div", "tv-grid tv-grid-posters");
      for (var i = 0; i < saved.length; i += POSTER_GRID_COLS) {
        var line = [];
        for (var j = i; j < Math.min(i + POSTER_GRID_COLS, saved.length); j++) {
          var kind = saved[j]._tvKind || "movie";
          var card = makeHomePosterTile(normalizeItem(kind, saved[j]));
          grid.appendChild(card.tileEl);
          line.push(card);
        }
        allRows.push(line);
      }
      appEl.appendChild(grid);
    }

    if (token === renderToken) {
      // Fresh entry defaults to the Saved navbar tab, not the first saved card.
      var savedFocus = getDefaultNavFocus("saved", restoreRow, restoreCol);
      registerRows(allRows, savedFocus.row, savedFocus.col);
    }
  }

  // ---------- Search Page (/tv/search) ----------

  function dedupeNormalizedSearchItems(items) {
    var seenId = {};
    var seenTitleYear = {};
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || !item.raw) continue;
      var idKey = item.kind + ":" + String(item.raw.id || "");
      var normTitle = String(item.title || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
      var year = item.raw.year || 0;
      var tyKey = normTitle ? item.kind + ":" + normTitle + ":" + year : "";
      if (item.raw.id && seenId[idKey]) continue;
      if (tyKey && seenTitleYear[tyKey]) continue;
      if (item.raw.id) seenId[idKey] = true;
      if (tyKey) seenTitleYear[tyKey] = true;
      out.push(item);
    }
    return out;
  }

  function fetchSearchResults(query, scope, signal) {
    var trimmed = (query || "").trim();
    if (!trimmed) {
      if (scope === "movies") {
        return fetchHomeMovies().then(function (list) {
          return list.slice(0, 10).map(function (m) { return normalizeItem("movie", m); });
        });
      }
      if (scope === "series") {
        return fetchSeriesPage(1, 10).then(function (r) {
          return r.items.slice(0, 10).map(function (s) { return normalizeItem("series", s); });
        });
      }
      if (scope === "anime") {
        return fetchAnimePage(1, 10).then(function (r) {
          return r.items.slice(0, 10).map(function (a) { return normalizeItem("anime", a); });
        });
      }
      if (scope === "sports") {
        return fetchAllSports().then(function (all) {
          return all.slice(0, 10).map(function (ev) { return normalizeItem("sports", ev); });
        });
      }
      if (scope === "fixtures") {
        return Promise.all([
          fetchFixturesSidebar().catch(function () { return []; }),
          fetchFixturesMatches("", "").catch(function () { return []; }),
        ]).then(function (pair) {
          return pair[1].slice(0, 10).map(function (fx) { return normalizeItem("fixture", fx); });
        });
      }
      return Promise.all([
        fetchHomeMovies().then(function (list) { return { items: list }; }).catch(function () { return { items: [] }; }),
        fetchSeriesPage(1, 6).catch(function () { return { items: [] }; }),
        fetchAnimePage(1, 6).catch(function () { return { items: [] }; }),
        fetchAllSports().catch(function () { return []; }),
      ]).then(function (res) {
        var out = [];
        res[0].items.slice(0, 6).forEach(function (m) { out.push(normalizeItem("movie", m)); });
        res[1].items.slice(0, 6).forEach(function (s) { out.push(normalizeItem("series", s)); });
        res[2].items.slice(0, 6).forEach(function (a) { out.push(normalizeItem("anime", a)); });
        res[3].slice(0, 6).forEach(function (ev) { out.push(normalizeItem("sports", ev)); });
        return out;
      });
    }

    var qEnc = encodeURIComponent(trimmed);
    var qLower = trimmed.toLowerCase();

    function searchSports() {
      return fetchAllSports()
        .then(function (all) {
          return all
            .filter(function (ev) {
              var hay = [ev.title, ev.home, ev.away, ev.league].join(" ").toLowerCase();
              return hay.indexOf(qLower) !== -1;
            })
            .slice(0, SEARCH_MAX_RESULTS)
            .map(function (ev) { return normalizeItem("sports", ev); });
        })
        .catch(function () { return []; });
    }

    // Reuse the main website's exact search endpoints:
    // Movies -> /api/search?q=... (TMDB + availability filter + YTS/Cinemeta fallback)
    // Series -> /api/series?q=... (TMDB TV excl. anime + TVMaze fallback)
    // Anime  -> /api/anime?q=...  (AniList SEARCH_MATCH + POPULARITY_DESC)
    function searchMovies() {
      return fetchJsonWithMeta("/api/search?q=" + qEnc, signal)
        .then(function (r) {
          var list = Array.isArray(r.data) ? r.data : [];
          return dedupeNormalizedSearchItems(
            list.map(function (m) { return normalizeItem("movie", m); })
          ).slice(0, SEARCH_MAX_RESULTS);
        })
        .catch(function (err) {
          if (err && err.status === 404) return [];
          throw err;
        });
    }

    function searchSeries() {
      return fetchJsonWithMeta("/api/series?q=" + qEnc + "&limit=" + SEARCH_MAX_RESULTS, signal)
        .then(function (r) {
          var list = Array.isArray(r.data) ? r.data : [];
          return dedupeNormalizedSearchItems(
            list.map(function (s) { return normalizeItem("series", s); })
          ).slice(0, SEARCH_MAX_RESULTS);
        });
    }

    function searchAnime() {
      return fetchJsonWithMeta("/api/anime?q=" + qEnc + "&limit=" + SEARCH_MAX_RESULTS, signal)
        .then(function (r) {
          var list = Array.isArray(r.data) ? r.data : [];
          return dedupeNormalizedSearchItems(
            list.map(function (a) { return normalizeItem("anime", a); })
          ).slice(0, SEARCH_MAX_RESULTS);
        });
    }

    function searchFixtures() {
      return Promise.all([
        fetchFixturesSidebar().catch(function () { return []; }),
        fetchFixturesMatches("", "").catch(function () { return []; }),
      ])
        .then(function (pair) {
          return pair[1]
            .filter(function (fx) {
              var sName = fx.sport_name || cache.fixtureSportNames[String(fx.sport_id)] || "";
              var tName = fx.tournament_name || cache.fixtureTournamentNames[String(fx.tournament_id)] || "";
              var hName = (fx.home && fx.home.name) || "";
              var aName = (fx.away && fx.away.name) || "";
              var hay = [fx.name, hName, aName, sName, tName].join(" ").toLowerCase();
              return hay.indexOf(qLower) !== -1;
            })
            .slice(0, SEARCH_MAX_RESULTS)
            .map(function (fx) { return normalizeItem("fixture", fx); });
        })
        .catch(function () { return []; });
    }

    if (scope === "movies") return searchMovies();
    if (scope === "series") return searchSeries();
    if (scope === "anime") return searchAnime();
    if (scope === "sports") {
      return Promise.all([searchSports(), searchFixtures()]).then(function (pair) {
        return pair[0].concat(pair[1]).slice(0, SEARCH_MAX_RESULTS);
      });
    }
    if (scope === "fixtures") return searchFixtures();

    return Promise.all([
      searchMovies().then(
        function (items) { return { ok: true, items: items }; },
        function (err) {
          if (err && err.name === "AbortError") throw err;
          return { ok: false, items: [] };
        }
      ),
      searchSeries().then(
        function (items) { return { ok: true, items: items }; },
        function (err) {
          if (err && err.name === "AbortError") throw err;
          return { ok: false, items: [] };
        }
      ),
      searchAnime().then(
        function (items) { return { ok: true, items: items }; },
        function (err) {
          if (err && err.name === "AbortError") throw err;
          return { ok: false, items: [] };
        }
      ),
      searchSports(),
      searchFixtures(),
    ]).then(function (res) {
      if (!res[0].ok && !res[1].ok && !res[2].ok) {
        throw new Error("Search unavailable");
      }
      return res[0].items
        .slice(0, 10)
        .concat(res[1].items.slice(0, 10))
        .concat(res[2].items.slice(0, 10))
        .concat(res[3].slice(0, 6))
        .concat(res[4].slice(0, 6));
    });
  }

  function renderSearch(scope, initialQuery, token, restoreRow, restoreCol) {
    appEl.innerHTML = "";
    var query = initialQuery || "";
    var scopeLabelKeys = {
      movies: "tabMovies",
      series: "tabSeries",
      anime: "tabAnime",
      sports: "tabSports",
      fixtures: "globalFixturesTitle",
    };
    var scopeHint = scope
      ? uiText("typeToSearchScope", {
          scope: scopeLabelKeys[scope] ? uiText(scopeLabelKeys[scope]) : scope,
        })
      : uiText("typeToSearch");

    var bgHost = el("div", "");
    appEl.appendChild(bgHost);

    var header = el("header", "tv-header");
    var left = el("div", "tv-header-left");
    var btnBack = makePillButton("dark", ICONS.back, uiText("back"));
    var display = el("div", "tv-search-display");
    left.appendChild(btnBack);
    left.appendChild(display);
    header.appendChild(left);

    var btnLang = makeUiLanguageButton();
    var searchActions = el("div", "tv-header-actions");
    searchActions.appendChild(btnLang);
    header.appendChild(searchActions);
    appEl.appendChild(header);

    var topRow = [
      { el: btnBack, title: uiText("back"), subtitle: uiText("returnPrev"), onActivate: goBack },
      makeUiLanguageFocusItem(btnLang),
    ];

    function updateDisplay() {
      if (!query) {
        display.innerHTML = '<span class="tv-search-placeholder">' + escapeHtml(scopeHint) + "</span>";
      } else {
        display.innerHTML = escapeHtml(query) + '<span class="tv-search-cursor"></span>';
      }
      currentRoute.query = query;
      try {
        window.history.replaceState({ tvRoute: currentRoute }, "", routeToUrl(currentRoute));
      } catch (e) {
        // Ignore
      }
    }

    var kb = el("section", "tv-keyboard");
    kb.setAttribute("aria-label", uiText("onScreenKeyboard"));

    var kbRowsDef = [
      "ABCDEFGHIJKLM".split(""),
      "NOPQRSTUVWXYZ".split(""),
      "0123456789".split(""),
      ["Space", "Delete", "Clear"],
    ];

    var kbFocusRows = [];
    var resultsContainer = el("div", "");
    var resultsFocusRows = [];

    function rebuildSearchRows(keepRow, keepCol) {
      var rows = [topRow].concat(kbFocusRows).concat(resultsFocusRows);
      registerRows(rows, keepRow, keepCol);
    }

    function makeSearchResultCard(norm) {
      return norm.kind === "sports"
        ? makeSportsCard(norm)
        : norm.kind === "fixture"
          ? makeFixtureCard(norm.raw)
          : makeMediaCard(norm, "tv-card-wide", true);
    }

    var searchRequestSeq = 0;
    var activeSearchController = null;

    function runSearch(immediate, targetRow, targetCol) {
      if (searchTimer) clearTimeout(searchTimer);
      if (activeSearchController) {
        try {
          activeSearchController.abort();
        } catch (e) {
          // Ignore
        }
        activeSearchController = null;
      }
      var myQuery = query;
      var trimmedQuery = myQuery.trim();
      var reqSeq = ++searchRequestSeq;

      var exec = function () {
        if (token !== renderToken || reqSeq !== searchRequestSeq) return;
        resultsContainer.innerHTML = "";

        if (trimmedQuery.length > 0 && trimmedQuery.length < SEARCH_MIN_CHARS) {
          resultsFocusRows = [];
          var hintSec = el("section", "tv-section");
          hintSec.appendChild(el("h2", "tv-row-title", uiText("searchMinChars")));
          resultsContainer.appendChild(hintSec);
          rebuildSearchRows(
            typeof targetRow === "number" ? targetRow : focusRow,
            typeof targetCol === "number" ? targetCol : focusCol
          );
          return;
        }

        var loadingSec = el("section", "tv-section");
        loadingSec.appendChild(
          el("h2", "tv-row-title", trimmedQuery ? uiText("searching") : uiText("popular"))
        );
        var loadingTrack = el("div", "tv-row-track");
        fillRowSkeleton(loadingTrack, 5, "wide");
        loadingSec.appendChild(loadingTrack);
        resultsContainer.appendChild(loadingSec);

        var signal = null;
        if (typeof AbortController !== "undefined") {
          activeSearchController = new AbortController();
          signal = activeSearchController.signal;
        }

        fetchSearchResults(myQuery, scope, signal)
          .then(function (items) {
            if (token !== renderToken || reqSeq !== searchRequestSeq || query !== myQuery) return;
            resultsContainer.innerHTML = "";
            resultsFocusRows = [];

            if (!scope) {
              var grouped = groupGlobalSearchResults(items);
              if (grouped.length === 0) {
                var emptySec = el("section", "tv-section");
                emptySec.appendChild(
                  el(
                    "h2",
                    "tv-row-title",
                    trimmedQuery
                      ? uiText("noResultsFor", { query: trimmedQuery })
                      : uiText("popular")
                  )
                );
                resultsContainer.appendChild(emptySec);
              } else {
                grouped.forEach(function (grp) {
                  var sec = el("section", "tv-section");
                  var secTitle = uiText(grp.labelKey) + " (" + grp.items.length + ")";
                  sec.appendChild(el("h2", "tv-row-title", secTitle));
                  var track = el("div", "tv-row-track");
                  var rowItems = [];
                  grp.items.forEach(function (norm) {
                    var card = makeSearchResultCard(norm);
                    track.appendChild(card.el);
                    rowItems.push(card);
                  });
                  rowItems._resetColOnEnter = true;
                  sec.appendChild(track);
                  resultsContainer.appendChild(sec);
                  resultsFocusRows.push(rowItems);
                });
              }
            } else {
              var sec = el("section", "tv-section");
              var headingText = !trimmedQuery
                ? uiText("popular")
                : items.length === 0
                  ? uiText("noResultsFor", { query: trimmedQuery })
                  : uiText("resultsCount", { count: items.length });
              sec.appendChild(el("h2", "tv-row-title", headingText));
              var track = el("div", "tv-row-track");
              var rowItems = [];
              items.forEach(function (norm) {
                var card = makeSearchResultCard(norm);
                track.appendChild(card.el);
                rowItems.push(card);
              });
              sec.appendChild(track);
              resultsContainer.appendChild(sec);
              if (rowItems.length > 0) {
                rowItems._resetColOnEnter = true;
                resultsFocusRows.push(rowItems);
              }
            }

            var nextRow = typeof targetRow === "number" ? targetRow : focusRow;
            var nextCol = typeof targetCol === "number" ? targetCol : focusCol;
            var maxRowIndex = kbFocusRows.length + resultsFocusRows.length;
            if (nextRow > maxRowIndex) {
              nextRow = kbFocusRows.length;
              nextCol = 0;
            }
            rebuildSearchRows(nextRow, nextCol);
          })
          .catch(function (err) {
            if (err && err.name === "AbortError") return;
            if (token !== renderToken || reqSeq !== searchRequestSeq || query !== myQuery) return;
            resultsContainer.innerHTML = "";
            resultsFocusRows = [];
            var errSec = el("section", "tv-section");
            errSec.appendChild(el("h2", "tv-row-title", uiText("searchError")));
            resultsContainer.appendChild(errSec);
            rebuildSearchRows(
              typeof targetRow === "number" ? targetRow : focusRow,
              typeof targetCol === "number" ? targetCol : focusCol
            );
          });
      };

      if (immediate) {
        exec();
      } else {
        searchTimer = setTimeout(exec, SEARCH_DEBOUNCE_MS);
      }
    }

    function onKeyPress(label) {
      if (label === "Space") {
        if (query.length > 0 && query.charAt(query.length - 1) !== " ") {
          query += " ";
        }
      } else if (label === "Delete") {
        query = query.slice(0, -1);
      } else if (label === "Clear") {
        query = "";
      } else {
        if (query.length < 40) query += label;
      }
      updateDisplay();
      runSearch(false);
    }

    kbRowsDef.forEach(function (keys) {
      var rowEl = el("div", "tv-kb-row");
      var fRow = [];
      keys.forEach(function (k) {
        var isWide = k.length > 1;
        var keyLabel = !isWide
          ? k
          : k === "Space"
            ? uiText("keySpace")
            : k === "Delete"
              ? uiText("keyDelete")
              : k === "Clear"
                ? uiText("keyClear")
                : k;
        var keyBtn = el("button", "tv-key" + (isWide ? " tv-key-wide" : ""), keyLabel);
        keyBtn.type = "button";
        rowEl.appendChild(keyBtn);
        fRow.push({
          el: keyBtn,
          title: isWide ? keyLabel : uiText("typeKey", { key: k }),
          subtitle: query ? uiText("queryLabel", { query: query }) : scopeHint,
          onActivate: function () {
            onKeyPress(k);
          },
        });
      });
      kb.appendChild(rowEl);
      kbFocusRows.push(fRow);
    });

    appEl.appendChild(kb);
    appEl.appendChild(resultsContainer);

    currentRoute._handleChar = function (ch) {
      onKeyPress(ch);
    };
    currentRoute._hasQuery = function () {
      return query.length > 0;
    };

    updateDisplay();
    // Honor an explicit restore to row 0 (e.g. language toggle in the header).
    var initialRow = typeof restoreRow === "number" ? restoreRow : 1;
    var initialCol = typeof restoreCol === "number" ? restoreCol : 0;
    rebuildSearchRows(initialRow, initialCol);
    runSearch(true, initialRow, initialCol);
  }

  // ---------- TV Detail / Preview Page (/tv/watch/:type/:id) ----------

  function renderDetail(kind, id, token, restoreRow, restoreCol) {
    document.body.classList.add("tv-detail-mode");
    document.body.classList.toggle("tv-detail-episodic", kind === "series" || kind === "anime");
    appEl.innerHTML = "";

    var preview = cache.itemPreview[kind + ":" + id] || null;
    var isSports = kind === "sports";
    var isFixture = kind === "fixture";

    var bgHost = el("div", "");
    appEl.appendChild(bgHost);

    var header = el("header", "tv-header" + (isFixture ? " tv-header-fixture-preview" : ""));
    var btnBack = isFixture
      ? el("button", "tv-fx-back-btn")
      : makePillButton("dark", ICONS.back, uiText("back"));
    if (isFixture) {
      btnBack.type = "button";
      btnBack.innerHTML = ICONS.back + "<span>" + escapeHtml(uiText("back")) + "</span>";
      header.appendChild(btnBack);
    } else {
      var left = el("div", "tv-header-left");
      left.appendChild(btnBack);
      header.appendChild(left);
    }

    var fixtureHeaderMeta = isFixture ? el("div", "tv-fx-header-meta") : null;
    if (fixtureHeaderMeta) {
      header.appendChild(fixtureHeaderMeta);
    }

    var topRow = [
      { el: btnBack, title: uiText("back"), subtitle: uiText("returnPrev"), onActivate: goBack },
    ];

    if (!isFixture) {
      var btnLang = makeUiLanguageButton();
      var actions = el("div", "tv-header-actions");
      actions.appendChild(btnLang);
      header.appendChild(actions);
      topRow.push(makeUiLanguageFocusItem(btnLang));
    }

    appEl.appendChild(header);

    var bodyHost = el("div", "tv-detail-body" + (isFixture ? " tv-detail-body-fixture" : ""));
    appEl.appendChild(bodyHost);

    var currentSavePayload = preview;
    var activeFixtureHls = null;

    function destroyInlineFixtureHls() {
      if (activeFixtureHls) {
        try {
          activeFixtureHls.destroy();
        } catch (e) {}
        activeFixtureHls = null;
      }
    }

    function resolveTvTeamHex(team, fallbackColor, seedOffset) {
      var palette = [
        "#0E6AA7",
        "#9B1B30",
        "#B8860B",
        "#147A53",
        "#5B21B6",
        "#0E7490",
        "#C2410C",
        "#2E54C8",
      ];
      var raw = String((team && team.color) || fallbackColor || "").replace(/^#/, "").trim();
      if (/^[0-9a-fA-F]{6}$/.test(raw)) return "#" + raw;
      var name = String((team && team.name) || "").trim();
      var hash = 0;
      for (var ci = 0; ci < name.length; ci++) {
        hash = (hash * 31 + name.charCodeAt(ci)) | 0;
      }
      return palette[(Math.abs(hash) + (seedOffset || 0)) % palette.length];
    }

    function getTvTeamCode(team) {
      var code = team && team.code ? String(team.code).trim() : "";
      if (code && code.length <= 5) return code.toUpperCase();
      return getTeamInitials((team && team.name) || "");
    }

    function drawDetail(payload) {
      if (token !== renderToken) return;
      destroyInlineFixtureHls();
      bodyHost.innerHTML = "";

      if (isFixture) {
        var fx = payload || preview || { id: id, home: { name: "Home" }, away: { name: "Away" }, is_live: false };
        var homeName = (fx.home && fx.home.name) || "Home";
        var awayName = (fx.away && fx.away.name) || "Away";
        var fxTitle =
          homeName && awayName && homeName !== "Home" && awayName !== "Away"
            ? homeName + " vs " + awayName
            : fx.name || (homeName + " vs " + awayName);
        var fxSport = fx.sport_name || cache.fixtureSportNames[String(fx.sport_id)] || "Global Sports";
        var fxTourney = fx.tournament_name || cache.fixtureTournamentNames[String(fx.tournament_id)] || "";
        var fxLeagueLabel = fxTourney || fxSport;
        var rawStreams = Array.isArray(fx.embed_streams) ? fx.embed_streams : [];
        var seenStreamUrls = {};
        var fxStreams = [];
        rawStreams.forEach(function (st, idx) {
          if (st && st.url && !seenStreamUrls[st.url]) {
            seenStreamUrls[st.url] = true;
            var baseLbl = st.label || ("DamiTV " + (idx + 1));
            fxStreams.push({
              label: baseLbl,
              url: st.url,
              quality: st.quality,
              provider: st.provider,
              is_hls: Boolean(st.is_hls || /\.m3u8(\?|$)/i.test(st.url)),
            });
          }
        });
        fxStreams = orderSportsMirrors(fxStreams, shouldPreferSdSports());

        // Header inline match title + LIVE/UPCOMING badge + league
        if (fixtureHeaderMeta) {
          fixtureHeaderMeta.innerHTML = "";
          fixtureHeaderMeta.appendChild(el("h1", "tv-fx-header-title", fxTitle));
          if (fx.is_live) {
            fixtureHeaderMeta.appendChild(el("span", "tv-fx-live-pill", uiText("liveBadge")));
          } else {
            fixtureHeaderMeta.appendChild(el("span", "tv-fx-upcoming-pill", uiText("upcomingBadge")));
          }
          if (fxLeagueLabel) {
            fixtureHeaderMeta.appendChild(el("span", "tv-fx-league-label", fxLeagueLabel));
          }
        }

        // Match-specific hero background image
        bgHost.innerHTML = "";
        var bgWrap = el("div", "tv-fx-preview-bg-wrap");
        var fxFallbackImg = getFixtureSportImage(fxSport, fxTourney, fxTitle);
        var fxBackdropImg =
          fx.poster && /^https?:\/\//i.test(fx.poster) ? fx.poster : fxFallbackImg;
        if (fxBackdropImg.indexOf("images.unsplash.com/") !== -1) {
          fxBackdropImg = fxBackdropImg.replace(/([?&])w=\d+/, "$1w=1280");
        }
        if (fxBackdropImg) {
          var bgImg = document.createElement("img");
          bgImg.className = "tv-fx-preview-bg-img";
          bgImg.src = fxBackdropImg;
          bgImg.alt = "";
          bgImg.decoding = "async";
          bgImg.onerror = function () {
            if (bgImg.src !== fxFallbackImg) {
              bgImg.src = fxFallbackImg;
            } else {
              bgImg.style.display = "none";
            }
          };
          bgWrap.appendChild(bgImg);
        }
        bgWrap.appendChild(el("div", "tv-fx-preview-bg-scrim"));
        bgHost.appendChild(bgWrap);

        // Inline player preview stage
        var activeStreamIdx = 0;
        var playerBox = el("div", "tv-fx-player-box");
        var playBtn = el("button", "tv-fx-player-preview-btn");
        playBtn.type = "button";
        playBtn.setAttribute("aria-label", uiText("watchLive") + " " + fxTitle);
        var playCircle = el("span", "tv-fx-play-circle");
        playCircle.innerHTML = ICONS.play;
        playBtn.appendChild(playCircle);
        if (!fx.is_live) {
          playBtn.appendChild(
            el("span", "tv-fx-player-status", formatFixtureStart(fx.start) || uiText("upcomingNotLiveYet"))
          );
        }
        playerBox.appendChild(playBtn);
        bodyHost.appendChild(playerBox);

        var serverBtnEls = [];

        function updateActiveServerStyles() {
          serverBtnEls.forEach(function (btnEl, idx) {
            if (idx === activeStreamIdx) {
              btnEl.classList.add("tv-fx-server-pill-active");
              btnEl.setAttribute("aria-pressed", "true");
            } else {
              btnEl.classList.remove("tv-fx-server-pill-active");
              btnEl.setAttribute("aria-pressed", "false");
            }
          });
        }

        function mountInlineStream(streamIndex) {
          destroyInlineFixtureHls();
          if (!fx.is_live) {
            playerBox.innerHTML = "";
            playerBox.appendChild(
              el("div", "tv-fx-player-status", uiText("upcomingNotLiveYet"))
            );
            return;
          }
          var stream = fxStreams[streamIndex] || fxStreams[0];
          if (!stream || !stream.url) {
            playerBox.innerHTML = "";
            playerBox.appendChild(
              el("div", "tv-fx-player-status", uiText("liveStreamNotYet"))
            );
            return;
          }
          activeStreamIdx = streamIndex;
          updateActiveServerStyles();
          playerBox.innerHTML = "";

          var isDirectVideo = /^[^?#]+\.(mp4|m3u8)(?:[?#]|$)/i.test(stream.url) || Boolean(stream.is_hls);
          if (isDirectVideo) {
            var video = document.createElement("video");
            video.className = "tv-fx-player-media";
            video.controls = true;
            video.autoplay = true;
            video.playsInline = true;
            playerBox.appendChild(video);

            var isHlsUrl = /\.m3u8(\?|$)/i.test(stream.url) || stream.is_hls;
            if (isHlsUrl && window.Hls && typeof window.Hls.isSupported === "function" && window.Hls.isSupported()) {
              var hls = new window.Hls({ enableWorker: true });
              hls.loadSource(stream.url);
              hls.attachMedia(video);
              hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
                video.play().catch(function () {});
              });
              activeFixtureHls = hls;
            } else {
              video.src = stream.url;
              video.play().catch(function () {});
            }
          } else {
            var iframe = document.createElement("iframe");
            iframe.className = "tv-fx-player-media";
            iframe.src = stream.url;
            iframe.title = fxTitle + " — " + stream.label;
            iframe.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
            iframe.allowFullscreen = true;
            iframe.referrerPolicy = "origin";
            playerBox.appendChild(iframe);
          }
        }

        // Server & Reload control row
        var controlsRow = el("div", "tv-fx-controls-row");
        var serversGroup = el("div", "tv-fx-servers-group");
        serversGroup.appendChild(el("span", "tv-fx-server-label", uiText("serverLabel")));

        var controlFocusRow = [];
        var visibleStreams = fxStreams.slice(0, 6);
        if (visibleStreams.length > 0) {
          visibleStreams.forEach(function (st, idx) {
            var shortLbl = formatShortSportsServerLabel(st.label || ("DamiTV " + (idx + 1)));
            var sBtn = el(
              "button",
              "tv-fx-server-pill" + (idx === activeStreamIdx ? " tv-fx-server-pill-active" : ""),
              shortLbl
            );
            sBtn.type = "button";
            sBtn.setAttribute("aria-pressed", idx === activeStreamIdx ? "true" : "false");
            serversGroup.appendChild(sBtn);
            serverBtnEls.push(sBtn);
            controlFocusRow.push({
              el: sBtn,
              title: shortLbl,
              subtitle: fxTitle,
              onActivate: function () {
                activeStreamIdx = idx;
                updateActiveServerStyles();
                if (!cache.fixturePreferredServer) cache.fixturePreferredServer = {};
                cache.fixturePreferredServer[String(id)] = idx;
                if (fx.is_live || fxStreams.length > 0) {
                  openPlayer("fixture", id, 0, 0);
                } else {
                  mountInlineStream(idx);
                }
              },
            });
          });
        } else {
          var noStreamBtn = el("button", "tv-fx-server-pill", uiText("liveStreamNotYet"));
          noStreamBtn.type = "button";
          noStreamBtn.disabled = true;
          serversGroup.appendChild(noStreamBtn);
        }

        var reloadBtn = el("button", "tv-fx-reload-btn");
        reloadBtn.type = "button";
        reloadBtn.innerHTML = ICONS.reload + "<span>" + escapeHtml(uiText("reload")) + "</span>";

        controlsRow.appendChild(serversGroup);
        controlsRow.appendChild(reloadBtn);
        bodyHost.appendChild(controlsRow);

        controlFocusRow.push({
          el: reloadBtn,
          title: uiText("reload"),
          subtitle: fxTitle,
          onActivate: function () {
            mountInlineStream(activeStreamIdx);
          },
        });

        // Related Matches horizontal split cards
        var moreFixtures = (cache.fixturesLastList || [])
          .filter(function (itemFx) {
            return itemFx && String(itemFx.id) !== String(id);
          })
          .sort(function (a, b) {
            if (Boolean(a.is_live) !== Boolean(b.is_live)) return a.is_live ? -1 : 1;
            var aSame = String(a.sport_id) === String(fx.sport_id) ? 1 : 0;
            var bSame = String(b.sport_id) === String(fx.sport_id) ? 1 : 0;
            if (aSame !== bSame) return bSame - aSame;
            return String(a.start || "").localeCompare(String(b.start || ""));
          })
          .slice(0, 8);

        var relatedFocusRow = [];
        if (moreFixtures.length > 0) {
          var relSection = el("section", "tv-fx-related-section");
          relSection.appendChild(el("div", "tv-fx-related-heading", uiText("relatedMatches")));
          var relTrack = el("div", "tv-fx-related-track");

          moreFixtures.forEach(function (otherFx) {
            var relHome = (otherFx.home && otherFx.home.name) || "";
            var relAway = (otherFx.away && otherFx.away.name) || "";
            var relTitle =
              relHome && relAway
                ? relHome + " vs " + relAway
                : otherFx.name || relHome || relAway || "Match";
            var relLeague =
              otherFx.tournament_name ||
              cache.fixtureTournamentNames[String(otherFx.tournament_id)] ||
              otherFx.sport_name ||
              cache.fixtureSportNames[String(otherFx.sport_id)] ||
              "";
            var homeCode = getTvTeamCode(otherFx.home);
            var awayCode = relAway ? getTvTeamCode(otherFx.away) : "";
            var homeHex = resolveTvTeamHex(otherFx.home, otherFx.home_color, Number(otherFx.id) || 0);
            var awayHex = resolveTvTeamHex(otherFx.away, otherFx.away_color, (Number(otherFx.id) || 0) + 3);
            var isRelUpcoming = isFixtureUpcoming(otherFx);

            var cardBtn = el("button", "tv-fx-related-card" + (isRelUpcoming ? " tv-card-disabled" : ""));
            cardBtn.type = "button";
            if (isRelUpcoming) {
              cardBtn.setAttribute("aria-disabled", "true");
            }

            var visual = el("div", "tv-fx-related-visual");
            visual.style.background =
              "linear-gradient(108deg, " +
              homeHex +
              " 0%, " +
              homeHex +
              " 49.5%, " +
              awayHex +
              " 50.5%, " +
              awayHex +
              " 100%)";
            visual.appendChild(el("div", "tv-fx-related-visual-scrim"));

            if (otherFx.is_live) {
              var liveTag = el("span", "tv-fx-related-live");
              liveTag.appendChild(el("span", "tv-fx-related-live-dot"));
              liveTag.appendChild(document.createTextNode(uiText("liveBadge")));
              visual.appendChild(liveTag);
            } else {
              visual.appendChild(el("span", "tv-fx-related-upcoming", uiText("upcomingBadge")));
            }

            var codes = el("div", "tv-fx-related-codes");
            codes.appendChild(el("span", "tv-fx-related-code", homeCode));
            if (awayCode) {
              codes.appendChild(el("span", "tv-fx-related-vs", "vs"));
              codes.appendChild(el("span", "tv-fx-related-code", awayCode));
            }
            visual.appendChild(codes);

            var meta = el("div", "tv-fx-related-meta");
            meta.appendChild(el("div", "tv-fx-related-title", relTitle));
            if (relLeague) {
              meta.appendChild(el("div", "tv-fx-related-league", relLeague));
            }

            cardBtn.appendChild(visual);
            cardBtn.appendChild(meta);
            relTrack.appendChild(cardBtn);

            relatedFocusRow.push({
              el: cardBtn,
              title: relTitle,
              subtitle: relLeague,
              onActivate: function () {
                if (isRelUpcoming) return;
                openDetail("fixture", otherFx);
              },
            });
          });

          relSection.appendChild(relTrack);
          bodyHost.appendChild(relSection);
        }

        var playRow = [
          {
            el: playBtn,
            title: fxTitle,
            subtitle: fx.is_live
              ? uiText("startLiveStreamCountSub", { count: fxStreams.length })
              : uiText("upcomingNotLiveYet"),
            onActivate: function () {
              if (!fx.is_live && fxStreams.length === 0) {
                mountInlineStream(activeStreamIdx);
                return;
              }
              if (!cache.fixturePreferredServer) cache.fixturePreferredServer = {};
              cache.fixturePreferredServer[String(id)] = activeStreamIdx;
              openPlayer("fixture", id, 0, 0);
            },
          },
        ];

        var fxRows = [topRow, playRow];
        if (controlFocusRow.length > 0) {
          fxRows.push(controlFocusRow);
        }
        if (relatedFocusRow.length > 0) {
          fxRows.push(relatedFocusRow);
        }

        registerRows(
          fxRows,
          typeof restoreRow === "number" ? restoreRow : 1,
          typeof restoreCol === "number" ? restoreCol : 0
        );
        return;
      }

      var item = null;
      var episodes = [];
      var seasons = [];
      var animeSeasons = [];
      var suggestions = [];
      var loadingMovieSuggestions = kind === "movie" && !payload;

      if (kind === "movie") {
        item = (payload && payload.movie) || preview || { id: id, title_english: uiText("kindMovie") };
        // Related & popularity-ranked suggestions from /api/movies/:id (TMDB recommendations + similar)
        suggestions =
          payload && Array.isArray(payload.suggestions)
            ? payload.suggestions
                .filter(function (s) { return s && String(s.id) !== String(id); })
                .slice(0, 5)
            : [];
        if (!loadingMovieSuggestions && suggestions.length < 5 && Array.isArray(cache.homeMovies)) {
          var seenSug = {};
          seenSug[String(id)] = true;
          suggestions.forEach(function (s) { seenSug[String(s.id)] = true; });
          for (var hm = 0; hm < cache.homeMovies.length && suggestions.length < 5; hm++) {
            var cand = cache.homeMovies[hm];
            if (cand && !seenSug[String(cand.id)]) {
              seenSug[String(cand.id)] = true;
              suggestions.push(cand);
            }
          }
        }
      } else if (kind === "series") {
        item = (payload && payload.show) || preview || { id: id, name: uiText("kindSeries") };
        episodes = payload && Array.isArray(payload.episodes) ? payload.episodes : [];
        seasons = payload && Array.isArray(payload.seasons) ? payload.seasons : [];
        if (seasons.length === 0 && episodes.length > 0) {
          var seenS = {};
          episodes.forEach(function (ep) {
            if (ep.season && !seenS[ep.season]) {
              seenS[ep.season] = true;
              seasons.push(ep.season);
            }
          });
          seasons.sort(function (a, b) { return a - b; });
        }
      } else if (kind === "anime") {
        item = (payload && payload.anime) || preview || { id: id, title: uiText("kindAnime") };
        episodes = payload && Array.isArray(payload.episodes) ? payload.episodes : [];
        if (episodes.length === 0 && item.episodes_count > 0) {
          var cap = Math.min(item.episodes_count, 100);
          for (var eIdx = 1; eIdx <= cap; eIdx++) {
            episodes.push({ number: eIdx, title: uiText("episodeNum", { number: eIdx }) });
          }
        }
        animeSeasons = payload && Array.isArray(payload.seasons) ? payload.seasons : [];
        seasons = [1];
      } else {
        item = payload || preview || { slug: id, title: "Live Sports", league: "SPORTS", status: "pre" };
        if (cache.sportsAll) {
          suggestions = cache.sportsAll.filter(function (ev) { return ev.slug !== id; }).slice(0, 6);
        }
      }

      currentSavePayload = item;

      var title =
        kind === "movie"
          ? item.title_english || item.title || uiText("untitled")
          : kind === "series"
            ? item.name || uiText("untitledSeries")
            : kind === "anime"
              ? item.title_english || item.title || uiText("untitledAnime")
              : item.title || (item.home + " vs " + item.away);

      var posterUrl =
        kind === "movie"
          ? toSmallPoster(item.large_cover_image || item.medium_cover_image || "")
          : kind === "series" || kind === "anime"
            ? toSmallPoster(item.poster || "")
            : "";

      // Pick a distinct landscape backdrop/screenshot so it never duplicates the poster.
      // For series/anime (e.g. TVMaze or AniList without bannerImage), fall back to a
      // widescreen episode still before falling back to item.backdrop / poster.
      var backdropUrl = pickDistinctBackdrop(item, kind, false);
      if (!backdropUrl && (kind === "series" || kind === "anime")) {
        var epBackdrop = "";
        if (episodes.length > 0) {
          var lwPreview = readLastWatched(kind, id);
          if (lwPreview) {
            for (var lwi = 0; lwi < episodes.length; lwi++) {
              var lwEp = episodes[lwi];
              if (
                lwEp &&
                (lwEp.number || lwi + 1) === lwPreview.episode &&
                (kind === "anime" || lwEp.season === lwPreview.season) &&
                (lwEp.image || lwEp.thumbnail)
              ) {
                epBackdrop = lwEp.image || lwEp.thumbnail;
                break;
              }
            }
          }
          if (!epBackdrop) {
            for (var ebi = 0; ebi < episodes.length; ebi++) {
              if (episodes[ebi] && (episodes[ebi].image || episodes[ebi].thumbnail)) {
                epBackdrop = episodes[ebi].image || episodes[ebi].thumbnail;
                break;
              }
            }
          }
        }
        backdropUrl = toHeroBackdrop(
          epBackdrop || item.backdrop || item.poster || "",
          false
        );
      }

      bgHost.innerHTML = "";
      var sportsLogo = isSports
        ? getSportsBackdropLogo([item.league, item.title].join(" "))
        : null;
      if (backdropUrl) {
        var isWideBanner = backdropUrl.indexOf("/banner/") !== -1;
        var bgImg = document.createElement("img");
        bgImg.className = "tv-detail-bg" + (isWideBanner ? " tv-detail-bg-banner" : "");
        bgImg.src = backdropUrl;
        bgImg.alt = "";
        bgImg.decoding = "async";
        bgImg.referrerPolicy = "no-referrer";
        bgImg.onerror = function () {
          bgImg.style.display = "none";
        };
        bgHost.appendChild(bgImg);
        bgHost.appendChild(el("div", "tv-detail-scrim" + (isWideBanner ? " tv-detail-scrim-banner" : "")));
      } else if (sportsLogo) {
        var sportBgImg = document.createElement("img");
        sportBgImg.className = "tv-detail-bg tv-detail-bg-logo";
        sportBgImg.src = sportsLogo.src;
        sportBgImg.alt = "";
        sportBgImg.decoding = "async";
        sportBgImg.onerror = function () {
          sportBgImg.style.display = "none";
        };
        bgHost.appendChild(sportBgImg);
        bgHost.appendChild(el("div", "tv-detail-scrim tv-detail-scrim-" + sportsLogo.theme));
      } else {
        bgHost.appendChild(el("div", "tv-detail-scrim"));
      }

      var synopsis =
        kind === "movie"
          ? stripHtml(item.description_full || item.summary || item.description_intro || "")
          : kind === "series"
            ? stripHtml(item.summary || "")
            : kind === "anime"
              ? stripHtml(item.synopsis || "")
              : [item.league ? item.league.toUpperCase() : "", item.venue || "", item.status_detail || ""]
                  .filter(Boolean)
                  .join(" · ");

      var genres = Array.isArray(item.genres) ? item.genres.join(" · ") : "";

      var badges = [];
      if (isSports) {
        if (item.league) badges.push({ text: String(item.league).toUpperCase(), cls: "tv-badge-accent" });
        badges.push({
          text: formatSportsTime(item),
          cls: item.status === "in" ? "tv-badge-live" : "",
        });
      } else {
        if (item.rating > 0) badges.push({ text: "★ " + Number(item.rating).toFixed(1), cls: "tv-badge-accent" });
        var detailExtraTorrents = [];
        if (kind === "series" && Array.isArray(episodes)) {
          episodes.forEach(function (ep) {
            if (ep && Array.isArray(ep.torrents)) {
              for (var et = 0; et < ep.torrents.length; et++) detailExtraTorrents.push(ep.torrents[et]);
            }
          });
        } else if (kind === "anime") {
          if (payload && Array.isArray(payload.allTorrents) && payload.allTorrents.length > 0) {
            detailExtraTorrents = payload.allTorrents;
          } else if (Array.isArray(episodes)) {
            episodes.forEach(function (ep) {
              if (ep && Array.isArray(ep.torrents)) {
                for (var at = 0; at < ep.torrents.length; at++) detailExtraTorrents.push(ep.torrents[at]);
              }
            });
          }
        }
        var quality = resolveTvDetailResolution(kind, item, preview, detailExtraTorrents);
        if (quality) {
          var qualityTip =
            quality.indexOf("/") !== -1
              ? "Torrent: " + quality.split("/")[0] + " / Embedded: " + quality.split("/")[1]
              : quality + " quality";
          badges.push({ text: quality, cls: "", title: qualityTip });
        }
        if (item.year) badges.push({ text: String(item.year), cls: "" });
        if (item.runtime) badges.push({ text: item.runtime + " min", cls: "" });
        else if (item.duration) badges.push({ text: String(item.duration), cls: "" });
      }

      var main = el("div", "tv-detail-main");
      var posterCol = el("div", "tv-detail-poster-col");
      var posterBox = el("div", "tv-detail-poster" + (isSports ? " tv-detail-poster-sports" : ""));

      if (isSports) {
        posterBox.appendChild(el("div", "tv-sports-league", item.league || "SPORTS"));
        posterBox.appendChild(
          el(
            "div",
            "tv-sports-time" + (item.status === "in" ? " tv-sports-time-live" : ""),
            formatSportsTime(item)
          )
        );
      } else if (posterUrl) {
        var img = document.createElement("img");
        img.className = "tv-poster-img";
        img.src = posterUrl;
        img.alt = title;
        img.onerror = function () {
          posterBox.innerHTML = "";
          posterBox.appendChild(el("div", "tv-poster-fallback", title));
        };
        posterBox.appendChild(img);
      } else {
        posterBox.appendChild(el("div", "tv-poster-fallback", title));
      }
      posterCol.appendChild(posterBox);
      main.appendChild(posterCol);

      var infoCol = el("div", "tv-detail-info");
      infoCol.appendChild(el("h1", "tv-detail-title", title));

      var badgeRow = el("div", "tv-detail-badges");
      badges.forEach(function (b) {
        var bEl = el("span", "tv-badge" + (b.cls ? " " + b.cls : ""), b.text);
        if (b.title) {
          bEl.title = b.title;
          bEl.setAttribute("aria-label", b.title);
        }
        badgeRow.appendChild(bEl);
      });
      infoCol.appendChild(badgeRow);

      if (synopsis) {
        infoCol.appendChild(el("p", "tv-detail-synopsis", synopsis));
      }
      if (genres) {
        infoCol.appendChild(el("div", "tv-detail-genres", genres));
      }

      var lastWatched = kind === "series" || kind === "anime" ? readLastWatched(kind, id) : null;
      var activeSeason =
        lastWatched && seasons.indexOf(lastWatched.season) !== -1
          ? lastWatched.season
          : seasons.length > 0
            ? seasons[0]
            : 1;
      var targetEpNum = lastWatched ? lastWatched.episode : 1;

      var isSportsUpcoming = isSports && isSportsEventUpcoming(item);
      var playRowEl = el("div", "tv-detail-play-row");
      var playLabel = isSports
        ? isSportsUpcoming
          ? uiText("upcomingBadge")
          : uiText("watchLive")
        : kind === "series" && lastWatched
          ? uiText("playSE", { season: activeSeason, episode: targetEpNum })
          : kind === "anime" && lastWatched
            ? uiText("playEpLabel", { episode: targetEpNum })
            : uiText("play");

      var btnPlay = makePillButton("primary", ICONS.play, playLabel);
      btnPlay.classList.add("tv-btn-play-big");
      if (isSportsUpcoming) {
        btnPlay.classList.add("tv-btn-disabled");
        btnPlay.setAttribute("aria-disabled", "true");
      }
      playRowEl.appendChild(btnPlay);

      var btnSave = null;
      if (!isSports && !isFixture) {
        var savedNow = isInSavedList(id);
        btnSave = makePillButton(
          "hero-save",
          savedNow ? ICONS.savedFilled : ICONS.saved,
          savedNow ? uiText("saved") : uiText("save")
        );
        btnSave.classList.add("tv-btn-play-big");
        btnSave.classList.toggle("tv-btn-saved-active", savedNow);
        playRowEl.appendChild(btnSave);
      }

      infoCol.appendChild(playRowEl);

      main.appendChild(infoCol);
      bodyHost.appendChild(main);

      var playFocusRow = [
        {
          el: btnPlay,
          title: title,
          subtitle: isSportsUpcoming
            ? uiText("upcomingNotLiveYet")
            : isSports
              ? uiText("startLiveStream")
              : uiText("startPlayback"),
          disabled: isSportsUpcoming,
          onActivate: isSportsUpcoming
            ? null
            : function () {
                if (kind === "series") {
                  openPlayer("series", id, activeSeason, targetEpNum);
                } else if (kind === "anime") {
                  openPlayer("anime", id, 1, targetEpNum);
                } else {
                  openPlayer(kind, id, 0, 0);
                }
              },
        },
      ];

      if (btnSave) {
        playFocusRow.push({
          el: btnSave,
          title: uiText("saveTitleFor", { title: title }),
          subtitle: uiText("addRemoveSaved"),
          onActivate: function () {
            if (!currentSavePayload) return;
            var copy = Object.assign({}, currentSavePayload, { _tvKind: kind });
            var nowSaved = toggleSavedItem(copy);
            btnSave.innerHTML =
              (nowSaved ? ICONS.savedFilled : ICONS.saved) +
              "<span>" + (nowSaved ? uiText("saved") : uiText("save")) + "</span>";
            btnSave.classList.toggle("tv-btn-saved-active", nowSaved);
          },
        });
      }

      var stripsHost = el("div", "tv-detail-strips");
      bodyHost.appendChild(stripsHost);

      var TV_SHORT_MONTHS = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
      ];

      function formatTvEpisodeAirDate(airdate) {
        if (!airdate) return "";
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(airdate).trim());
        if (!m) return String(airdate);
        var yr = parseInt(m[1], 10);
        var mo = parseInt(m[2], 10) - 1;
        var dy = parseInt(m[3], 10);
        if (mo < 0 || mo > 11 || dy < 1 || dy > 31) return String(airdate);
        return TV_SHORT_MONTHS[mo] + " " + dy + ", " + yr;
      }

      function padEpisodeTwo(num) {
        var s = String(num);
        return s.length < 2 ? "0" + s : s;
      }

      function resolveTvEpisodeDuration(ep) {
        if (kind === "series") {
          var mins =
            (ep && typeof ep.runtime === "number" && ep.runtime > 0 ? ep.runtime : 0) ||
            (item && typeof item.runtime === "number" && item.runtime > 0 ? item.runtime : 0);
          return mins > 0 ? mins + "m" : "";
        }
        if (kind === "anime" && item && item.duration) {
          var dm = /(\d+)\s*min/i.exec(String(item.duration));
          return dm ? dm[1] + "m" : "";
        }
        return "";
      }

      function normalizeTvThumbUrl(rawUrl) {
        if (!rawUrl) return "";
        if (rawUrl.indexOf("image.tmdb.org/t/p/") !== -1) {
          return rawUrl.replace(/\/t\/p\/(?:original|w\d+)\//, "/t/p/w300/");
        }
        return rawUrl;
      }

      function renderStrips(selectedSeason, focusTarget, selectedChunk) {
        stripsHost.innerHTML = "";
        var rows = [topRow, playFocusRow];

        if (kind === "series" || kind === "anime") {
          var EP_GRID_COLS = 2;
          var EP_CHUNK_SIZE = 24;
          var EP_CHUNK_THRESHOLD = 36;

          var seasonEps =
            kind === "series"
              ? episodes
                  .filter(function (ep) { return ep.season === selectedSeason; })
                  .slice()
                  .sort(function (a, b) { return (a.number || 0) - (b.number || 0); })
              : episodes.slice();

          function formatEpisodeCount(count) {
            return uiText(count === 1 ? "episodeCountOne" : "episodeCountMany", { count: count });
          }

          function formatSeasonCount(count) {
            return uiText(count === 1 ? "seasonCountOne" : "seasonCountMany", { count: count });
          }

          // Build normalized season picker options for both Series and Anime
          var seasonPickerItems = [];
          var currentSeasonLabel = uiText("seasonChip", { number: selectedSeason || 1 });

          if (kind === "anime") {
            var effectiveAnimeSeasons =
              animeSeasons.length > 0
                ? animeSeasons
                : [
                    {
                      id: id,
                      seasonNumber: 1,
                      title: title,
                      episodesCount: seasonEps.length,
                      isCurrent: true,
                    },
                  ];
            effectiveAnimeSeasons.forEach(function (sOpt, sIdx) {
              var isCurrentSeason = Boolean(sOpt.isCurrent) || String(sOpt.id) === String(id);
              var sNum = sOpt.seasonNumber || sIdx + 1;
              var sLabel = uiText("seasonChip", { number: sNum });
              var sCount =
                typeof sOpt.episodesCount === "number" && sOpt.episodesCount > 0
                  ? sOpt.episodesCount
                  : isCurrentSeason
                    ? seasonEps.length
                    : 0;
              var subParts = [];
              if (sOpt.title && sOpt.title !== sLabel) subParts.push(sOpt.title);
              if (sCount > 0) subParts.push(formatEpisodeCount(sCount));
              if (isCurrentSeason) currentSeasonLabel = sLabel;
              seasonPickerItems.push({
                label: sLabel,
                subtitle: subParts.join(" · "),
                active: isCurrentSeason,
                onSelect: function () {
                  if (isCurrentSeason) return;
                  navigate(
                    {
                      path: "/tv/watch/anime/" + encodeURIComponent(String(sOpt.id)),
                      mediaType: "anime",
                      mediaId: String(sOpt.id),
                    },
                    { replace: true, focusRow: 2, focusCol: 0 }
                  );
                },
              });
            });
          } else if (seasons.length > 0) {
            seasons.forEach(function (sNum) {
              var isActiveSeason = sNum === selectedSeason;
              var sLabel = uiText("seasonChip", { number: sNum });
              var sCount = episodes.filter(function (ep) { return ep.season === sNum; }).length;
              if (isActiveSeason) currentSeasonLabel = sLabel;
              seasonPickerItems.push({
                label: sLabel,
                subtitle: sCount > 0 ? formatEpisodeCount(sCount) : "",
                active: isActiveSeason,
                onSelect: function () {
                  activeSeason = sNum;
                  renderStrips(sNum, { row: 2, col: 0 }, 0);
                },
              });
            });
          }

          if (seasonEps.length === 0 && seasonPickerItems.length === 0) {
            registerRows(rows, 1, 0);
            return;
          }

          var panel = el("section", "tv-ep-panel");
          panel.setAttribute("aria-label", uiText("episodes"));

          // Header: Episodes + count pill on left, Season count pill + Season dropdown on right
          var header = el("div", "tv-ep-header");
          var headerLeft = el("div", "tv-ep-header-left");
          headerLeft.appendChild(el("h2", "tv-ep-heading", uiText("episodes")));
          if (seasonEps.length > 0) {
            headerLeft.appendChild(el("span", "tv-ep-pill", formatEpisodeCount(seasonEps.length)));
          }
          header.appendChild(headerLeft);

          if (seasonPickerItems.length > 0) {
            var headerRight = el("div", "tv-ep-header-right");
            headerRight.appendChild(el("span", "tv-ep-pill", formatSeasonCount(seasonPickerItems.length)));

            var dropdownBtn = el("button", "tv-season-dropdown-btn");
            dropdownBtn.type = "button";
            dropdownBtn.setAttribute("aria-haspopup", "listbox");
            dropdownBtn.setAttribute("aria-label", uiText("selectSeasonTitle"));
            dropdownBtn.appendChild(el("span", "tv-season-dropdown-label", currentSeasonLabel));
            var chevSpan = el("span", "tv-season-dropdown-chev");
            chevSpan.setAttribute("aria-hidden", "true");
            chevSpan.innerHTML =
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
            dropdownBtn.appendChild(chevSpan);
            headerRight.appendChild(dropdownBtn);
            header.appendChild(headerRight);

            rows.push([
              {
                el: dropdownBtn,
                title: currentSeasonLabel,
                subtitle: formatSeasonCount(seasonPickerItems.length),
                onActivate: function () {
                  openSeasonModal({ items: seasonPickerItems });
                },
              },
            ]);
          }

          panel.appendChild(header);

          // Determine active episode & optional range chunking for long catalogs (> 36 episodes)
          var activeEpGlobalIdx = -1;
          for (var ai = 0; ai < seasonEps.length; ai++) {
            var candNum = seasonEps[ai].number || ai + 1;
            if (
              lastWatched &&
              lastWatched.episode === candNum &&
              (kind === "anime" || lastWatched.season === selectedSeason)
            ) {
              activeEpGlobalIdx = ai;
              break;
            }
          }

          var useChunks = seasonEps.length > EP_CHUNK_THRESHOLD;
          var totalChunks = useChunks ? Math.ceil(seasonEps.length / EP_CHUNK_SIZE) : 1;
          var activeChunkIdx =
            typeof selectedChunk === "number" && selectedChunk >= 0 && selectedChunk < totalChunks
              ? selectedChunk
              : activeEpGlobalIdx >= 0
                ? Math.floor(activeEpGlobalIdx / EP_CHUNK_SIZE)
                : 0;

          if (useChunks) {
            var rangeBar = el("div", "tv-ep-range-row");
            var rangeFocusRow = [];
            var rangeRowIndex = rows.length;
            for (var cIdx = 0; cIdx < totalChunks; cIdx++) {
              (function (chunkIndex) {
                var startIdx = chunkIndex * EP_CHUNK_SIZE;
                var endIdx = Math.min((chunkIndex + 1) * EP_CHUNK_SIZE - 1, seasonEps.length - 1);
                var startNum = seasonEps[startIdx].number || startIdx + 1;
                var endNum = seasonEps[endIdx].number || endIdx + 1;
                var isCurChunk = chunkIndex === activeChunkIdx;
                var rBtn = el(
                  "button",
                  "tv-ep-range-btn" + (isCurChunk ? " tv-ep-range-btn-active" : ""),
                  startNum + "–" + endNum
                );
                rBtn.type = "button";
                rangeBar.appendChild(rBtn);
                rangeFocusRow.push({
                  el: rBtn,
                  title: uiText("episodes") + " " + startNum + "–" + endNum,
                  subtitle: formatEpisodeCount(endIdx - startIdx + 1),
                  onActivate: function () {
                    if (isCurChunk) return;
                    renderStrips(selectedSeason, { row: rangeRowIndex, col: chunkIndex }, chunkIndex);
                  },
                });
              })(cIdx);
            }
            panel.appendChild(rangeBar);
            rows.push(rangeFocusRow);
          }

          var visibleEps = useChunks
            ? seasonEps.slice(activeChunkIdx * EP_CHUNK_SIZE, (activeChunkIdx + 1) * EP_CHUNK_SIZE)
            : seasonEps;

          var epGridFirstRow = rows.length;
          var activeEpRow = -1;
          var activeEpCol = 0;

          if (visibleEps.length > 0) {
            var scrollWrap = el("div", "tv-ep-scroll-wrap tv-ep-scroll-at-top");
            var gridEl = el("div", "tv-ep-grid");
            var fallbackThumb = normalizeTvThumbUrl(backdropUrl || posterUrl || "");
            var currentGridRow = [];

            visibleEps.forEach(function (ep, idx) {
              var epNum = ep.number || idx + 1;
              var isWatched =
                lastWatched &&
                lastWatched.episode === epNum &&
                (kind === "anime" || lastWatched.season === selectedSeason);

              if (isWatched) {
                activeEpRow = epGridFirstRow + Math.floor(idx / EP_GRID_COLS);
                activeEpCol = idx % EP_GRID_COLS;
              }

              var eBtn = el(
                "button",
                "tv-ep-card" + (isWatched ? " tv-ep-card-active" : "")
              );
              eBtn.type = "button";

              // Left 16:9 thumbnail with episode number, duration, and play disc
              var thumb = el("div", "tv-ep-thumb");
              var primaryThumb = normalizeTvThumbUrl(ep.image || ep.thumbnail || "") || fallbackThumb;
              if (primaryThumb) {
                var epImg = document.createElement("img");
                epImg.className = "tv-ep-thumb-img";
                epImg.src = primaryThumb;
                epImg.alt = "";
                epImg.loading = "lazy";
                epImg.decoding = "async";
                epImg.referrerPolicy = "no-referrer";
                epImg.onerror = function () {
                  if (fallbackThumb && epImg.src !== fallbackThumb && !epImg._triedFallback) {
                    epImg._triedFallback = true;
                    epImg.src = fallbackThumb;
                  } else if (epImg.parentNode) {
                    epImg.parentNode.removeChild(epImg);
                  }
                };
                thumb.appendChild(epImg);
              }

              var thumbScrim = el("span", "tv-ep-thumb-scrim");
              thumbScrim.setAttribute("aria-hidden", "true");
              thumb.appendChild(thumbScrim);

              thumb.appendChild(el("span", "tv-ep-badge-num", padEpisodeTwo(epNum)));

              var playDisc = el("span", "tv-ep-thumb-play");
              playDisc.setAttribute("aria-hidden", "true");
              playDisc.innerHTML = ICONS.play;
              thumb.appendChild(playDisc);

              var durText = resolveTvEpisodeDuration(ep);
              if (durText) {
                thumb.appendChild(el("span", "tv-ep-badge-dur", durText));
              }
              eBtn.appendChild(thumb);

              // Right metadata column
              var info = el("div", "tv-ep-info");
              var topMeta = el("div", "tv-ep-top-row");
              topMeta.appendChild(
                el(
                  "span",
                  "tv-ep-eyebrow",
                  uiText("episodeLabel").toUpperCase() + " " + epNum
                )
              );
              if (isWatched) {
                topMeta.appendChild(el("span", "tv-ep-now-pill", uiText("nowPlaying")));
              }
              info.appendChild(topMeta);

              var epTitleText =
                (ep.name && String(ep.name).trim()) ||
                (ep.title && String(ep.title).trim()) ||
                uiText("episodeNum", { number: epNum });
              info.appendChild(el("span", "tv-ep-title", epTitleText));

              var metaEl = el("div", "tv-ep-meta");
              metaEl.appendChild(el("span", "tv-ep-meta-sub", uiText("episodeNum", { number: epNum })));
              var extraMeta = "";
              if (kind === "series") {
                extraMeta = formatTvEpisodeAirDate(ep.airdate);
              } else if (kind === "anime") {
                extraMeta =
                  Array.isArray(ep.torrents) && ep.torrents.length > 0 && ep.torrents[0]
                    ? (ep.torrents[0].quality || "HD") + " · " + (ep.torrents[0].seeds || 0) + "s"
                    : uiText("onDemand");
              }
              if (extraMeta) {
                metaEl.appendChild(el("span", "tv-ep-meta-extra", extraMeta));
              }
              info.appendChild(metaEl);

              eBtn.appendChild(info);
              gridEl.appendChild(eBtn);

              currentGridRow.push({
                el: eBtn,
                title: title + " — " + (kind === "series" ? "S" + selectedSeason + " E" + epNum : "Ep " + epNum),
                subtitle: epTitleText,
                onActivate: function () {
                  openPlayer(kind, id, selectedSeason, epNum);
                },
              });

              if (currentGridRow.length === EP_GRID_COLS || idx === visibleEps.length - 1) {
                rows.push(currentGridRow);
                currentGridRow = [];
              }
            });

            scrollWrap.appendChild(gridEl);

            var upArrow = el("button", "tv-ep-v-arrow tv-ep-v-arrow-up");
            upArrow.type = "button";
            upArrow.tabIndex = -1;
            upArrow.setAttribute("aria-hidden", "true");
            upArrow.innerHTML =
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>';
            upArrow.addEventListener("click", function () {
              gridEl.scrollBy({ top: -Math.max(140, gridEl.clientHeight * 0.75), behavior: "smooth" });
            });

            var downArrow = el("button", "tv-ep-v-arrow tv-ep-v-arrow-down");
            downArrow.type = "button";
            downArrow.tabIndex = -1;
            downArrow.setAttribute("aria-hidden", "true");
            downArrow.innerHTML =
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
            downArrow.addEventListener("click", function () {
              gridEl.scrollBy({ top: Math.max(140, gridEl.clientHeight * 0.75), behavior: "smooth" });
            });

            scrollWrap.appendChild(upArrow);
            scrollWrap.appendChild(downArrow);
            panel.appendChild(scrollWrap);
          }

          stripsHost.appendChild(panel);

          if (focusTarget) {
            registerRows(rows, focusTarget.row, focusTarget.col);
          } else if (typeof restoreRow === "number") {
            registerRows(rows, restoreRow, typeof restoreCol === "number" ? restoreCol : 0);
          } else if (activeEpRow >= 0) {
            registerRows(rows, activeEpRow, activeEpCol);
          } else {
            registerRows(rows, 1, 0);
          }
          return;
        }

        // Movies & Sports: related & popular "More like this" cards + "See more >" button for movies
        if (suggestions.length > 0 || kind === "movie") {
          stripsHost.appendChild(
            el("div", "tv-strip-label", isSports ? uiText("moreMatches") : uiText("moreLikeThis"))
          );
          var mTrack = el("div", isSports ? "tv-strip-track" : "tv-more-grid");
          var moreRow = [];
          var limitCount = kind === "movie" ? 5 : 6;
          if (loadingMovieSuggestions) {
            for (var sk = 0; sk < limitCount; sk++) {
              var skCard = el("div", "tv-skel-box tv-more-card");
              skCard.setAttribute("aria-hidden", "true");
              mTrack.appendChild(skCard);
            }
          } else {
            suggestions.slice(0, limitCount).forEach(function (sug) {
              var card = isSports
                ? makeSportsCard(normalizeItem("sports", sug))
                : makeMediaCard(normalizeItem("movie", sug), "tv-more-card", false);
              mTrack.appendChild(card.el);
              moreRow.push(card);
            });
          }
          if (kind === "movie") {
            var moreBtn = el("button", "tv-more-seemore");
            moreBtn.type = "button";
            populateSeeMoreCard(moreBtn, uiText("seeMoreLabel"), uiText("browseAllSimilar"));
            mTrack.appendChild(moreBtn);
            moreRow.push({
              el: moreBtn,
              title: uiText("seeMoreMoviesTitle"),
              subtitle: uiText("browseAllSimilar"),
              onActivate: function () {
                var targetGenre = resolveSeeMoreMoviesGenre(
                  currentRoute,
                  navStack,
                  item && Array.isArray(item.genres) ? item.genres : []
                );
                navigate({ path: "/tv/movies", page: 1, scope: "", query: "", genre: targetGenre });
              },
            });
          }
          stripsHost.appendChild(mTrack);
          if (moreRow.length > 0) rows.push(moreRow);
        }

        var rIdx = typeof restoreRow === "number" ? restoreRow : 1;
        var cIdx = typeof restoreCol === "number" ? restoreCol : 0;
        registerRows(rows, rIdx, cIdx);
      }

      renderStrips(activeSeason, null);
    }

    var cachedDetail = cache.detail[kind + ":" + id];
    if (cachedDetail) {
      drawDetail(cachedDetail);
      return;
    }

    if (preview) {
      drawDetail(null);
    } else {
      bodyHost.appendChild(makeDetailSkeleton());
      registerRows([topRow], 0, 0);
    }

    var detailPromise = fetchDetailPayload(kind, id);
    if (kind === "movie" && !cache.homeMovies) {
      Promise.all([detailPromise, fetchHomeMovies().catch(function () { return []; })])
        .then(function (pair) {
          drawDetail(pair[0]);
        })
        .catch(function () {
          if (!preview && token === renderToken) {
            bodyHost.innerHTML = "";
            bodyHost.appendChild(el("div", "tv-status", uiText("unableDetails")));
            registerRows([topRow], 0, 0);
          }
        });
    } else {
      detailPromise
        .then(function (data) {
          drawDetail(data);
        })
        .catch(function () {
          if (!preview && token === renderToken) {
            bodyHost.innerHTML = "";
            bodyHost.appendChild(el("div", "tv-status", uiText("unableDetails")));
            registerRows([topRow], 0, 0);
          }
        });
    }
  }

  // ---------- TV Fullscreen Player (/tv/play/:type/:id) ----------

  function renderPlayer(kind, id, season, episode, token) {
    document.body.classList.add("tv-player-mode");
    appEl.innerHTML = "";

    if (kind === "series" || kind === "anime") {
      saveLastWatched(kind, id, season || 1, episode || 1);
    }

    var apkBridge = (window.ArvlFlixTvApp && typeof window.ArvlFlixTvApp.toggleCursorMode === "function")
      ? window.ArvlFlixTvApp
      : null;
    // Cursor-only player in both TV APK and browser mode: no ArvlFlix HUD
    // buttons at all. The user interacts directly with the server's own
    // player (native cursor in APK, mouse/pointer in browser) with silent
    // auto-fallback if a server fails to load.
    var cursorOnly = true;

    var currentSubLang = "en";
    try {
      currentSubLang = normalizeTvSubtitleLang(window.localStorage.getItem(SUBTITLE_LANG_KEY));
    } catch (e) {
      currentSubLang = "en";
    }

    var stage = el("div", "tv-player-stage");
    var mediaSlot = el("div", "");
    var statusBox = el("div", "tv-player-status", uiText("findingFastest"));
    stage.appendChild(mediaSlot);
    stage.appendChild(statusBox);

    var topbar = el("div", "tv-player-topbar");
    var btnBack = makePillButton("dark", ICONS.back, uiText("back"));
    var topbarActions = el("div", "tv-player-topbar-actions");
    var btnServers = makePillButton("dark", ICONS.servers, uiText("servers"));
    topbarActions.appendChild(btnServers);

    var supportsSubtitleMenu = kind === "movie" || kind === "series" || kind === "anime";
    var btnSubtitles = supportsSubtitleMenu
      ? makePillButton(
          "dark",
          ICONS.subtitles,
          uiText("subPrefix", { label: getTvSubtitleLabel(currentSubLang) })
        )
      : null;
    if (btnSubtitles) {
      topbarActions.appendChild(btnSubtitles);
    }

    var btnCursor = apkBridge
      ? makePillButton("dark", ICONS.cursor, uiText("playerSettings"))
      : null;
    if (btnCursor) {
      topbarActions.appendChild(btnCursor);
    }

    var btnLangPlayer = makeUiLanguageButton();
    topbarActions.appendChild(btnLangPlayer);

    var btnReload = makePillButton("dark", ICONS.reload, uiText("reload"));
    topbarActions.appendChild(btnReload);

    var btnGuide = makePillButton("dark", ICONS.help, uiText("guideBtn"));
    btnGuide.style.display = "none";
    topbarActions.appendChild(btnGuide);

    topbar.appendChild(btnBack);
    topbar.appendChild(topbarActions);
    var cursorActions = null;
    var cursorHoverZone = null;
    if (cursorOnly) {
      cursorHoverZone = el("div", "tv-cursor-player-hover-zone");
      cursorActions = el("div", "tv-cursor-player-actions");

      var cursorBrand = el("div", "tv-cursor-player-brand");
      var cursorLogoImg = document.createElement("img");
      cursorLogoImg.src = "/icons/logo-mark.png";
      cursorLogoImg.alt = "ArvlFlix";
      cursorLogoImg.className = "tv-cursor-player-logo-img";
      var cursorLogoText = el("span", "tv-cursor-player-logo-text");
      cursorLogoText.innerHTML = 'Arvl<span class="tv-logo-accent">Flix</span>';
      cursorBrand.appendChild(cursorLogoImg);
      cursorBrand.appendChild(cursorLogoText);

      var cursorDivider = el("span", "tv-cursor-player-divider");
      cursorDivider.setAttribute("aria-hidden", "true");

      btnReload.classList.add("tv-cursor-server-btn", "tv-cursor-reload-btn");
      btnReload._tvBound = true;
      btnReload.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        closeServerGuide();
        closeMenu();
        reloadCurrentServer();
      });
      btnServers.classList.add("tv-cursor-server-btn", "tv-cursor-switch-btn");
      btnServers._tvBound = true;
      btnServers.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        dismissCamServerTip();
        closeServerGuide();
        if (menuMode === "server") {
          closeMenu();
        } else {
          openServerMenu();
        }
      });
      btnGuide.classList.add("tv-cursor-server-btn", "tv-cursor-guide-btn");
      btnGuide._tvBound = true;
      btnGuide.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        closeMenu();
        if (serverGuideOpen) {
          closeServerGuide();
        } else if (activeServerGuide) {
          openServerGuide(activeServerGuide);
        }
      });
      var cursorControls = el("div", "tv-cursor-player-controls");
      cursorControls.appendChild(cursorDivider);
      cursorControls.appendChild(btnReload);
      cursorControls.appendChild(btnServers);
      cursorControls.appendChild(btnGuide);
      cursorActions.appendChild(cursorBrand);
      cursorActions.appendChild(cursorControls);
      stage.appendChild(cursorHoverZone);
      stage.appendChild(cursorActions);
    } else {
      stage.appendChild(topbar);
    }

    // Bottom control row: quick server hop, sports SD-first toggle, and
    // (series/anime) next episode without opening the top menus.
    var bottombar = el("div", "tv-player-bottombar");
    var btnNextServer = makePillButton("dark", ICONS.servers, uiText("nextServer"));
    bottombar.appendChild(btnNextServer);
    var isSportsPlayer = kind === "sports" || kind === "fixture";
    var sdFirstActive = isSportsPlayer ? shouldPreferSdSports() : false;
    var btnSdFirst = isSportsPlayer
      ? makePillButton(
          sdFirstActive ? "green" : "dark",
          ICONS.bolt,
          sdFirstActive ? uiText("sdFirstOn") : uiText("sdFirstOff")
        )
      : null;
    if (btnSdFirst) {
      bottombar.appendChild(btnSdFirst);
    }
    var btnNextEpisode =
      kind === "series" || kind === "anime"
        ? makePillButton("dark", ICONS.play, uiText("nextEpisode"))
        : null;
    if (btnNextEpisode) {
      btnNextEpisode.style.display = "none";
      bottombar.appendChild(btnNextEpisode);
    }
    if (!cursorOnly) stage.appendChild(bottombar);

    var hintBar = el(
      "div",
      "tv-player-hint",
      apkBridge ? uiText("hintApk") : uiText("hintBrowser")
    );
    if (!cursorOnly) stage.appendChild(hintBar);

    var serverMenuBackdrop = el("div", "tv-server-menu-backdrop");
    serverMenuBackdrop.style.display = "none";
    serverMenuBackdrop.setAttribute("aria-hidden", "true");
    stage.appendChild(serverMenuBackdrop);

    var serverMenu = el("div", "tv-server-menu");
    serverMenu.style.display = "none";
    stage.appendChild(serverMenu);

    var serverGuideBackdrop = el("div", "tv-server-guide-backdrop");
    serverGuideBackdrop.style.display = "none";
    serverGuideBackdrop.setAttribute("role", "dialog");
    serverGuideBackdrop.setAttribute("aria-modal", "true");
    var serverGuideModal = el("div", "tv-server-guide-modal");
    serverGuideBackdrop.appendChild(serverGuideModal);
    stage.appendChild(serverGuideBackdrop);

    var playReminderEl = el("div", "tv-play-reminder");
    playReminderEl.style.display = "none";
    playReminderEl.setAttribute("role", "status");
    playReminderEl.setAttribute("aria-live", "polite");
    stage.appendChild(playReminderEl);

    function hidePlayReminder() {
      playReminderEl.style.display = "none";
    }

    function showPlayReminder() {
      playReminderEl.innerHTML = "";
      var pill = el("div", "tv-play-reminder-pill");
      pill.appendChild(el("span", "tv-play-reminder-label", uiText("vidProPlayReminderTitle")));
      var arrow = el("div", "tv-play-reminder-arrow");
      arrow.setAttribute("aria-hidden", "true");
      arrow.innerHTML =
        '<svg viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M12 2V22M12 22L5 15M12 22L19 15" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>';
      playReminderEl.appendChild(pill);
      playReminderEl.appendChild(arrow);
      playReminderEl.style.display = "flex";
    }

    // Dismissible CAM-only pop-up tooltip directed upward at the top floating Server button
    var camServerTipDismissed = false;
    var camServerTipVisible = false;
    var camServerTipEl = el("div", "tv-cam-server-tip");
    camServerTipEl.style.display = "none";
    camServerTipEl.setAttribute("role", "status");
    camServerTipEl.setAttribute("aria-live", "polite");
    var camServerTipArrow = el("span", "tv-cam-server-tip-arrow");
    camServerTipArrow.setAttribute("aria-hidden", "true");
    var camServerTipBody = el("button", "tv-cam-server-tip-body");
    camServerTipBody.type = "button";
    var camServerTipClose = el("button", "tv-cam-server-tip-close", "✕");
    camServerTipClose.type = "button";
    camServerTipClose.setAttribute("aria-label", uiText("close"));
    camServerTipEl.appendChild(camServerTipArrow);
    camServerTipEl.appendChild(camServerTipBody);
    camServerTipEl.appendChild(camServerTipClose);
    stage.appendChild(camServerTipEl);

    function positionCamServerTip() {
      if (!camServerTipVisible || token !== renderToken) return;
      var btnRect = btnServers.getBoundingClientRect();
      if (!btnRect || (btnRect.width === 0 && btnRect.height === 0)) return;
      var tipW = camServerTipEl.offsetWidth || 360;
      var vw = window.innerWidth || 1280;
      var btnCenterX = btnRect.left + btnRect.width / 2;
      var margin = 16;
      var left = Math.max(margin, Math.min(vw - tipW - margin, Math.round(btnCenterX - tipW / 2)));
      var top = Math.round(btnRect.bottom + 12);
      camServerTipEl.style.left = left + "px";
      camServerTipEl.style.top = top + "px";
      var arrowLeft = Math.max(20, Math.min(tipW - 20, Math.round(btnCenterX - left)));
      camServerTipArrow.style.left = arrowLeft + "px";
    }

    function hideCamServerTip() {
      camServerTipVisible = false;
      camServerTipEl.style.display = "none";
      window.removeEventListener("resize", positionCamServerTip);
    }

    function dismissCamServerTip() {
      camServerTipDismissed = true;
      hideCamServerTip();
      if (cursorOnly && !menuMode && !serverGuideOpen) {
        scheduleCursorActionsHide();
      } else if (!cursorOnly && !menuMode && !serverGuideOpen) {
        scheduleHudHide();
      }
    }

    function showCamServerTip() {
      if (camServerTipDismissed || serverGuideOpen || menuMode === "server" || token !== renderToken) {
        return;
      }
      camServerTipBody.innerHTML = "";
      camServerTipBody.appendChild(document.createTextNode(uiText("camServerTipLead") + " "));
      var actionStrong = document.createElement("strong");
      actionStrong.className = "tv-cam-server-tip-action";
      actionStrong.textContent = uiText("camServerTipAction");
      camServerTipBody.appendChild(actionStrong);
      camServerTipClose.setAttribute("aria-label", uiText("close"));

      if (cursorOnly && cursorActions) {
        if (cursorActionsTimer) {
          clearTimeout(cursorActionsTimer);
          cursorActionsTimer = null;
        }
        cursorActions.classList.remove("tv-cursor-player-actions-hidden");
        cursorActions.classList.remove("tv-cursor-player-actions-idle");
      } else if (!cursorOnly) {
        hudVisible = true;
        topbar.classList.remove("tv-player-topbar-hidden");
        if (hudTimer) {
          clearTimeout(hudTimer);
          hudTimer = null;
        }
      }

      camServerTipVisible = true;
      camServerTipEl.style.display = "flex";
      window.addEventListener("resize", positionCamServerTip);
      requestAnimationFrame(positionCamServerTip);
    }

    camServerTipBody.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      dismissCamServerTip();
      openServerMenu();
    });
    camServerTipClose.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      dismissCamServerTip();
    });

    // Pre-play instructions: shown before any server/media is loaded.
    // Playback only starts when the user confirms with the Watch button.
    var instructionsEl = el("div", "tv-player-instructions");
    var instructionsPanel = el("div", "tv-player-instructions-panel");

    var instructionsVisual = el("div", "tv-player-instructions-visual");
    instructionsVisual.setAttribute("aria-hidden", "true");
    instructionsVisual.innerHTML =
      '<svg class="tv-remote-svg" viewBox="0 0 340 500" fill="none" xmlns="http://www.w3.org/2000/svg">' +
        '<defs>' +
          '<linearGradient id="tvRemBody" x1="118" y1="20" x2="222" y2="480" gradientUnits="userSpaceOnUse">' +
            '<stop offset="0%" stop-color="#30343d"/>' +
            '<stop offset="50%" stop-color="#1e2128"/>' +
            '<stop offset="100%" stop-color="#14161b"/>' +
          '</linearGradient>' +
          '<linearGradient id="tvRemRing" x1="130" y1="106" x2="210" y2="186" gradientUnits="userSpaceOnUse">' +
            '<stop offset="0%" stop-color="#e5e7eb"/>' +
            '<stop offset="100%" stop-color="#9ca3af"/>' +
          '</linearGradient>' +
          '<linearGradient id="tvRemBlue" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#3b82f6"/>' +
            '<stop offset="100%" stop-color="#1d4ed8"/>' +
          '</linearGradient>' +
          '<filter id="tvRemShadow" x="80" y="6" width="180" height="494" filterUnits="userSpaceOnUse">' +
            '<feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#000000" flood-opacity="0.65"/>' +
          '</filter>' +
          '<filter id="tvCalloutGlow" x="-20%" y="-20%" width="140%" height="140%">' +
            '<feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#3b82f6" flood-opacity="0.7"/>' +
          '</filter>' +
        '</defs>' +
        /* Remote body */
        '<g filter="url(#tvRemShadow)">' +
          '<rect x="118" y="20" width="104" height="460" rx="28" fill="url(#tvRemBody)" stroke="#4b5563" stroke-width="1.5"/>' +
          '<rect x="121" y="23" width="98" height="454" rx="25" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>' +
        '</g>' +
        /* Top utility buttons */
        '<circle cx="141" cy="52" r="10" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<path d="M137 50h3l3-2.5v9l-3-2.5h-3z" fill="#9ca3af"/>' +
        '<line x1="145" y1="49" x2="148" y2="55" stroke="#9ca3af" stroke-width="1.2"/>' +
        '<circle cx="199" cy="52" r="10" fill="#262a33" stroke="#4b2a2e" stroke-width="1"/>' +
        '<path d="M199 47.5v4.5" stroke="#ef4444" stroke-width="1.6" stroke-linecap="round"/>' +
        '<path d="M196 49.3a4.2 4.2 0 1 0 6 0" stroke="#ef4444" stroke-width="1.5" stroke-linecap="round"/>' +
        /* Second row: bookmark, assistant, gear */
        '<circle cx="141" cy="82" r="9.5" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<path d="M138.5 78.5h5v7.2l-2.5-1.7-2.5 1.7z" fill="#cbd5e1"/>' +
        '<circle cx="170" cy="82" r="11" fill="#e5e7eb"/>' +
        '<circle cx="166.5" cy="81" r="2.2" fill="#3b82f6"/>' +
        '<circle cx="171.2" cy="79.5" r="1.5" fill="#ef4444"/>' +
        '<circle cx="171.5" cy="84" r="1.7" fill="#facc15"/>' +
        '<circle cx="174.5" cy="81.2" r="1.2" fill="#22c55e"/>' +
        '<circle cx="199" cy="82" r="9.5" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<circle cx="199" cy="82" r="3" stroke="#cbd5e1" stroke-width="1.6"/>' +
        /* D-pad ring + center OK */
        '<circle cx="170" cy="146" r="40" fill="url(#tvRemRing)" stroke="#f3f4f6" stroke-width="1.2"/>' +
        '<circle cx="170" cy="146" r="18.5" fill="#1b1f27" stroke="#374151" stroke-width="1.4"/>' +
        /* Nav row: Back, Home, TV */
        '<circle cx="141" cy="212" r="10.5" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<path d="M144.5 212h-7m0 0l2.8-2.8M137.5 212l2.8 2.8" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="170" cy="212" r="11" fill="#e5e7eb"/>' +
        '<path d="M165.5 212.5l4.5-3.8 4.5 3.8v4h-3v-2.6h-3v2.6h-3z" fill="#1f2937"/>' +
        '<circle cx="199" cy="212" r="10.5" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<rect x="194.5" y="208.5" width="9" height="6.5" rx="1.4" stroke="#cbd5e1" stroke-width="1.3"/>' +
        /* Volume / Channel rockers & side buttons */
        '<circle cx="141" cy="252" r="9.5" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<rect x="137" y="249" width="8" height="6" rx="1.2" stroke="#9ca3af" stroke-width="1.2"/>' +
        '<circle cx="141" cy="284" r="9.5" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<path d="M137 281.5h8M137 284h8M137 286.5h8" stroke="#9ca3af" stroke-width="1.3" stroke-linecap="round"/>' +
        '<rect x="160" y="242" width="20" height="54" rx="10" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<path d="M170 251v6M167 254h6M167 284h6" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round"/>' +
        '<rect x="189" y="242" width="20" height="54" rx="10" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<text x="199" y="257" text-anchor="middle" fill="#cbd5e1" font-size="7.5" font-weight="700" font-family="system-ui,sans-serif">P+</text>' +
        '<text x="199" y="287" text-anchor="middle" fill="#cbd5e1" font-size="7.5" font-weight="700" font-family="system-ui,sans-serif">P-</text>' +
        /* Utility row */
        '<circle cx="141" cy="316" r="9" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<circle cx="170" cy="316" r="9" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        '<circle cx="199" cy="316" r="9" fill="#262a33" stroke="#3f4654" stroke-width="1"/>' +
        /* App shortcut pills */
        '<rect x="131" y="340" width="78" height="20" rx="10" fill="#f1f5f9"/>' +
        '<rect x="139" y="347.5" width="26" height="5" rx="2.5" fill="#dc2626"/>' +
        '<rect x="175" y="347.5" width="26" height="5" rx="2.5" fill="#1e293b"/>' +
        '<rect x="131" y="366" width="78" height="20" rx="10" fill="#f1f5f9"/>' +
        '<rect x="139" y="373.5" width="26" height="5" rx="2.5" fill="#059669"/>' +
        '<rect x="175" y="373.5" width="26" height="5" rx="2.5" fill="#2563eb"/>' +
        '<rect x="131" y="392" width="78" height="20" rx="10" fill="#f1f5f9"/>' +
        '<rect x="139" y="399.5" width="26" height="5" rx="2.5" fill="#ef4444"/>' +
        '<rect x="175" y="399.5" width="26" height="5" rx="2.5" fill="#b91c1c"/>' +
        /* Callout: -10 -> D-pad Left */
        '<g filter="url(#tvCalloutGlow)">' +
          '<rect x="14" y="128" width="66" height="36" rx="18" fill="url(#tvRemBlue)" stroke="#93c5fd" stroke-width="1.6"/>' +
          '<text x="47" y="151" text-anchor="middle" fill="#ffffff" font-size="16" font-weight="800" font-family="system-ui,sans-serif">-10</text>' +
          '<line x1="82" y1="146" x2="122" y2="146" stroke="#60a5fa" stroke-width="3.2" stroke-linecap="round"/>' +
          '<polygon points="128,146 116,139.5 116,152.5" fill="#93c5fd"/>' +
        '</g>' +
        /* Callout: +10 -> D-pad Right */
        '<g filter="url(#tvCalloutGlow)">' +
          '<rect x="260" y="128" width="66" height="36" rx="18" fill="url(#tvRemBlue)" stroke="#93c5fd" stroke-width="1.6"/>' +
          '<text x="293" y="151" text-anchor="middle" fill="#ffffff" font-size="16" font-weight="800" font-family="system-ui,sans-serif">+10</text>' +
          '<line x1="258" y1="146" x2="218" y2="146" stroke="#60a5fa" stroke-width="3.2" stroke-linecap="round"/>' +
          '<polygon points="212,146 224,139.5 224,152.5" fill="#93c5fd"/>' +
        '</g>' +
        /* Callout: Back -> Back button */
        '<g filter="url(#tvCalloutGlow)">' +
          '<rect x="12" y="194" width="70" height="36" rx="18" fill="#132247" stroke="#60a5fa" stroke-width="1.6"/>' +
          '<text x="47" y="217" text-anchor="middle" fill="#ffffff" font-size="15.5" font-weight="800" font-family="system-ui,sans-serif">Back</text>' +
          '<line x1="84" y1="212" x2="122" y2="212" stroke="#60a5fa" stroke-width="3.2" stroke-linecap="round"/>' +
          '<polygon points="128,212 116,205.5 116,218.5" fill="#93c5fd"/>' +
        '</g>' +
        /* Callout: OK -> curved arrow to center OK */
        '<g filter="url(#tvCalloutGlow)">' +
          '<rect x="248" y="194" width="62" height="36" rx="18" fill="url(#tvRemBlue)" stroke="#ffffff" stroke-width="1.8"/>' +
          '<text x="279" y="217" text-anchor="middle" fill="#ffffff" font-size="16" font-weight="800" font-family="system-ui,sans-serif">OK</text>' +
          '<path d="M246 212 C214 209 194 190 179 162" stroke="#60a5fa" stroke-width="3.2" stroke-linecap="round" fill="none"/>' +
          '<polygon points="175,155 186,162 175.5,168" fill="#93c5fd"/>' +
        '</g>' +
      '</svg>';
    instructionsPanel.appendChild(instructionsVisual);

    var instructionsContent = el("div", "tv-player-instructions-content");
    var instructionsHead = el("div", "tv-player-instructions-head");
    var instructionsTitleEl = el("h2", "tv-player-instructions-title", uiText("instrTitle"));
    var instructionsSubtitleEl = el(
      "p",
      "tv-player-instructions-subtitle",
      apkBridge ? uiText("instrSubtitleApk") : uiText("instrSubtitleBrowser")
    );
    instructionsHead.appendChild(instructionsTitleEl);
    instructionsHead.appendChild(instructionsSubtitleEl);
    instructionsContent.appendChild(instructionsHead);

    var instructionsList = el("div", "tv-player-instructions-list");
    var instructionRowEls = [];

    function getInstructionRows() {
      var rows = [
        { key: "OK", primary: true, title: uiText("instrOk"), sub: "" },
        { key: "◀  ▶", primary: false, title: uiText("instrSeek"), sub: uiText("instrSeekSub") },
      ];
      if (apkBridge) {
        rows.push({ key: "▲", primary: false, title: uiText("instrApkUp"), sub: uiText("instrApkUpSub") });
        rows.push({ key: "▼", primary: false, title: uiText("instrApkDown"), sub: uiText("instrApkDownSub") });
        rows.push({ key: "Back", primary: false, title: uiText("instrApkBack"), sub: uiText("instrApkBackSub") });
      } else {
        rows.push({ key: "Back", primary: false, title: uiText("instrBack"), sub: uiText("instrBackSub") });
      }
      return rows;
    }

    getInstructionRows().forEach(function (row) {
      var rowEl = el("div", "tv-player-instruction-row");
      rowEl.appendChild(
        el(
          "span",
          "tv-player-instruction-key" + (row.primary ? " tv-player-instruction-key-primary" : ""),
          row.key
        )
      );
      var copyEl = el("div", "tv-player-instruction-copy");
      var titleNode = el("div", "tv-player-instruction-text", row.title);
      copyEl.appendChild(titleNode);
      var subNode = null;
      if (row.sub) {
        subNode = el("div", "tv-player-instruction-sub", row.sub);
        copyEl.appendChild(subNode);
      }
      instructionRowEls.push({ titleEl: titleNode, subEl: subNode });
      rowEl.appendChild(copyEl);
      instructionsList.appendChild(rowEl);
    });
    instructionsContent.appendChild(instructionsList);

    var instructionsTipEl = el("div", "tv-player-instructions-tip");
    var tipIconEl = el("span", "tv-player-instructions-tip-icon", "i");
    tipIconEl.setAttribute("aria-hidden", "true");
    var tipBodyEl = el("p", "tv-player-instructions-tip-body");
    var tipLeadEl = el(
      "strong",
      "",
      apkBridge ? uiText("instrTipLeadApk") : uiText("instrTipLeadBrowser")
    );
    var tipRestNode = document.createTextNode(
      " " + (apkBridge ? uiText("instrTipApk") : uiText("instrTipBrowser"))
    );
    tipBodyEl.appendChild(tipLeadEl);
    tipBodyEl.appendChild(tipRestNode);
    instructionsTipEl.appendChild(tipIconEl);
    instructionsTipEl.appendChild(tipBodyEl);
    instructionsContent.appendChild(instructionsTipEl);

    var instructionsActions = el("div", "tv-player-instructions-actions");
    var btnBackInstr = makePillButton("dark", ICONS.back, uiText("back"));
    var btnLangInstr = makeUiLanguageButton();
    var btnWatchNow = makePillButton("primary", ICONS.play, uiText("watchNow"));
    btnWatchNow.classList.add("tv-btn-play-big", "tv-btn-watch-wide");
    instructionsActions.appendChild(btnBackInstr);
    instructionsActions.appendChild(btnLangInstr);
    instructionsActions.appendChild(btnWatchNow);
    instructionsContent.appendChild(instructionsActions);
    instructionsPanel.appendChild(instructionsContent);
    instructionsEl.appendChild(instructionsPanel);
    if (!cursorOnly) stage.appendChild(instructionsEl);

    appEl.appendChild(stage);

    var hudTimer = null;
    var hudVisible = !cursorOnly;
    var cursorActionsTimer = null;
    var cursorActionsDelayTimer = null;
    var deferCursorActionsUntil = 0;
    var apkCursorActive = false;
    var cursorActionsHovered = false;
    var menuMode = null; // "server" | "subtitle" | null
    var activeServerGuide = null;
    var serverGuideOpen = false;
    var shownServerGuides = {};
    var serverGuideAutoTimer = null;
    var guidePausedVideo = false;
    var guideSuspendedEmbedUrl = "";
    var guideSuspendedEmbedFallback = null;
    var guideSuspendedCamServerIdx = -1;
    var activePlayerEl = null;
    var activeHlsInstance = null;
    var serversList = [];
    var rawSportsMirrors = [];
    var currentServerIdx = 0;
    var universalId = "";
    var hasPlayerGuard = false;
    // Server health + subtitle support reported by /api/universal.
    var availableServerIdx = null;
    var deadServerIdx = null;
    var supportsSubtitlesCurrent = false;
    // Next-episode target, resolved once the detail payload arrives.
    var hasNextEpisode = false;
    var nextEpisodeSeason = season || 1;
    var nextEpisodeNum = (episode || 1) + 1;
    // Pre-play instructions gate: no server/media loads until dismissed.
    var instructionsOpen = !cursorOnly;
    var playbackStarted = cursorOnly;
    var pendingPlaybackStart = null;

    function startPlaybackWhenReady(startFn) {
      if (playbackStarted) {
        startFn();
      } else {
        pendingPlaybackStart = startFn;
      }
    }

    function dismissInstructions() {
      if (!instructionsOpen) return;
      instructionsOpen = false;
      playbackStarted = true;
      instructionsEl.style.display = "none";
      registerPlayerRows(0, 0);
      showHud(true);
      if (pendingPlaybackStart) {
        var startFn = pendingPlaybackStart;
        pendingPlaybackStart = null;
        startFn();
      }
    }

    var instructionsBackFocusItem = {
      el: btnBackInstr,
      title: uiText("back"),
      subtitle: uiText("returnToDetails"),
      onActivate: function () {
        goBack();
      },
    };
    var instructionsLangFocusItem = makeUiLanguageFocusItem(btnLangInstr);
    var instructionsFocusItem = {
      el: btnWatchNow,
      title: uiText("watchNow"),
      subtitle: uiText("startPlayback"),
      onActivate: dismissInstructions,
    };
    var instructionsFocusRow = [
      instructionsBackFocusItem,
      instructionsLangFocusItem,
      instructionsFocusItem,
    ];

    function updateButtonText(btn, label) {
      if (!btn) return;
      var spans = btn.getElementsByTagName("span");
      if (spans && spans.length > 0) {
        spans[spans.length - 1].textContent = label;
      } else {
        btn.setAttribute("aria-label", label);
        btn.title = label;
      }
    }

    function scheduleCursorActionsAfterApkBanner() {
      if (!cursorOnly || !cursorActions || !apkBridge) return;
      if (cursorActionsDelayTimer) {
        clearTimeout(cursorActionsDelayTimer);
        cursorActionsDelayTimer = null;
      }
      deferCursorActionsUntil = 0;
      showCursorActions();
    }

    function syncApkContext(hudOpen) {
      if (!apkBridge || typeof apkBridge.setPlayerContext !== "function") return;
      // Keep the native cursor off until playback mounts without a guide so OK dismisses "Got it".
      var wantCursor = shouldEnableApkPlayerCursor({
        hasActivePlayer: Boolean(activePlayerEl),
        serverGuideOpen: serverGuideOpen,
        menuOpen: Boolean(menuMode),
        hasSuspendedEmbed: Boolean(guideSuspendedEmbedUrl),
        hasGuideAutoTimer: Boolean(serverGuideAutoTimer),
      });
      if (wantCursor === apkCursorActive) {
        if (!wantCursor && typeof apkBridge.setCursorMode === "function") {
          try {
            apkBridge.setCursorMode(false);
          } catch (e) {
            // Ignore bridge errors
          }
        }
        return;
      }
      apkCursorActive = wantCursor;
      try {
        apkBridge.setPlayerContext(wantCursor, Boolean(hudOpen));
      } catch (e) {
        // Ignore bridge errors
      }
      if (wantCursor) {
        scheduleCursorActionsAfterApkBanner();
      } else {
        if (cursorActionsDelayTimer) {
          clearTimeout(cursorActionsDelayTimer);
          cursorActionsDelayTimer = null;
        }
        deferCursorActionsUntil = 0;
        if (cursorActions) {
          cursorActions.classList.remove("tv-cursor-player-actions-hidden");
          cursorActions.classList.remove("tv-cursor-player-actions-idle");
        }
      }
    }

    function ensurePlayerGuard() {
      if (hasPlayerGuard) return;
      try {
        window.history.pushState({ tvPlayerGuard: true }, "", window.location.href);
        hasPlayerGuard = true;
      } catch (e) {
        // Ignore history errors
      }
    }

    var cursorZoneActivatedAt = 0;
    var cursorZoneLastX = null;
    var cursorZoneLastY = null;

    function hideCursorActionsNow() {
      if (!cursorOnly || !cursorActions || token !== renderToken) return;
      if (
        !shouldCollapseCursorBar({
          menuOpen: Boolean(menuMode),
          serverGuideOpen: serverGuideOpen,
          camServerTipVisible: camServerTipVisible,
          hovered: cursorActionsHovered,
        })
      ) {
        return;
      }
      cursorActions.classList.add("tv-cursor-player-actions-idle");
      if (cursorHoverZone) {
        cursorZoneActivatedAt = Date.now();
        cursorZoneLastX = null;
        cursorZoneLastY = null;
        cursorHoverZone.classList.add("tv-cursor-player-hover-zone-active");
      }
    }

    function scheduleCursorActionsHide() {
      if (cursorActionsTimer) {
        clearTimeout(cursorActionsTimer);
        cursorActionsTimer = null;
      }
      if (!cursorOnly || !cursorActions || token !== renderToken) return;
      if (
        !shouldCollapseCursorBar({
          menuOpen: Boolean(menuMode),
          serverGuideOpen: serverGuideOpen,
          camServerTipVisible: camServerTipVisible,
          hovered: cursorActionsHovered,
        })
      ) {
        return;
      }
      cursorActionsTimer = setTimeout(hideCursorActionsNow, PLAYER_CURSOR_BAR_IDLE_MS);
    }

    function showCursorActions() {
      if (!cursorOnly || !cursorActions || token !== renderToken) return;
      cursorActions.classList.remove("tv-cursor-player-actions-hidden");
      cursorActions.classList.remove("tv-cursor-player-actions-idle");
      if (cursorHoverZone) {
        cursorHoverZone.classList.remove("tv-cursor-player-hover-zone-active");
      }
      scheduleCursorActionsHide();
    }

    function onCursorZoneMove(ev) {
      var x = ev && typeof ev.clientX === "number" ? ev.clientX : null;
      var y = ev && typeof ev.clientY === "number" ? ev.clientY : null;
      var dt = Date.now() - cursorZoneActivatedAt;
      // Ignore the single synthetic move event browsers can emit right as
      // pointer-events switches from none to auto under a stationary cursor.
      if (dt < 120 && cursorZoneLastX === null && x !== null && y !== null) {
        cursorZoneLastX = x;
        cursorZoneLastY = y;
        return;
      }
      if (
        cursorZoneLastX !== null &&
        cursorZoneLastY !== null &&
        x === cursorZoneLastX &&
        y === cursorZoneLastY
      ) {
        return;
      }
      showCursorActions();
    }

    if (cursorOnly && cursorActions) {
      cursorActions.addEventListener("mouseenter", function () {
        cursorActionsHovered = true;
        if (cursorActionsTimer) {
          clearTimeout(cursorActionsTimer);
          cursorActionsTimer = null;
        }
        cursorActions.classList.remove("tv-cursor-player-actions-hidden");
        cursorActions.classList.remove("tv-cursor-player-actions-idle");
        if (cursorHoverZone) {
          cursorHoverZone.classList.remove("tv-cursor-player-hover-zone-active");
        }
      });
      cursorActions.addEventListener("mouseleave", function () {
        cursorActionsHovered = false;
        scheduleCursorActionsHide();
      });
      cursorActions.addEventListener("pointerdown", showCursorActions, { passive: true });
      if (cursorHoverZone) {
        cursorHoverZone.addEventListener("mousemove", onCursorZoneMove, { passive: true });
        cursorHoverZone.addEventListener("pointermove", onCursorZoneMove, { passive: true });
        cursorHoverZone.addEventListener("pointerdown", showCursorActions, { passive: true });
        cursorHoverZone.addEventListener("touchstart", showCursorActions, { passive: true });
      }
      scheduleCursorActionsHide();
    }

    function hideHudNow() {
      if (cursorOnly || menuMode || serverGuideOpen || camServerTipVisible || token !== renderToken) return;
      hudVisible = false;
      topbar.classList.add("tv-player-topbar-hidden");
      bottombar.classList.add("tv-player-bottombar-hidden");
      hintBar.classList.add("tv-player-hud-hidden");
      ensurePlayerGuard();
      syncApkContext(false);
      if (activePlayerEl && typeof activePlayerEl.focus === "function") {
        try {
          activePlayerEl.focus();
        } catch (e) {
          // Ignore
        }
      }
    }

    function scheduleHudHide() {
      if (hudTimer) clearTimeout(hudTimer);
      if (cursorOnly || menuMode || serverGuideOpen || camServerTipVisible) return;
      hudTimer = setTimeout(hideHudNow, PLAYER_HUD_HIDE_MS);
    }

    function showHud(focusTopbar) {
      if (cursorOnly) return;
      hudVisible = true;
      topbar.classList.remove("tv-player-topbar-hidden");
      bottombar.classList.remove("tv-player-bottombar-hidden");
      hintBar.classList.remove("tv-player-hud-hidden");
      syncApkContext(true);
      if (focusTopbar && !menuMode) {
        if (activePlayerEl && typeof activePlayerEl.blur === "function") {
          try {
            activePlayerEl.blur();
          } catch (e) {
            // Ignore
          }
        }
        try {
          window.focus();
        } catch (e) {
          // Ignore
        }
        applyFocus(false);
      }
      scheduleHudHide();
    }

    var backFocusItem = {
      el: btnBack,
      title: uiText("back"),
      subtitle: uiText("returnToDetails"),
      onActivate: goBack,
    };
    var serversFocusItem = {
      el: btnServers,
      title: uiText("servers"),
      subtitle: uiText("switchServerSub"),
      onActivate: openServerMenu,
    };
    var topbarFocusRow = [backFocusItem, serversFocusItem];
    var subtitlesFocusItem = null;
    if (btnSubtitles) {
      subtitlesFocusItem = {
        el: btnSubtitles,
        title: uiText("subtitlesTitle"),
        subtitle: uiText("subtitlesSub"),
        onActivate: openSubtitleMenu,
      };
      topbarFocusRow.push(subtitlesFocusItem);
    }
    var cursorFocusItem = null;
    if (btnCursor) {
      cursorFocusItem = {
        el: btnCursor,
        title: uiText("playerSettings"),
        subtitle: uiText("playerSettingsSub"),
        onActivate: function () {
          hideHudNow();
          try {
            apkBridge.setCursorMode(true);
          } catch (e) {
            // Ignore
          }
        },
      };
      topbarFocusRow.push(cursorFocusItem);
    }
    var langFocusItem = makeUiLanguageFocusItem(btnLangPlayer);
    topbarFocusRow.push(langFocusItem);
    var reloadFocusItem = {
      el: btnReload,
      title: uiText("reload"),
      subtitle: uiText("reloadSub"),
      onActivate: function () {
        reloadCurrentServer();
      },
    };
    topbarFocusRow.push(reloadFocusItem);
    var guideFocusItem = {
      el: btnGuide,
      title: uiText("guideBtn"),
      subtitle: uiText("guideBtnSub"),
      onActivate: function () {
        if (activeServerGuide) openServerGuide(activeServerGuide);
      },
    };
    topbarFocusRow.push(guideFocusItem);

    var nextServerFocusItem = {
      el: btnNextServer,
      title: uiText("nextServer"),
      subtitle: uiText("nextServerSub"),
      onActivate: function () {
        if (serversList.length === 0) return;
        if (!isSportsPlayer) {
          markSessionServerBroken(kind, currentServerIdx);
        }
        loadServer((currentServerIdx + 1) % serversList.length, true);
      },
    };
    var bottomFocusRow = [nextServerFocusItem];
    var sdFirstFocusItem = null;
    if (btnSdFirst) {
      sdFirstFocusItem = {
        el: btnSdFirst,
        title: sdFirstActive ? uiText("sdFirstOn") : uiText("sdFirstOff"),
        subtitle: uiText("sdFirstSub"),
        onActivate: function () {
          sdFirstActive = !sdFirstActive;
          saveSportsSdFirstPref(sdFirstActive ? "sd" : "hd");
          btnSdFirst.className = "tv-btn " + (sdFirstActive ? "tv-btn-green" : "tv-btn-dark") + " tv-focusable";
          var nextLabel = sdFirstActive ? uiText("sdFirstOn") : uiText("sdFirstOff");
          updateButtonText(btnSdFirst, nextLabel);
          sdFirstFocusItem.title = nextLabel;
          if (rawSportsMirrors.length > 0) {
            serversList = orderSportsMirrors(rawSportsMirrors, sdFirstActive);
            loadServer(0, true);
          }
          applyFocus(false);
        },
      };
      bottomFocusRow.push(sdFirstFocusItem);
    }
    var nextEpisodeFocusItem = null;
    if (btnNextEpisode) {
      nextEpisodeFocusItem = {
        el: btnNextEpisode,
        title: uiText("nextEpisode"),
        subtitle: uiText("nextEpisodeSub"),
        onActivate: function () {
          if (hasNextEpisode) openPlayer(kind, id, nextEpisodeSeason, nextEpisodeNum);
        },
      };
      bottomFocusRow.push(nextEpisodeFocusItem);
    }

    // Language toggle inside the player: relabel everything in place so
    // playback is never restarted by a re-render.
    function applyPlayerLanguage() {
      instructionsTitleEl.textContent = uiText("instrTitle");
      instructionsSubtitleEl.textContent = apkBridge
        ? uiText("instrSubtitleApk")
        : uiText("instrSubtitleBrowser");
      var rowsNow = getInstructionRows();
      instructionRowEls.forEach(function (entry, idx) {
        if (!rowsNow[idx]) return;
        entry.titleEl.textContent = rowsNow[idx].title;
        if (entry.subEl) entry.subEl.textContent = rowsNow[idx].sub;
      });
      tipLeadEl.textContent = apkBridge ? uiText("instrTipLeadApk") : uiText("instrTipLeadBrowser");
      tipRestNode.nodeValue = " " + (apkBridge ? uiText("instrTipApk") : uiText("instrTipBrowser"));
      updateButtonText(btnBackInstr, uiText("back"));
      updateButtonText(btnLangInstr, getTvUiLanguageToggleLabel());
      updateButtonText(btnWatchNow, uiText("watchNow"));
      instructionsBackFocusItem.title = uiText("back");
      instructionsBackFocusItem.subtitle = uiText("returnToDetails");
      instructionsLangFocusItem.title = uiText("language");
      instructionsLangFocusItem.subtitle = uiText("languageSwitchSub");
      instructionsFocusItem.title = uiText("watchNow");
      instructionsFocusItem.subtitle = uiText("startPlayback");

      hintBar.textContent = apkBridge ? uiText("hintApk") : uiText("hintBrowser");
      updateButtonText(btnBack, uiText("back"));
      if (!serversList[currentServerIdx]) {
        updateButtonText(btnServers, uiText("servers"));
        btnServers.title = uiText("servers");
      }
      if (btnSubtitles) {
        updateButtonText(
          btnSubtitles,
          uiText("subPrefix", { label: getTvSubtitleLabel(currentSubLang) })
        );
      }
      if (btnCursor) updateButtonText(btnCursor, uiText("playerSettings"));
      updateButtonText(btnLangPlayer, getTvUiLanguageToggleLabel());
      updateButtonText(btnReload, uiText("reload"));
      updateButtonText(btnGuide, uiText("guideBtn"));
      updateButtonText(btnNextServer, uiText("nextServer"));
      if (btnSdFirst) {
        var sdLabel = sdFirstActive ? uiText("sdFirstOn") : uiText("sdFirstOff");
        updateButtonText(btnSdFirst, sdLabel);
        if (sdFirstFocusItem) {
          sdFirstFocusItem.title = sdLabel;
          sdFirstFocusItem.subtitle = uiText("sdFirstSub");
        }
      }
      if (btnNextEpisode) updateButtonText(btnNextEpisode, uiText("nextEpisode"));

      backFocusItem.title = uiText("back");
      backFocusItem.subtitle = uiText("returnToDetails");
      serversFocusItem.title = uiText("servers");
      serversFocusItem.subtitle = uiText("switchServerSub");
      if (subtitlesFocusItem) {
        subtitlesFocusItem.title = uiText("subtitlesTitle");
        subtitlesFocusItem.subtitle = uiText("subtitlesSub");
      }
      if (cursorFocusItem) {
        cursorFocusItem.title = uiText("playerSettings");
        cursorFocusItem.subtitle = uiText("playerSettingsSub");
      }
      langFocusItem.title = uiText("language");
      langFocusItem.subtitle = uiText("languageSwitchSub");
      reloadFocusItem.title = uiText("reload");
      reloadFocusItem.subtitle = uiText("reloadSub");
      guideFocusItem.title = uiText("guideBtn");
      guideFocusItem.subtitle = uiText("guideBtnSub");
      if (serverGuideOpen && activeServerGuide) {
        var guideBtns = renderServerGuideModal(activeServerGuide);
        registerServerGuideRows(activeServerGuide, guideBtns, 0);
      }
      nextServerFocusItem.title = uiText("nextServer");
      nextServerFocusItem.subtitle = uiText("nextServerSub");
      if (nextEpisodeFocusItem) {
        nextEpisodeFocusItem.title = uiText("nextEpisode");
        nextEpisodeFocusItem.subtitle = uiText("nextEpisodeSub");
      }

      applyFocus(false);
    }
    currentRoute._applyUiLanguage = applyPlayerLanguage;

    function getCursorActionFocusRow() {
      var row = [reloadFocusItem, serversFocusItem];
      if (btnGuide && btnGuide.style.display !== "none") {
        row.push(guideFocusItem);
      }
      return row;
    }

    function registerPlayerRows(row, col) {
      var visibleTop = topbarFocusRow.filter(function (item) {
        return !item.el.style || item.el.style.display !== "none";
      });
      var rows = [visibleTop];
      var visibleBottom = bottomFocusRow.filter(function (item) {
        return !item.el.style || item.el.style.display !== "none";
      });
      if (visibleBottom.length > 0) rows.push(visibleBottom);
      registerRows(rows, row, col);
    }

    function closeMenu(focusColIdx) {
      if (!menuMode) return false;
      menuMode = null;
      serverMenu.style.display = "none";
      serverMenuBackdrop.style.display = "none";
      if (cursorOnly) {
        registerRows([getCursorActionFocusRow()], 0, 1);
        syncApkContext(false);
        scheduleCursorActionsHide();
      } else {
        registerPlayerRows(0, typeof focusColIdx === "number" ? focusColIdx : 1);
        syncApkContext(true);
        scheduleHudHide();
      }
      if (guideSuspendedEmbedUrl && !serverGuideOpen && !serverGuideAutoTimer && activeServerGuide) {
        openServerGuide(activeServerGuide, true);
      }
      return true;
    }

    function onDismissMenuOutside(ev) {
      if (!menuMode) return;
      ev.preventDefault();
      ev.stopPropagation();
      closeMenu(menuMode === "subtitle" ? 2 : 1);
    }
    serverMenuBackdrop.addEventListener("pointerdown", onDismissMenuOutside);
    serverMenuBackdrop.addEventListener("click", onDismissMenuOutside);

    function sendEmbedPlaybackCommand(cmd) {
      if (!activePlayerEl || activePlayerEl.tagName !== "IFRAME") return;
      var win = activePlayerEl.contentWindow;
      if (!win) return;
      var payloads =
        cmd === "pause"
          ? [
              { source: "bingeapi_player_command", command: "pause" },
              { command: "pause" },
              { type: "pause" },
              { action: "pause" },
              { event: "command", func: "pauseVideo", args: [] },
            ]
          : [
              { source: "bingeapi_player_command", command: "play" },
              { command: "play" },
              { type: "play" },
              { action: "play" },
              { event: "command", func: "playVideo", args: [] },
            ];
      for (var pi = 0; pi < payloads.length; pi++) {
        try {
          win.postMessage(payloads[pi], "*");
        } catch (e) {
          // Ignore cross-origin postMessage errors
        }
      }
    }

    function pausePlaybackForGuide(isAutoShow) {
      if (guideSuspendedEmbedUrl) {
        // Already paused/suspended waiting for the user to click "Got it".
        return;
      }
      guidePausedVideo = false;
      guideSuspendedEmbedUrl = "";
      guideSuspendedEmbedFallback = null;
      if (!activePlayerEl) return;
      if (activePlayerEl.tagName === "VIDEO") {
        try {
          if (!activePlayerEl.paused) {
            activePlayerEl.pause();
            guidePausedVideo = true;
          }
        } catch (e) {
          // Ignore
        }
        return;
      }
      if (activePlayerEl.tagName === "IFRAME") {
        sendEmbedPlaybackCommand("pause");
        // On initial auto-show (before the user has started watching), suspend
        // cross-origin embeds so servers that ignore postMessage cannot keep
        // playing audio/video behind the instructions popup.
        if (isAutoShow && currentEmbedUrl && savedEmbedSeconds < 15) {
          guideSuspendedEmbedUrl = currentEmbedUrl;
          guideSuspendedEmbedFallback = function () {
            fallbackFromServer(
              currentServerIdx,
              serversList[currentServerIdx] && serversList[currentServerIdx].label
            );
          };
          clearEmbedLoadTimer();
          mediaSlot.innerHTML = "";
          activePlayerEl = null;
        }
      }
    }

    function resumePlaybackAfterGuide() {
      if (guideSuspendedEmbedUrl) {
        var resumeUrl = guideSuspendedEmbedUrl;
        var resumeCb = guideSuspendedEmbedFallback;
        var resumeCamIdx = guideSuspendedCamServerIdx;
        guideSuspendedEmbedUrl = "";
        guideSuspendedEmbedFallback = null;
        guideSuspendedCamServerIdx = -1;
        if (savedEmbedSeconds >= 5) {
          pendingResume = {
            target: Math.floor(savedEmbedSeconds),
            attempts: 0,
            lastAttemptAt: 0,
            expiresAt: Date.now() + 20000,
          };
        }
        mountEmbed(resumeUrl, resumeCb, true);
        if (resumeCamIdx >= 0 && resumeCb) {
          watchCamServerTelemetry(resumeCamIdx, resumeCb, resumeCb._isStandard ? 6000 : 4500);
          if (!resumeCb._isStandard) {
            showCamServerTip();
          }
        }
        return;
      }
      if (!activePlayerEl) return;
      if (activePlayerEl.tagName === "VIDEO" && guidePausedVideo) {
        guidePausedVideo = false;
        try {
          activePlayerEl.play();
        } catch (e) {
          // Ignore
        }
        return;
      }
      if (activePlayerEl.tagName === "IFRAME") {
        sendEmbedPlaybackCommand("play");
      }
    }

    function closeServerGuide() {
      if (!serverGuideOpen) return false;
      var wasSuspendedForGuide = Boolean(guideSuspendedEmbedUrl);
      var closedGuide = activeServerGuide;
      serverGuideOpen = false;
      serverGuideBackdrop.style.display = "none";
      resumePlaybackAfterGuide();
      if (wasSuspendedForGuide && closedGuide && closedGuide.key === "vidpro") {
        showPlayReminder();
      }
      if (cursorOnly) {
        var cRow = getCursorActionFocusRow();
        registerRows([cRow], 0, cRow.length - 1);
        syncApkContext(false);
        showCursorActions();
      } else {
        registerPlayerRows(0, 0);
        syncApkContext(true);
        scheduleHudHide();
      }
      return true;
    }

    function renderServerGuideModal(guide) {
      serverGuideModal.innerHTML = "";

      var header = el("div", "tv-server-guide-header");
      var headerLeft = el("div", "tv-server-guide-header-text");
      var titleRow = el("div", "tv-server-guide-title-row");
      titleRow.appendChild(el("span", "tv-server-guide-badge", guide.serverName));
      titleRow.appendChild(el("h2", "tv-server-guide-title", uiText("guideTitleSuffix")));
      headerLeft.appendChild(titleRow);
      headerLeft.appendChild(el("p", "tv-server-guide-subtitle", uiText(guide.subtitleKey)));
      header.appendChild(headerLeft);

      var headerActions = el("div", "tv-server-guide-header-actions");
      var btnGuideLang = makePillButton("dark", ICONS.language, getTvUiLanguageToggleLabel());
      btnGuideLang.classList.add("tv-server-guide-lang");
      btnGuideLang._tvBound = true;
      btnGuideLang.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        toggleTvUiLanguage();
      });
      headerActions.appendChild(btnGuideLang);

      var btnCloseX = el("button", "tv-server-guide-x", "✕");
      btnCloseX.type = "button";
      btnCloseX.setAttribute("aria-label", uiText("close"));
      btnCloseX._tvBound = true;
      btnCloseX.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        closeServerGuide();
      });
      headerActions.appendChild(btnCloseX);
      header.appendChild(headerActions);
      serverGuideModal.appendChild(header);

      // Annotated screenshot stage with glowing rings/bracket + elbow connector arrows
      var guideItems = guide.items || [];
      var shotWrap = el("div", "tv-server-guide-shot-wrap");

      var shotFrame = el("div", "tv-server-guide-shot-frame");
      var shotStage = el("div", "tv-server-guide-shot-stage");
      var shotImg = document.createElement("img");
      shotImg.src = guide.image;
      shotImg.alt = guide.serverName + " " + uiText("guideTitleSuffix");
      shotImg.className = "tv-server-guide-shot-img";
      shotStage.appendChild(shotImg);

      guideItems.forEach(function (item) {
        if (item.kind === "bracket") {
          var bracket = el("div", "tv-server-guide-bracket");
          bracket.style.left = item.startPct + "%";
          bracket.style.width = (item.endPct - item.startPct) + "%";
          bracket.appendChild(el("span", "tv-server-guide-spot-num tv-server-guide-bracket-num", String(item.num)));
          shotStage.appendChild(bracket);
        } else {
          var ring = el("div", "tv-server-guide-ring");
          ring.style.left = item.xPct + "%";
          ring.style.top = (item.yPct || 76.4) + "%";
          if (typeof guide.ringWidthPct === "number") {
            ring.style.width = guide.ringWidthPct + "%";
          }
          ring.appendChild(el("span", "tv-server-guide-spot-num tv-server-guide-ring-num", String(item.num)));
          shotStage.appendChild(ring);
        }
      });

      shotFrame.appendChild(shotStage);

      // Route top-row / center icon connectors cleanly down to the bottom edge
      var topPathsHtml = "";
      guideItems.forEach(function (item) {
        if (!item.topIcon) return;
        var sxTop = Math.round(item.xPct * 10 * 10) / 10;
        var edgeX = Math.round(((typeof item.edgeXPct === "number" ? item.edgeXPct : 0.7) * 10) * 10) / 10;
        var startYTop = Math.round(((item.yPct || 15) * 3) * 10) / 10 + 18;
        if (Math.abs(edgeX - sxTop) < 1) {
          topPathsHtml +=
            '<line x1="' + sxTop + '" y1="' + startYTop + '" x2="' + sxTop + '" y2="300" stroke="#60a5fa" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round"/>';
          return;
        }
        var turnY = Math.round(((typeof item.turnYPct === "number" ? item.turnYPct : 44) * 3) * 10) / 10;
        var dirTop = edgeX < sxTop ? -1 : 1;
        var rTop = Math.min(8, Math.abs(edgeX - sxTop) / 2);
        var dTop =
          "M " + sxTop + " " + startYTop + " " +
          "L " + sxTop + " " + (turnY - rTop) + " " +
          "Q " + sxTop + " " + turnY + " " + (sxTop + dirTop * rTop) + " " + turnY + " " +
          "L " + (edgeX - dirTop * rTop) + " " + turnY + " " +
          "Q " + edgeX + " " + turnY + " " + edgeX + " " + (turnY + rTop) + " " +
          "L " + edgeX + " 300";
        topPathsHtml +=
          '<path d="' + dTop + '" fill="none" stroke="#60a5fa" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round"/>';
      });
      if (topPathsHtml) {
        var topConnHost = el("div", "tv-server-guide-top-connectors");
        topConnHost.setAttribute("aria-hidden", "true");
        topConnHost.innerHTML =
          '<svg class="tv-server-guide-top-connectors-svg" viewBox="0 0 1000 300" preserveAspectRatio="none">' +
            topPathsHtml +
          '</svg>';
        shotFrame.appendChild(topConnHost);
      }

      shotWrap.appendChild(shotFrame);

      // SVG elbow connector arrows from each numbered hotspot down to its matching card
      var count = guideItems.length;
      if (count > 0) {
        var maxLane = 0;
        for (var li = 0; li < count; li++) {
          if (typeof guideItems[li].lane === "number" && guideItems[li].lane > maxLane) {
            maxLane = guideItems[li].lane;
          }
        }
        var svgW = 1000;
        var svgH = Math.max(92, 18 + maxLane * 12 + 24);
        var pathsHtml = "";
        for (var gi = 0; gi < count; gi++) {
          var gItem = guideItems[gi];
          var startXPct = gItem.topIcon && typeof gItem.edgeXPct === "number" ? gItem.edgeXPct : gItem.xPct;
          var sx = Math.round(startXPct * 10 * 10) / 10;
          var tx = Math.round((((gi + 0.5) / count) * svgW) * 10) / 10;
          var endY = svgH - 8;
          if (typeof gItem.lane === "number") {
            var laneY = 18 + gItem.lane * 12;
            var dir = tx < sx ? -1 : 1;
            var r = Math.min(8, Math.abs(tx - sx) / 2);
            var d =
              "M " + sx + " 0 " +
              "L " + sx + " " + (laneY - r) + " " +
              "Q " + sx + " " + laneY + " " + (sx + dir * r) + " " + laneY + " " +
              "L " + (tx - dir * r) + " " + laneY + " " +
              "Q " + tx + " " + laneY + " " + tx + " " + (laneY + r) + " " +
              "L " + tx + " " + endY;
            pathsHtml += '<path d="' + d + '" fill="none" stroke="#60a5fa" stroke-width="2" stroke-linecap="round"/>';
          } else {
            pathsHtml +=
              '<line x1="' + sx + '" y1="0" x2="' + tx + '" y2="' + endY + '" stroke="#60a5fa" stroke-width="2" stroke-linecap="round"/>';
          }
          pathsHtml +=
            '<polygon points="' + (tx - 5.5) + ',' + (endY - 2) + ' ' + (tx + 5.5) + ',' + (endY - 2) + ' ' + tx + ',' + svgH + '" fill="#60a5fa"/>';
        }
        var connHost = el("div", "tv-server-guide-connectors");
        connHost.setAttribute("aria-hidden", "true");
        connHost.innerHTML =
          '<svg class="tv-server-guide-connectors-svg" viewBox="0 0 ' + svgW + ' ' + svgH + '" preserveAspectRatio="xMidYMid meet">' +
            pathsHtml +
          '</svg>';
        shotWrap.appendChild(connHost);
      }

      serverGuideModal.appendChild(shotWrap);

      // Numbered legend cards in a single row matching the connector targets
      var grid = el("div", "tv-server-guide-grid");
      grid.style.gridTemplateColumns = "repeat(" + Math.max(1, count) + ", minmax(0, 1fr))";
      guideItems.forEach(function (item) {
        var card = el("div", "tv-server-guide-card");
        card.appendChild(el("span", "tv-server-guide-card-num", String(item.num)));
        card.appendChild(el("div", "tv-server-guide-card-title", uiText(item.titleKey)));
        card.appendChild(el("div", "tv-server-guide-card-desc", uiText(item.descKey)));
        if (item.tagKey) {
          card.appendChild(el("span", "tv-server-guide-card-tag", uiText(item.tagKey)));
        }
        grid.appendChild(card);
      });
      serverGuideModal.appendChild(grid);

      // Footer
      var footer = el("div", "tv-server-guide-footer");
      if (guide.stuckLeadKey && guide.stuckBodyKey) {
        var stuckBox = el("div", "tv-server-guide-stuck");
        stuckBox.appendChild(el("strong", "tv-server-guide-stuck-lead", uiText(guide.stuckLeadKey)));
        stuckBox.appendChild(document.createTextNode(" " + uiText(guide.stuckBodyKey)));
        footer.appendChild(stuckBox);
      }
      var footerRight = el("div", "tv-server-guide-footer-right");
      footerRight.appendChild(el("span", "tv-server-guide-tip", uiText("guideReopenTip")));
      var btnGotIt = makePillButton("primary", "", uiText("guideGotIt"));
      btnGotIt.classList.add("tv-server-guide-gotit");
      btnGotIt._tvBound = true;
      btnGotIt.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        closeServerGuide();
      });
      footerRight.appendChild(btnGotIt);
      footer.appendChild(footerRight);
      serverGuideModal.appendChild(footer);

      return { btnGotIt: btnGotIt, btnLang: btnGuideLang };
    }

    function registerServerGuideRows(guide, guideBtns, focusRowIdx) {
      registerRows(
        [
          [makeUiLanguageFocusItem(guideBtns.btnLang)],
          [
            {
              el: guideBtns.btnGotIt,
              title: uiText("guideGotIt"),
              subtitle: guide.serverName,
              onActivate: closeServerGuide,
            },
          ],
        ],
        typeof focusRowIdx === "number" ? focusRowIdx : 1,
        0
      );
    }

    function clearServerGuideAutoTimer() {
      if (serverGuideAutoTimer) {
        clearTimeout(serverGuideAutoTimer);
        serverGuideAutoTimer = null;
      }
    }

    function openServerGuide(guide, isAutoShow) {
      if (!guide || token !== renderToken) return;
      clearServerGuideAutoTimer();
      hidePlayReminder();
      hideCamServerTip();
      if (menuMode) closeMenu();
      activeServerGuide = guide;
      serverGuideOpen = true;
      pausePlaybackForGuide(Boolean(isAutoShow));
      if (cursorOnly) {
        if (cursorActionsTimer) {
          clearTimeout(cursorActionsTimer);
          cursorActionsTimer = null;
        }
        if (cursorActions) {
          cursorActions.classList.remove("tv-cursor-player-actions-hidden");
          cursorActions.classList.remove("tv-cursor-player-actions-idle");
        }
        if (cursorHoverZone) {
          cursorHoverZone.classList.remove("tv-cursor-player-hover-zone-active");
        }
        syncApkContext(true);
        if (!apkBridge) ensurePlayerGuard();
        if (activePlayerEl && typeof activePlayerEl.blur === "function") {
          try {
            activePlayerEl.blur();
          } catch (e) {
            // Ignore blur errors
          }
        }
        try {
          window.focus();
        } catch (e) {
          // Ignore focus errors
        }
      } else {
        if (hudTimer) clearTimeout(hudTimer);
        syncApkContext(true);
      }

      var guideBtns = renderServerGuideModal(guide);
      serverGuideBackdrop.style.display = "flex";
      registerServerGuideRows(guide, guideBtns, 1);
    }

    function syncServerGuideForActiveServer(serverLabel, autoShow) {
      clearServerGuideAutoTimer();
      var guide = getServerGuideConfig(serverLabel);
      activeServerGuide = guide;
      if (guide) {
        btnGuide.style.display = "";
        if (cursorOnly && !menuMode && !serverGuideOpen) {
          registerRows([getCursorActionFocusRow()], 0, 1);
        }
        if (autoShow) {
          var targetKey = guide.key;
          serverGuideAutoTimer = setTimeout(function () {
            serverGuideAutoTimer = null;
            if (
              token !== renderToken ||
              menuMode ||
              serverGuideOpen ||
              !activeServerGuide ||
              activeServerGuide.key !== targetKey
            ) {
              return;
            }
            openServerGuide(activeServerGuide, true);
          }, SERVER_GUIDE_AUTO_SHOW_DELAY_MS);
        }
      } else {
        btnGuide.style.display = "none";
        if (serverGuideOpen) closeServerGuide();
      }
    }

    serverGuideModal.addEventListener("pointerdown", function (ev) {
      ev.stopPropagation();
    });
    serverGuideModal.addEventListener("click", function (ev) {
      ev.stopPropagation();
    });
    serverGuideBackdrop.addEventListener("pointerdown", function (ev) {
      if (ev.target === serverGuideBackdrop) {
        ev.preventDefault();
        ev.stopPropagation();
        closeServerGuide();
      }
    });
    serverGuideBackdrop.addEventListener("click", function (ev) {
      if (ev.target === serverGuideBackdrop) {
        ev.preventDefault();
        ev.stopPropagation();
        closeServerGuide();
      }
    });

    var currentAudioPref = kind === "anime" ? getAnimeAudioPref() : "sub";
    var triedServers = {};
    var embedLoadTimer = null;
    var camTelemetryCleanup = null;
    var currentEmbedUrl = "";
    var savedEmbedSeconds = 0;
    var savedEmbedDuration = 0;
    var lastSavedUiSeconds = 0;
    var pendingResume = null;
    var cwKey =
      kind === "movie" || kind === "series" || kind === "anime"
        ? kind + "-" + id
        : "";
    var cwMeta = null;
    var updateLivePlayerQuality = null;
    var cwEnded = false;
    var lastCwPersistAt = 0;

    function persistContinueProgress(force) {
      if (!cwKey || !cwMeta || cwEnded) return;
      var now = Date.now();
      if (!force && now - lastCwPersistAt < 10000) return;
      lastCwPersistAt = now;
      var curSecs = Math.floor(savedEmbedSeconds);
      var durSecs = Math.floor(savedEmbedDuration);
      if (durSecs > 0 && curSecs >= durSecs * 0.95) {
        removeTvContinueWatching(cwKey);
        return;
      }
      upsertTvContinueWatching({
        key: cwKey,
        id: cwMeta.id,
        kind: kind,
        title: cwMeta.title,
        poster: cwMeta.poster,
        backdrop: cwMeta.backdrop,
        year: cwMeta.year,
        genre: cwMeta.genre,
        rating: cwMeta.rating,
        href: cwMeta.href,
        subtitle: cwMeta.subtitle,
        season: cwMeta.season,
        episode: cwMeta.episode,
        currentTime: curSecs,
        duration: durSecs,
      });
    }

    function syncReloadButtonLabel() {
      var label = formatTvResumeTime(savedEmbedSeconds);
      updateButtonText(
        btnReload,
        label ? uiText("reload") + " · " + label : uiText("reload")
      );
    }

    function sendBingeSeek(targetSeconds) {
      if (!activePlayerEl || activePlayerEl.tagName !== "IFRAME") return;
      var win = activePlayerEl.contentWindow;
      if (!win) return;
      try {
        win.postMessage(
          {
            source: "bingeapi_player_command",
            command: "seek",
            value: Math.floor(targetSeconds),
          },
          "*"
        );
      } catch (e) {
        // Ignore cross-origin postMessage errors
      }
    }

    function onEmbedMessage(ev) {
      if (token !== renderToken) return;
      if (
        activePlayerEl &&
        activePlayerEl.tagName === "IFRAME" &&
        activePlayerEl.contentWindow &&
        ev.source &&
        ev.source !== activePlayerEl.contentWindow
      ) {
        return;
      }

      var parsed = parseTvEmbedMessage(ev.data);
      if (!parsed) return;

      if (
        parsed.event === "play" ||
        parsed.event === "playing" ||
        (parsed.event === "timeupdate" && parsed.seconds !== null && parsed.seconds > 0)
      ) {
        hidePlayReminder();
      }

      if (parsed.event === "duration" && parsed.seconds && parsed.seconds > 0) {
        savedEmbedDuration = parsed.seconds;
      }

      if (parsed.event === "ended") {
        cwEnded = true;
        if (cwKey) removeTvContinueWatching(cwKey);
        savedEmbedSeconds = 0;
        lastSavedUiSeconds = 0;
        pendingResume = null;
        syncReloadButtonLabel();
        return;
      }

      if (pendingResume) {
        var now = Date.now();
        if (now > pendingResume.expiresAt) {
          pendingResume = null;
        } else {
          if (
            (parsed.event === "time" || parsed.event === "seek") &&
            parsed.seconds !== null &&
            Math.abs(parsed.seconds - pendingResume.target) <= 8
          ) {
            pendingResume = null;
            savedEmbedSeconds = parsed.seconds;
            lastSavedUiSeconds = parsed.seconds;
            syncReloadButtonLabel();
            return;
          }
          if (
            parsed.isBingeApi &&
            (parsed.event === "duration" || parsed.event === "play" || parsed.event === "time") &&
            pendingResume.attempts < 4 &&
            now - pendingResume.lastAttemptAt >= 600
          ) {
            pendingResume.attempts += 1;
            pendingResume.lastAttemptAt = now;
            sendBingeSeek(pendingResume.target);
          }
          return;
        }
      }

      if (
        (parsed.event === "time" || parsed.event === "timeupdate" || parsed.event === "seek") &&
        parsed.seconds !== null &&
        parsed.seconds >= 5
      ) {
        if (
          savedEmbedDuration > 0 &&
          parsed.seconds > Math.max(savedEmbedDuration * 0.95, savedEmbedDuration - 30)
        ) {
          cwEnded = true;
          if (cwKey) removeTvContinueWatching(cwKey);
          savedEmbedSeconds = 0;
          lastSavedUiSeconds = 0;
          syncReloadButtonLabel();
          return;
        }
        cwEnded = false;
        savedEmbedSeconds = parsed.seconds;
        if (parsed.event === "seek" || Math.abs(parsed.seconds - lastSavedUiSeconds) >= 5) {
          lastSavedUiSeconds = parsed.seconds;
          syncReloadButtonLabel();
        }
        persistContinueProgress(parsed.event === "seek");
      }
    }

    window.addEventListener("message", onEmbedMessage);

    function reloadCurrentServer() {
      if (token !== renderToken) return;
      if (activePlayerEl && activePlayerEl.tagName === "VIDEO" && isFinite(activePlayerEl.currentTime)) {
        if (activePlayerEl.currentTime >= 5) {
          savedEmbedSeconds = activePlayerEl.currentTime;
          lastSavedUiSeconds = savedEmbedSeconds;
          syncReloadButtonLabel();
        }
      }
      var target = Math.floor(savedEmbedSeconds);
      if (target >= 5) {
        pendingResume = {
          target: target,
          attempts: 0,
          lastAttemptAt: 0,
          expiresAt: Date.now() + 25000,
        };
      } else {
        pendingResume = null;
      }
      if (currentEmbedUrl) {
        mountEmbed(currentEmbedUrl, function () {
          fallbackFromServer(
            currentServerIdx,
            serversList[currentServerIdx] && serversList[currentServerIdx].label
          );
        });
      } else {
        loadServer(currentServerIdx, true, true);
      }
    }

    var embedPlayTimers = [];

    function clearEmbedPlayTimers() {
      for (var ti = 0; ti < embedPlayTimers.length; ti++) {
        clearTimeout(embedPlayTimers[ti]);
      }
      embedPlayTimers = [];
    }

    function clearCamTelemetryWatch() {
      if (camTelemetryCleanup) {
        camTelemetryCleanup();
        camTelemetryCleanup = null;
      }
    }

    function watchCamServerTelemetry(expectedIdx, onFailover, timeoutMs) {
      clearCamTelemetryWatch();
      var effectiveTimeout = typeof timeoutMs === "number" && timeoutMs > 0 ? timeoutMs : 4500;
      var camReadyEvents = {
        playing: true,
        loadeddata: true,
        canplay: true,
        loadedmetadata: true,
      };
      var camNumericEvents = {
        duration: true,
        time: true,
        timeupdate: true,
      };
      var camErrorEvents = {
        error: true,
        fatal: true,
        not_found: true,
        unavailable: true,
        no_sources: true,
        nosources: true,
        no_streaming_sources: true,
        media_error: true,
        stream_error: true,
        playback_error: true,
        load_error: true,
      };
      var camEmitsTelemetry =
        kind === "anime" ? expectedIdx === 1 : expectedIdx === 0 || expectedIdx === 3;
      var camTelemetryTimer = null;
      var onCamMessage = function (ev) {
        if (token !== renderToken || currentServerIdx !== expectedIdx) {
          clearCamTelemetryWatch();
          return;
        }
        if (activePlayerEl && activePlayerEl.contentWindow && ev.source !== activePlayerEl.contentWindow) {
          return;
        }
        var payload = ev.data;
        if (typeof payload === "string") {
          try {
            payload = JSON.parse(payload);
          } catch (_e) {
            return;
          }
        }
        if (!payload || typeof payload !== "object") return;
        var detectedTier = parseTvEmbedResolutionEvent(payload);
        if (detectedTier && typeof updateLivePlayerQuality === "function") {
          updateLivePlayerQuality(detectedTier);
        }
        var evName = "";
        var numVal = NaN;
        if (payload.source === "bingeapi_player" && typeof payload.event === "string") {
          evName = payload.event.toLowerCase();
          numVal = Number(payload.info);
        } else if (payload.type === "PLAYER_EVENT" && payload.data && typeof payload.data.event === "string") {
          evName = payload.data.event.toLowerCase();
          numVal = Number(
            payload.data.duration !== undefined
              ? payload.data.duration
              : payload.data.currentTime !== undefined
                ? payload.data.currentTime
                : payload.data.time
          );
        } else if (typeof payload.event === "string") {
          evName = payload.event.toLowerCase();
        }
        if (!evName) return;
        if (camErrorEvents[evName]) {
          clearCamTelemetryWatch();
          if (onFailover) onFailover();
        } else if (camNumericEvents[evName]) {
          if (isFinite(numVal) && numVal > 0) {
            if (typeof updateLivePlayerQuality === "function") {
              updateLivePlayerQuality(detectedTier || "");
            }
            clearCamTelemetryWatch();
          }
        } else if (camReadyEvents[evName]) {
          if (typeof updateLivePlayerQuality === "function") {
            updateLivePlayerQuality(detectedTier || "");
          }
          clearCamTelemetryWatch();
        }
      };
      window.addEventListener("message", onCamMessage);
      if (camEmitsTelemetry) {
        camTelemetryTimer = setTimeout(function () {
          if (token !== renderToken || serverGuideOpen || currentServerIdx !== expectedIdx) {
            clearCamTelemetryWatch();
            return;
          }
          clearCamTelemetryWatch();
          if (onFailover) onFailover();
        }, effectiveTimeout);
      }
      camTelemetryCleanup = function () {
        window.removeEventListener("message", onCamMessage);
        if (camTelemetryTimer) {
          clearTimeout(camTelemetryTimer);
          camTelemetryTimer = null;
        }
      };
    }

    function clearEmbedLoadTimer() {
      clearEmbedPlayTimers();
      clearCamTelemetryWatch();
      hideCamServerTip();
      if (embedLoadTimer) {
        clearTimeout(embedLoadTimer);
        embedLoadTimer = null;
      }
    }

    function buildScrollableMenuList(itemCount) {
      var listEl = el("div", "tv-server-menu-list");
      var showArrows = itemCount > 5;
      var btnUp = null;
      var btnDown = null;

      function updateArrowStates() {
        if (!btnUp || !btnDown) return;
        var canUp = listEl.scrollTop > 2;
        var canDown = listEl.scrollTop + listEl.clientHeight < listEl.scrollHeight - 2;
        btnUp.disabled = !canUp;
        btnDown.disabled = !canDown;
      }

      if (showArrows) {
        btnUp = el("button", "tv-server-scroll-btn", "▲ " + uiText("scrollUp"));
        btnUp.type = "button";
        btnUp.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var step = Math.max(160, Math.round((listEl.clientHeight || 240) * 0.72));
          listEl.scrollTop = Math.max(0, listEl.scrollTop - step);
          updateArrowStates();
        });
        serverMenu.appendChild(btnUp);
      }

      serverMenu.appendChild(listEl);

      if (showArrows) {
        btnDown = el("button", "tv-server-scroll-btn", "▼ " + uiText("scrollDown"));
        btnDown.type = "button";
        btnDown.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var step = Math.max(160, Math.round((listEl.clientHeight || 240) * 0.72));
          listEl.scrollTop = Math.min(listEl.scrollHeight, listEl.scrollTop + step);
          updateArrowStates();
        });
        serverMenu.appendChild(btnDown);
        listEl.addEventListener("scroll", updateArrowStates);
      }

      return { listEl: listEl, updateArrowStates: updateArrowStates };
    }

    function openServerMenu() {
      if (serversList.length === 0) return;
      dismissCamServerTip();
      menuMode = "server";
      if (cursorOnly) {
        if (cursorActionsTimer) {
          clearTimeout(cursorActionsTimer);
          cursorActionsTimer = null;
        }
        if (cursorActions) {
          cursorActions.classList.remove("tv-cursor-player-actions-hidden");
          cursorActions.classList.remove("tv-cursor-player-actions-idle");
        }
        if (cursorHoverZone) {
          cursorHoverZone.classList.remove("tv-cursor-player-hover-zone-active");
        }
        syncApkContext(true);
        if (!apkBridge) ensurePlayerGuard();
        if (activePlayerEl && typeof activePlayerEl.blur === "function") {
          try {
            activePlayerEl.blur();
          } catch (e) {
            // Ignore blur errors
          }
        }
        try {
          window.focus();
        } catch (e) {
          // Ignore focus errors
        }
      } else {
        if (hudTimer) clearTimeout(hudTimer);
        topbar.classList.remove("tv-player-topbar-hidden");
        bottombar.classList.remove("tv-player-bottombar-hidden");
        hintBar.classList.remove("tv-player-hud-hidden");
        syncApkContext(true);
      }
      serverMenu.innerHTML = "";
      serverMenu.appendChild(el("div", "tv-server-menu-title", uiText("selectServer")));
      serverMenu.appendChild(el("div", "tv-server-menu-note", uiText("serverMenuNote")));

      var menuRows = [];
      if (kind === "anime") {
        var audioBar = el("div", "tv-server-audio-row");
        var btnSub = el(
          "button",
          "tv-server-audio-btn" + (currentAudioPref === "sub" ? " tv-server-audio-btn-active" : ""),
          uiText("animeAudioSub")
        );
        btnSub.type = "button";
        var btnDub = el(
          "button",
          "tv-server-audio-btn" + (currentAudioPref === "dub" ? " tv-server-audio-btn-active" : ""),
          uiText("animeAudioDub")
        );
        btnDub.type = "button";
        audioBar.appendChild(btnSub);
        audioBar.appendChild(btnDub);
        serverMenu.appendChild(audioBar);

        var switchAudio = function (nextAudio) {
          currentAudioPref = normalizeAnimeAudioPref(nextAudio);
          setAnimeAudioPref(currentAudioPref);
          triedServers = {};
          var targetIdx = getInitialAnimeServerIndex(serversList, -1, currentAudioPref);
          closeMenu(1);
          loadServer(targetIdx, true);
        };

        menuRows.push([
          {
            el: btnSub,
            title: uiText("animeAudioSub"),
            subtitle: uiText("animeAudioSubHint"),
            onActivate: function () { switchAudio("sub"); },
          },
          {
            el: btnDub,
            title: uiText("animeAudioDub"),
            subtitle: uiText("animeAudioDubHint"),
            onActivate: function () { switchAudio("dub"); },
          },
        ]);
      }

      var serverRowOffset = menuRows.length;
      var scrollArea = buildScrollableMenuList(serversList.length);
      var mainServerCount =
        kind === "movie" || kind === "series"
          ? MOVIE_TV_MAIN_SERVER_COUNT
          : kind === "anime"
            ? ANIME_MAIN_SERVER_COUNT
            : 0;
      var showMainAltSections = mainServerCount > 0;
      serversList.forEach(function (srv, idx) {
        if (showMainAltSections && idx === 0) {
          scrollArea.listEl.appendChild(
            el("div", "tv-server-section-label", "Main Servers (Default)")
          );
        } else if (showMainAltSections && idx === mainServerCount) {
          scrollArea.listEl.appendChild(
            el("div", "tv-server-section-label tv-server-section-label-ads", "Alternative Servers (Full of Ads)")
          );
        }
        var isAltAds = showMainAltSections && idx >= mainServerCount;
        var isDead = !showMainAltSections && Array.isArray(deadServerIdx) && deadServerIdx.indexOf(idx) !== -1;
        var btn = el(
          "button",
          "tv-server-item" +
            (idx === currentServerIdx ? " tv-server-item-active" : "") +
            (isAltAds ? " tv-server-item-alt" : "") +
            (isDead ? " tv-server-item-dead" : ""),
          (idx + 1) + ". " + srv.label + (isDead ? uiText("unavailableSuffix") : "")
        );
        btn.type = "button";
        scrollArea.listEl.appendChild(btn);
        menuRows.push([
          {
            el: btn,
            title: srv.label,
            subtitle: isDead
              ? uiText("serverUnavailableSub")
              : idx === currentServerIdx
                ? uiText("currentServerSub")
                : uiText("switchServer"),
            onActivate: function () {
              triedServers = {};
              if (kind === "anime") {
                currentAudioPref = isAnimeDubServer(srv.label) ? "dub" : "sub";
                setAnimeAudioPref(currentAudioPref);
              }
              closeMenu(1);
              loadServer(idx, true);
            },
          },
        ]);
      });

      serverMenuBackdrop.style.display = "block";
      serverMenu.style.display = "flex";
      registerRows(
        menuRows,
        clamp(currentServerIdx + serverRowOffset, 0, menuRows.length - 1),
        0
      );
      setTimeout(scrollArea.updateArrowStates, 0);
    }

    function openSubtitleMenu() {
      if (!supportsSubtitleMenu) return;
      menuMode = "subtitle";
      if (hudTimer) clearTimeout(hudTimer);
      topbar.classList.remove("tv-player-topbar-hidden");
      bottombar.classList.remove("tv-player-bottombar-hidden");
      hintBar.classList.remove("tv-player-hud-hidden");
      syncApkContext(true);
      serverMenu.innerHTML = "";
      serverMenu.appendChild(el("div", "tv-server-menu-title", uiText("subtitleLanguage")));
      if (!supportsSubtitlesCurrent) {
        serverMenu.appendChild(
          el(
            "div",
            "tv-server-menu-note",
            uiText("subtitleIgnoresNote")
          )
        );
      }

      var menuRows = [];
      var activeLangIdx = 0;
      var scrollArea = buildScrollableMenuList(TV_SUBTITLE_LANGUAGES.length);
      TV_SUBTITLE_LANGUAGES.forEach(function (lang, idx) {
        var isActive = lang.code === currentSubLang;
        if (isActive) activeLangIdx = idx;
        var btn = el(
          "button",
          "tv-server-item" + (isActive ? " tv-server-item-active" : ""),
          lang.label + (isActive ? " ✓" : "")
        );
        btn.type = "button";
        scrollArea.listEl.appendChild(btn);
        menuRows.push([
          {
            el: btn,
            title: lang.label,
            subtitle: uiText("reloadWithSub", { label: lang.label }),
            onActivate: function () {
              currentSubLang = lang.code;
              try {
                window.localStorage.setItem(SUBTITLE_LANG_KEY, currentSubLang);
              } catch (e) {
                // Ignore storage errors
              }
              updateButtonText(
                btnSubtitles,
                uiText("subPrefix", { label: getTvSubtitleLabel(currentSubLang) })
              );
              closeMenu(2);
              loadServer(currentServerIdx, true);
            },
          },
        ]);
      });

      serverMenuBackdrop.style.display = "block";
      serverMenu.style.display = "flex";
      registerRows(menuRows, clamp(activeLangIdx, 0, menuRows.length - 1), 0);
      setTimeout(scrollArea.updateArrowStates, 0);
    }

    // Instructions own focus first (default: Watch now); HUD rows register on dismiss.
    if (cursorOnly) {
      registerRows([[reloadFocusItem, serversFocusItem]], 0, 1);
      if (!apkBridge) ensurePlayerGuard();
    } else if (instructionsOpen) {
      registerRows([instructionsFocusRow], 0, 2);
    } else {
      registerPlayerRows(0, 0);
    }
    syncApkContext(false);

    // APK: double-Back exits the player (native side owns the confirm).
    window.__arvlTvExitPlayer = function () {
      if (token !== renderToken) return;
      goBack();
    };

    // APK media-key routing while the HUD owns focus.
    window.__arvlTvMediaKey = function (mediaAction) {
      if (token !== renderToken) return;
      if (currentRoute && currentRoute._onMediaKey) currentRoute._onMediaKey(mediaAction);
    };

    // Two-stage Back: close guide / menu → close HUD (refocus player) → exit player.
    // Before playback starts, Back simply leaves (instructions are showing).
    currentRoute._onBack = function () {
      if (serverGuideOpen) {
        return closeServerGuide();
      }
      if (menuMode) {
        var colToRestore = menuMode === "subtitle" ? 2 : 1;
        return closeMenu(colToRestore);
      }
      if (cursorOnly || instructionsOpen) return false;
      hasPlayerGuard = false;
      ensurePlayerGuard();
      if (hudVisible) {
        hideHudNow();
        return true;
      }
      showHud(true);
      return true;
    };

    // Direct <video> owns left/right (native seek) while the HUD is hidden.
    currentRoute._onPlayerArrow = function (arrowAction) {
      if (menuMode || hudVisible) return false;
      if (!activePlayerEl || activePlayerEl.tagName !== "VIDEO") return false;
      return arrowAction === "left" || arrowAction === "right";
    };

    // Dedicated media keys: full control for direct <video>; for embedded
    // iframes the key is left to the embed (handled there when focused).
    currentRoute._onMediaKey = function (mediaAction) {
      if (!activePlayerEl || activePlayerEl.tagName !== "VIDEO") return false;
      try {
        if (mediaAction === "playpause") {
          if (activePlayerEl.paused) activePlayerEl.play();
          else activePlayerEl.pause();
        } else if (mediaAction === "ff") {
          var ffTo = activePlayerEl.currentTime + 10;
          if (isFinite(activePlayerEl.duration)) ffTo = Math.min(ffTo, activePlayerEl.duration);
          activePlayerEl.currentTime = ffTo;
        } else if (mediaAction === "rew") {
          activePlayerEl.currentTime = Math.max(0, activePlayerEl.currentTime - 10);
        } else {
          return false;
        }
      } catch (e) {
        return false;
      }
      if (!hudVisible) showHud(false);
      return true;
    };

    // Returns true when the key must be swallowed (it woke the HUD, or it
    // was consumed for direct-video play/pause) so it does not also
    // navigate focus or activate a HUD button.
    currentRoute._onAnyKey = function (event) {
      if (cursorOnly) {
        showCursorActions();
        if (apkBridge && !apkCursorActive && !serverGuideOpen && !menuMode) {
          return classifyRemoteKey(event) !== "back";
        }
        return false; // native cursor owns the remote
      }
      var act = classifyRemoteKey(event);
      if (act === "back") return false; // handled by _onBack / goBack
      if (instructionsOpen) return false; // keys belong to the Watch button
      var isVideo = activePlayerEl && activePlayerEl.tagName === "VIDEO";
      if (!hudVisible) {
        if (isVideo && act === "ok") {
          try {
            if (activePlayerEl.paused) activePlayerEl.play();
            else activePlayerEl.pause();
          } catch (e) {
            // Ignore
          }
          showHud(false);
          return true;
        }
        showHud(false);
        return true;
      }
      if (!menuMode) scheduleHudHide();
      return false;
    };

    window.__arvlTvRemoteActivity = function () {
      showCursorActions();
    };

    var onPointerMove = function () {
      if (cursorOnly) {
        showCursorActions();
      } else {
        showHud(false);
      }
    };
    window.addEventListener("mousemove", onPointerMove, { passive: true });
    if (cursorOnly) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("touchstart", onPointerMove, { passive: true });
    }

    activeCleanup = function () {
      persistContinueProgress(true);
      if (hudTimer) clearTimeout(hudTimer);
      if (cursorActionsTimer) clearTimeout(cursorActionsTimer);
      if (cursorActionsDelayTimer) clearTimeout(cursorActionsDelayTimer);
      clearServerGuideAutoTimer();
      hidePlayReminder();
      hideCamServerTip();
      clearEmbedLoadTimer();
      if (activeHlsInstance) {
        try {
          activeHlsInstance.destroy();
        } catch (e) {
          // Ignore
        }
        activeHlsInstance = null;
      }
      window.removeEventListener("mousemove", onPointerMove);
      if (cursorOnly) {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("touchstart", onPointerMove);
      }
      window.removeEventListener("message", onEmbedMessage);
      try {
        delete window.__arvlTvExitPlayer;
        delete window.__arvlTvMediaKey;
        delete window.__arvlTvRemoteActivity;
      } catch (e) {
        window.__arvlTvExitPlayer = undefined;
        window.__arvlTvMediaKey = undefined;
        window.__arvlTvRemoteActivity = undefined;
      }
      apkCursorActive = false;
      if (apkBridge && typeof apkBridge.setPlayerContext === "function") {
        try {
          apkBridge.setPlayerContext(false, false);
        } catch (e) {
          // Ignore
        }
      }
    };

    function mountEmbed(url, onFail, autoPlayOnLoad) {
      currentEmbedUrl = url || "";
      if (activeHlsInstance) {
        try {
          activeHlsInstance.destroy();
        } catch (e) {
          // Ignore
        }
        activeHlsInstance = null;
      }
      mediaSlot.innerHTML = "";
      statusBox.style.display = "none";

      var isDirectVideo = /^[^?#]+\.(mp4|m3u8)(?:[?#]|$)/i.test(url);
      if (isDirectVideo) {
        var video = document.createElement("video");
        video.className = "tv-player-video";
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        video.setAttribute("tabindex", "0");
        video.onerror = function () {
          if (onFail) onFail();
        };
        if (pendingResume && pendingResume.target >= 5) {
          var directResumeTarget = pendingResume.target;
          pendingResume = null;
          video.addEventListener("loadedmetadata", function () {
            try {
              if (!isFinite(video.duration) || directResumeTarget < video.duration - 5) {
                video.currentTime = directResumeTarget;
              }
            } catch (e) {
              // Ignore seek errors
            }
          }, { once: true });
        }
        var isHlsStream = /^[^?#]+\.m3u8(?:[?#]|$)/i.test(url);
        if (isHlsStream && window.Hls && typeof window.Hls.isSupported === "function" && window.Hls.isSupported()) {
          var hls = new window.Hls({
            capLevelToPlayerSize: true,
            startLevel: sdFirstActive || getLowEndMode() ? 0 : -1,
          });
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(window.Hls.Events.MANIFEST_PARSED, function (_ev, data) {
            if ((sdFirstActive || getLowEndMode()) && data && Array.isArray(data.levels) && data.levels.length > 1) {
              var maxIdx = 0;
              for (var li = 0; li < data.levels.length; li++) {
                if (data.levels[li] && data.levels[li].height <= 480) maxIdx = li;
              }
              hls.autoLevelCapping = maxIdx;
            }
            try {
              video.play();
            } catch (e) {
              // Ignore
            }
          });
          hls.on(window.Hls.Events.ERROR, function (_ev, data) {
            if (data && data.fatal && onFail) onFail();
          });
          activeHlsInstance = hls;
        } else {
          video.src = url;
        }
        mediaSlot.appendChild(video);
        activePlayerEl = video;
        syncApkContext(hudVisible);
        try {
          video.focus();
        } catch (e) {
          // Ignore
        }
        scheduleHudHide();
        return;
      }

      var iframe = document.createElement("iframe");
      iframe.className = "tv-player-frame";
      iframe.src = url;
      iframe.title = "ArvlFlix TV Player";
      iframe.allowFullscreen = true;
      iframe.setAttribute("allow", "autoplay; fullscreen; encrypted-media; picture-in-picture");
      if (kind === "sports" || kind === "fixture") {
        iframe.referrerPolicy = "origin";
      }
      iframe.setAttribute("scrolling", "no");
      iframe.setAttribute("tabindex", "0");
      clearEmbedLoadTimer();
      var settled = false;
      var failOnce = function () {
        if (settled || token !== renderToken) return;
        settled = true;
        clearEmbedLoadTimer();
        if (onFail) onFail();
      };
      iframe.onerror = failOnce;
      iframe.onload = function () {
        if (settled || token !== renderToken) return;
        settled = true;
        if (embedLoadTimer) {
          clearTimeout(embedLoadTimer);
          embedLoadTimer = null;
        }
        if (autoPlayOnLoad && activePlayerEl === iframe && !serverGuideOpen) {
          sendEmbedPlaybackCommand("play");
          embedPlayTimers.push(
            setTimeout(function () {
              if (token === renderToken && activePlayerEl === iframe && !serverGuideOpen) {
                sendEmbedPlaybackCommand("play");
              }
            }, 400),
            setTimeout(function () {
              if (token === renderToken && activePlayerEl === iframe && !serverGuideOpen) {
                sendEmbedPlaybackCommand("play");
              }
            }, 1100)
          );
        }
        if (!menuMode && !hudVisible && !cursorOnly) {
          try {
            iframe.focus();
          } catch (e) {
            // Ignore
          }
        }
      };
      embedLoadTimer = setTimeout(failOnce, EMBED_LOAD_TIMEOUT_MS);
      mediaSlot.appendChild(iframe);
      activePlayerEl = iframe;
      syncApkContext(hudVisible);
      scheduleHudHide();
    }

    function fallbackFromServer(failedIdx, failedLabel) {
      triedServers[failedIdx] = true;
      markSessionServerBroken(kind, failedIdx);
      var nextIdx = getNextFallbackServerIndex(
        kind,
        failedIdx,
        serversList,
        triedServers,
        currentAudioPref
      );
      if (nextIdx !== -1 && serversList[nextIdx]) {
        statusBox.style.display = "block";
        statusBox.textContent = uiText("switchingNextServer", {
          label: failedLabel || "",
          next: serversList[nextIdx].label,
        });
        loadServer(nextIdx, true);
      } else {
        statusBox.style.display = "block";
        statusBox.textContent = uiText("allServersFailed");
        showHud(true);
      }
    }

    function loadServer(idx, manual, preserveResume, camFailoverCb) {
      if (token !== renderToken) return;
      clearEmbedLoadTimer();
      clearServerGuideAutoTimer();
      hidePlayReminder();
      hideCamServerTip();
      guideSuspendedEmbedUrl = "";
      guideSuspendedEmbedFallback = null;
      guideSuspendedCamServerIdx = -1;
      if (!preserveResume) {
        pendingResume = null;
        savedEmbedSeconds = 0;
        savedEmbedDuration = 0;
        lastSavedUiSeconds = 0;
        syncReloadButtonLabel();
        mediaSlot.innerHTML = "";
        activePlayerEl = null;
      }
      if (idx < 0 || idx >= serversList.length) {
        statusBox.style.display = "block";
        statusBox.textContent = uiText("noWorkingServer");
        showHud(true);
        return;
      }

      currentServerIdx = idx;
      triedServers[idx] = true;
      var srv = serversList[idx];
      var isSportsKind = kind === "sports" || kind === "fixture";
      updateButtonText(
        btnServers,
        uiText("serverColon", {
          label: isSportsKind ? formatShortSportsServerLabel(srv.label) : srv.label,
        })
      );
      btnServers.title = uiText("serverColon", { label: srv.label });
      statusBox.style.display = "block";
      statusBox.textContent = uiText("connectingTo", { label: srv.label });

      if (kind === "sports" || kind === "fixture") {
        mountEmbed(srv.url, function () {
          if (!manual && idx + 1 < serversList.length) {
            loadServer(idx + 1, false);
          } else {
            statusBox.style.display = "block";
            statusBox.textContent = uiText("serverFailed", { label: srv.label });
            showHud(true);
          }
        });
        return;
      }

      var queryStr = buildUniversalPlayerQuery(
        kind,
        universalId,
        season,
        episode,
        idx,
        manual,
        currentSubLang
      );

      fetch("/api/universal?" + queryStr)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (token !== renderToken) return;
          if (data && data.success && data.url) {
            if (typeof data.serverIndex === "number" && serversList[data.serverIndex]) {
              currentServerIdx = data.serverIndex;
              triedServers[currentServerIdx] = true;
              var currentSrvLabel = serversList[currentServerIdx].label;
              updateButtonText(
                btnServers,
                uiText("serverColon", {
                  label:
                    kind === "sports" || kind === "fixture"
                      ? formatShortSportsServerLabel(currentSrvLabel)
                      : currentSrvLabel,
                })
              );
              btnServers.title = uiText("serverColon", { label: currentSrvLabel });
            }
            if (Array.isArray(data.availableServerIndices)) availableServerIdx = data.availableServerIndices;
            if (Array.isArray(data.deadServerIndices)) deadServerIdx = data.deadServerIndices;
            supportsSubtitlesCurrent =
              typeof data.supportsSubtitles === "boolean"
                ? data.supportsSubtitles
                : tvServerSupportsSubtitles(serversList[currentServerIdx] && serversList[currentServerIdx].label);
            if (kind === "movie" || kind === "series" || kind === "anime") {
              setPreferredTvServer(kind, currentServerIdx);
            }
            if (kind === "anime" && serversList[currentServerIdx]) {
              currentAudioPref = isAnimeDubServer(serversList[currentServerIdx].label) ? "dub" : "sub";
              setAnimeAudioPref(currentAudioPref);
            }
            var activeLabel = serversList[currentServerIdx] && serversList[currentServerIdx].label;
            var activeGuideCfg =
              kind === "movie" || kind === "series" || kind === "anime"
                ? getServerGuideConfig(activeLabel)
                : null;
            var embedFallbackCb = camFailoverCb || function () {
              fallbackFromServer(currentServerIdx, activeLabel);
            };
            if (activeGuideCfg && !preserveResume) {
              // Keep video paused/suspended during the 1s delay and while the
              // guide popup is open; playback starts when the user clicks "Got it".
              currentEmbedUrl = data.url;
              guideSuspendedEmbedUrl = data.url;
              guideSuspendedEmbedFallback = embedFallbackCb;
              guideSuspendedCamServerIdx = camFailoverCb ? currentServerIdx : -1;
              mediaSlot.innerHTML = "";
              activePlayerEl = null;
              syncServerGuideForActiveServer(activeLabel, true);
              syncApkContext(false);
            } else {
              guideSuspendedEmbedUrl = "";
              guideSuspendedEmbedFallback = null;
              guideSuspendedCamServerIdx = -1;
              mountEmbed(data.url, embedFallbackCb);
              syncServerGuideForActiveServer(activeLabel, false);
              if (camFailoverCb) {
                watchCamServerTelemetry(currentServerIdx, embedFallbackCb, camFailoverCb._isStandard ? 6000 : 4500);
                if (!camFailoverCb._isStandard) {
                  showCamServerTip();
                }
              }
            }
            return;
          }
          var failedIdx = typeof data.serverIndex === "number" ? data.serverIndex : idx;
          fallbackFromServer(failedIdx, serversList[failedIdx] && serversList[failedIdx].label);
        })
        .catch(function () {
          if (token !== renderToken) return;
          fallbackFromServer(idx, srv && srv.label);
        });
    }

    // Separate server-selection path exclusively for CAM titles: scans main servers
    // and plays the best working, highest-quality stream. Regular titles use loadServer directly.
    function loadBestCamServer(fallbackIdx, fallbackExplicit, preserveResume) {
      statusBox.style.display = "block";
      statusBox.textContent = uiText("scanningCamServers");

      var camQueryStr = buildCamUniversalPlayerQuery(
        kind,
        universalId,
        season,
        episode,
        currentSubLang,
        kind === "anime" ? currentAudioPref : undefined
      );

      fetch("/api/universal?" + camQueryStr)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (token !== renderToken) return;
          if (data && data.success && data.url) {
            var resolvedIdx =
              typeof data.serverIndex === "number" && serversList[data.serverIndex]
                ? data.serverIndex
                : 0;
            currentServerIdx = resolvedIdx;
            triedServers[resolvedIdx] = true;
            var currentSrvLabel = serversList[resolvedIdx] ? serversList[resolvedIdx].label : "Server";
            updateButtonText(btnServers, uiText("serverColon", { label: currentSrvLabel }));
            btnServers.title = uiText("serverColon", { label: currentSrvLabel });
            if (Array.isArray(data.availableServerIndices)) availableServerIdx = data.availableServerIndices;
            if (Array.isArray(data.deadServerIndices)) deadServerIdx = data.deadServerIndices;
            supportsSubtitlesCurrent =
              typeof data.supportsSubtitles === "boolean"
                ? data.supportsSubtitles
                : tvServerSupportsSubtitles(currentSrvLabel);
            if (kind === "anime" && serversList[resolvedIdx]) {
              currentAudioPref = isAnimeDubServer(currentSrvLabel) ? "dub" : "sub";
              setAnimeAudioPref(currentAudioPref);
            }
            var activeGuideCfg = getServerGuideConfig(currentSrvLabel);
            var camMainCount = kind === "anime" ? ANIME_MAIN_SERVER_COUNT : MOVIE_TV_MAIN_SERVER_COUNT;
            var camFailoverOrder =
              Array.isArray(data.availableServerIndices) && data.availableServerIndices.length > 0
                ? data.availableServerIndices.filter(function (si) { return si >= 0 && si < camMainCount; })
                : kind === "anime"
                  ? (currentAudioPref === "dub" ? [4, 1, 3, 2, 0] : [0, 1, 3, 2, 4])
                  : [0, 2, 3, 1];
            var pickNextCamServer = function () {
              for (var ci = 0; ci < camFailoverOrder.length; ci++) {
                var candIdx = camFailoverOrder[ci];
                if (!triedServers[candIdx] && serversList[candIdx]) return candIdx;
              }
              return -1;
            };
            var embedFallbackCb = function () {
              var nextCam = pickNextCamServer();
              if (nextCam !== -1) {
                loadServer(nextCam, true, preserveResume, embedFallbackCb);
              } else {
                fallbackFromServer(resolvedIdx, currentSrvLabel);
              }
            };
            if (activeGuideCfg && !preserveResume) {
              currentEmbedUrl = data.url;
              guideSuspendedEmbedUrl = data.url;
              guideSuspendedEmbedFallback = embedFallbackCb;
              guideSuspendedCamServerIdx = resolvedIdx;
              mediaSlot.innerHTML = "";
              activePlayerEl = null;
              syncServerGuideForActiveServer(currentSrvLabel, true);
              syncApkContext(false);
            } else {
              guideSuspendedEmbedUrl = "";
              guideSuspendedEmbedFallback = null;
              guideSuspendedCamServerIdx = -1;
              mountEmbed(data.url, embedFallbackCb);
              syncServerGuideForActiveServer(currentSrvLabel, false);
              watchCamServerTelemetry(resolvedIdx, embedFallbackCb);
              showCamServerTip();
            }
            return;
          }
          loadServer(fallbackIdx, fallbackExplicit, preserveResume);
        })
        .catch(function () {
          if (token !== renderToken) return;
          loadServer(fallbackIdx, fallbackExplicit, preserveResume);
        });
    }

    fetchDetailPayload(kind, id)
      .then(function (payload) {
        if (token !== renderToken) return;

        if (kind === "fixture") {
          var fxPreview = cache.itemPreview["fixture:" + id] || {};
          var fxIsLive = Boolean((payload && payload.is_live) || fxPreview.is_live);
          var fxStreams =
            payload && Array.isArray(payload.embed_streams) && payload.embed_streams.length > 0
              ? payload.embed_streams
              : Array.isArray(fxPreview.embed_streams)
                ? fxPreview.embed_streams
                : [];
          if (!fxIsLive && fxStreams.length === 0) {
            statusBox.textContent = uiText("upcomingNotLiveYet");
            showHud(true);
            return;
          }
          var seenFxUrl = {};
          rawSportsMirrors = [];
          fxStreams.forEach(function (st, i) {
            if (st && st.url && !seenFxUrl[st.url]) {
              seenFxUrl[st.url] = true;
              var fxBaseLabel = st.label || uiText("streamNum", { number: i + 1 });
              var fxEntry = {
                label: fxBaseLabel,
                url: st.url,
                quality: st.quality,
                provider: st.provider,
              };
              if (isSdSportsMirror(fxEntry) && !/\bSD\b/i.test(fxEntry.label)) {
                fxEntry.label = fxEntry.label + " [SD]";
              }
              rawSportsMirrors.push(fxEntry);
            }
          });
          serversList = orderSportsMirrors(rawSportsMirrors, sdFirstActive);
          if (serversList.length === 0) {
            statusBox.textContent = uiText("noLiveStreamYet");
            showHud(true);
            return;
          }
          var preferredFxIdx =
            cache.fixturePreferredServer && typeof cache.fixturePreferredServer[String(id)] === "number"
              ? clamp(cache.fixturePreferredServer[String(id)], 0, serversList.length - 1)
              : 0;
          startPlaybackWhenReady(function () {
            loadServer(preferredFxIdx, false);
          });
          return;
        }

        if (kind === "sports") {
          if (payload && isSportsEventUpcoming(payload)) {
            statusBox.textContent = uiText("upcomingNotLiveYet");
            showHud(true);
            return;
          }
          var mirrors = [];
          if (payload && Array.isArray(payload.streams)) mirrors = mirrors.concat(payload.streams);
          if (payload && Array.isArray(payload.mirrors)) mirrors = mirrors.concat(payload.mirrors);
          var seenUrl = {};
          rawSportsMirrors = [];
          mirrors.forEach(function (m, i) {
            if (m && m.url && !seenUrl[m.url]) {
              seenUrl[m.url] = true;
              var spBaseLabel = m.label || m.name || uiText("streamNum", { number: i + 1 });
              var spEntry = {
                label: spBaseLabel,
                url: m.url,
                quality: m.quality,
                provider: m.provider,
              };
              if (isSdSportsMirror(spEntry) && !/\bSD\b/i.test(spEntry.label)) {
                spEntry.label = spEntry.label + " [SD]";
              }
              rawSportsMirrors.push(spEntry);
            }
          });
          serversList = orderSportsMirrors(rawSportsMirrors, sdFirstActive);
          if (serversList.length === 0) {
            statusBox.textContent = uiText("noLiveStreamYet");
            showHud(true);
            return;
          }
          startPlaybackWhenReady(function () {
            loadServer(0, false);
          });
          return;
        }

        var isCurrentTitleCam = false;
        var liveQualityItem = null;
        var liveDetectedEmbedTier = "";
        updateLivePlayerQuality = function (tierOrNull) {
          if (!liveQualityItem || !cwMeta) return;
          if (tierOrNull === null) {
            liveDetectedEmbedTier = "";
            cwMeta.quality = resolveTvItemResolution(kind, liveQualityItem, "") || undefined;
            persistContinueProgress(true);
            return;
          }
          var nextTier = tierOrNull || liveDetectedEmbedTier || (isCurrentTitleCam ? "CAM" : "HD");
          liveDetectedEmbedTier = nextTier;
          cwMeta.quality = resolveTvItemResolution(kind, liveQualityItem, nextTier) || undefined;
          persistContinueProgress(true);
        };
        if (kind === "movie") {
          var mv = (payload && payload.movie) || cache.itemPreview[kind + ":" + id] || {};
          isCurrentTitleCam = isTvCamTitle("movie", payload && payload.movie, cache.itemPreview[kind + ":" + id]);
          liveQualityItem = mv;
          universalId = mv.imdb_code || String(mv.id || id);
          serversList = MOVIE_TV_SERVERS.map(function (name) { return { label: name }; });
          cwMeta = {
            id: mv.id || Number(id) || id,
            title: mv.title_english || mv.title || uiText("kindMovie"),
            poster: mv.large_cover_image || mv.medium_cover_image || mv.poster || "",
            backdrop: mv.background_image_original || mv.background_image || mv.backdrop || "",
            year: mv.year,
            quality: resolveTvDetailResolution("movie", mv, cache.itemPreview[kind + ":" + id]) || undefined,
            genre: Array.isArray(mv.genres) ? mv.genres[0] : undefined,
            rating: mv.rating,
            href: "/watch/movie/" + (mv.id || id),
            subtitle: mv.year ? String(mv.year) : undefined,
          };
        } else if (kind === "series") {
          var sh = (payload && payload.show) || cache.itemPreview[kind + ":" + id] || {};
          isCurrentTitleCam = isTvCamTitle("series", payload && payload.show, cache.itemPreview[kind + ":" + id]);
          universalId = sh.imdb_id || String(sh.id || id);
          serversList = MOVIE_TV_SERVERS.map(function (name) { return { label: name }; });
          var sNum = season || 1;
          var eNum = episode || 1;
          var seriesEpTorrents = [];
          if (payload && Array.isArray(payload.episodes)) {
            for (var sei = 0; sei < payload.episodes.length; sei++) {
              var sep = payload.episodes[sei];
              if (sep && sep.season === sNum && sep.number === eNum && Array.isArray(sep.torrents)) {
                seriesEpTorrents = sep.torrents;
                break;
              }
            }
          }
          liveQualityItem = seriesEpTorrents.length > 0 ? Object.assign({}, sh, { torrents: seriesEpTorrents }) : sh;
          cwMeta = {
            id: sh.id || Number(id) || id,
            title: sh.name || sh.title || uiText("kindSeries"),
            poster: sh.poster || "",
            backdrop: sh.backdrop || "",
            year: sh.year,
            quality: resolveTvDetailResolution("series", sh, cache.itemPreview[kind + ":" + id], seriesEpTorrents) || undefined,
            genre: Array.isArray(sh.genres) ? sh.genres[0] : undefined,
            rating: sh.rating,
            href: "/watch/series/" + (sh.id || id) + "?season=" + sNum + "&episode=" + eNum,
            subtitle: "S" + sNum + " E" + eNum,
            season: sNum,
            episode: eNum,
          };
        } else {
          var an = (payload && payload.anime) || cache.itemPreview[kind + ":" + id] || {};
          isCurrentTitleCam = isTvCamTitle("anime", payload && payload.anime, cache.itemPreview[kind + ":" + id]);
          universalId = String(id);
          serversList = ANIME_SERVERS.map(function (name) { return { label: name }; });
          var aEp = episode || 1;
          var animeEpTorrents = [];
          if (payload && Array.isArray(payload.episodes)) {
            for (var aei = 0; aei < payload.episodes.length; aei++) {
              var aepObj = payload.episodes[aei];
              if (aepObj && aepObj.number === aEp && Array.isArray(aepObj.torrents) && aepObj.torrents.length > 0) {
                animeEpTorrents = aepObj.torrents;
                break;
              }
            }
          }
          if (animeEpTorrents.length === 0 && payload && Array.isArray(payload.allTorrents)) {
            animeEpTorrents = payload.allTorrents;
          }
          liveQualityItem = animeEpTorrents.length > 0 ? Object.assign({}, an, { torrents: animeEpTorrents }) : an;
          cwMeta = {
            id: an.id || Number(id) || id,
            title: an.title_english || an.title || uiText("kindAnime"),
            poster: an.poster || "",
            backdrop: an.backdrop || "",
            year: an.year,
            quality: resolveTvDetailResolution("anime", an, cache.itemPreview[kind + ":" + id], animeEpTorrents) || undefined,
            genre: Array.isArray(an.genres) ? an.genres[0] : undefined,
            rating: an.rating,
            href: "/watch/anime/" + (an.id || id) + "?episode=" + aEp,
            subtitle: "EP " + aEp,
            episode: aEp,
          };
        }

        // Restore saved playback position for unfinished movies / matching episode
        var resumeFromSaved = false;
        if (cwKey) {
          var existingCw = getContinueWatchingEntry(cwKey);
          if (existingCw && existingCw.currentTime >= 5) {
            var existingEp = parseContinueWatchingEpisode(existingCw);
            var sameTarget =
              kind === "movie" ||
              (kind === "series" && existingEp.season === (season || 1) && existingEp.episode === (episode || 1)) ||
              (kind === "anime" && existingEp.episode === (episode || 1));
            if (sameTarget) {
              savedEmbedSeconds = existingCw.currentTime;
              savedEmbedDuration = existingCw.duration || 0;
              lastSavedUiSeconds = savedEmbedSeconds;
              syncReloadButtonLabel();
              pendingResume = {
                target: Math.floor(savedEmbedSeconds),
                attempts: 0,
                lastAttemptAt: 0,
                expiresAt: Date.now() + 25000,
              };
              resumeFromSaved = true;
            }
          }
          persistContinueProgress(true);
        }

        // Resolve the next episode (series/anime) for the bottom-bar button.
        if ((kind === "series" || kind === "anime") && btnNextEpisode && payload) {
          var curSeason = season || 1;
          var curEp = episode || 1;
          var epList = Array.isArray(payload.episodes) ? payload.episodes : [];
          var epNums = epList
            .filter(function (ep) { return kind !== "series" || !ep.season || ep.season === curSeason; })
            .map(function (ep, epIdx) { return ep.number || epIdx + 1; });
          if (epNums.indexOf(curEp + 1) !== -1) {
            hasNextEpisode = true;
            nextEpisodeSeason = curSeason;
            nextEpisodeNum = curEp + 1;
          } else if (
            epNums.length === 0 &&
            ((payload.show && payload.show.episodes_count > curEp) ||
              (payload.anime && payload.anime.episodes_count > curEp))
          ) {
            hasNextEpisode = true;
            nextEpisodeSeason = curSeason;
            nextEpisodeNum = curEp + 1;
          }
          if (hasNextEpisode) {
            btnNextEpisode.style.display = "";
            if (!menuMode && !instructionsOpen && token === renderToken) {
              registerPlayerRows(Math.min(focusRow, 1), focusCol);
            }
          }
        }

        var preferredIdx = kind === "anime" ? getPreferredTvServer(kind) : -1;
        var brokenMap = getSessionBrokenMap(kind, serversList.length);
        var preferredServerIdx =
          kind === "anime"
            ? getInitialAnimeServerIndex(serversList, preferredIdx, currentAudioPref, brokenMap)
            : 0;
        var useExplicitServer =
          kind === "movie" ||
          kind === "series" ||
          kind === "anime" ||
          preferredServerIdx > 0;
        triedServers = {};
        startPlaybackWhenReady(function () {
          if (isCurrentTitleCam) {
            loadBestCamServer(preferredServerIdx, useExplicitServer, resumeFromSaved);
          } else if (kind === "movie" || kind === "series" || kind === "anime") {
            var stdMainCount = kind === "anime" ? ANIME_MAIN_SERVER_COUNT : MOVIE_TV_MAIN_SERVER_COUNT;
            var stdOrder =
              kind === "anime"
                ? (currentAudioPref === "dub" ? [4, 1, 3, 2, 0] : [0, 1, 3, 2, 4])
                : [0, 3, 2, 1];
            var standardFailoverCb = function () {
              var nextStd = -1;
              for (var si = 0; si < stdOrder.length; si++) {
                var cand = stdOrder[si];
                if (cand < stdMainCount && !triedServers[cand] && serversList[cand]) {
                  nextStd = cand;
                  break;
                }
              }
              if (nextStd !== -1) {
                loadServer(nextStd, true, resumeFromSaved, standardFailoverCb);
              } else {
                updateLivePlayerQuality(null);
                showCamServerTip();
              }
            };
            standardFailoverCb._isStandard = true;
            loadServer(preferredServerIdx, useExplicitServer, resumeFromSaved, standardFailoverCb);
          } else {
            loadServer(preferredServerIdx, useExplicitServer, resumeFromSaved);
          }
        });
      })
      .catch(function () {
        if (token !== renderToken) return;
        statusBox.textContent = uiText("couldNotLoadStream");
        if (instructionsOpen) dismissInstructions();
        showHud(true);
      });
  }

  // ---------- Router Dispatch ----------

  function renderCurrentRoute(restoreRow, restoreCol, keepPagerId) {
    renderToken += 1;
    var token = renderToken;
    if (searchTimer) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }

    document.body.classList.remove("tv-detail-mode");
    document.body.classList.remove("tv-detail-episodic");
    document.body.classList.remove("tv-player-mode");
    if (!currentRoute || currentRoute.path.indexOf("/tv/play/") !== 0) {
      exitTvBrowserFullscreen();
    }

    if (shouldScrollToTopOnRender(restoreRow, keepPagerId)) {
      var scrollBehavior = "instant";
      if (keepPagerId && !getLowEndMode()) {
        var prefersReducedMotion =
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!prefersReducedMotion) scrollBehavior = "smooth";
      }
      try {
        window.scrollTo({ top: 0, left: 0, behavior: scrollBehavior });
      } catch (e) {
        window.scrollTo(0, 0);
      }
    }

    var r = currentRoute;
    if (!r || r.path === "/tv") {
      renderHome(token, restoreRow, restoreCol);
    } else if (r.path === "/tv/movies") {
      renderCategory("movies", r.page, r.genre, token, restoreRow, restoreCol, keepPagerId);
    } else if (r.path === "/tv/series") {
      renderCategory("series", r.page, r.genre, token, restoreRow, restoreCol, keepPagerId);
    } else if (r.path === "/tv/anime") {
      renderCategory("anime", r.page, r.genre, token, restoreRow, restoreCol, keepPagerId);
    } else if (r.path === "/tv/sports" || r.path === "/tv/fixtures") {
      renderFixtures(r.sport, r.tournament, r.live, r.page, token, restoreRow, restoreCol, keepPagerId);
    } else if (r.path === "/tv/search") {
      renderSearch(r.scope, r.query, token, restoreRow, restoreCol);
    } else if (r.path === "/tv/saved") {
      renderSaved(token, restoreRow, restoreCol);
    } else if (r.path.indexOf("/tv/watch/") === 0 && r.mediaType && r.mediaId) {
      renderDetail(r.mediaType, r.mediaId, token, restoreRow, restoreCol);
    } else if (r.path.indexOf("/tv/play/") === 0 && r.mediaType && r.mediaId) {
      renderPlayer(r.mediaType, r.mediaId, r.season, r.episode, token);
    } else {
      currentRoute = parseTvPath("/tv", "");
      renderHome(token, undefined, undefined);
    }
  }

  // ---------- Global Keydown Handler ----------

  document.addEventListener("keydown", function (event) {
    var action = classifyRemoteKey(event);
    if (action) setTvInputMode("remote");

    // Direct <video> playback owns left/right (native seek) while the HUD
    // is hidden — let the event through untouched instead of focus-nav.
    if (
      (action === "left" || action === "right" || action === "up" || action === "down") &&
      currentRoute &&
      currentRoute._onPlayerArrow &&
      currentRoute._onPlayerArrow(action)
    ) {
      return;
    }

    // Route-level hook (player): wakes the HUD and swallows that same key
    // so the wake press does not also navigate/activate a HUD button.
    if (currentRoute && currentRoute._onAnyKey && currentRoute._onAnyKey(event)) {
      event.preventDefault();
      return;
    }

    // Dedicated media keys (play/pause, FF, rewind on many remotes).
    if (action === "playpause" || action === "ff" || action === "rew") {
      if (currentRoute && currentRoute._onMediaKey && currentRoute._onMediaKey(action)) {
        event.preventDefault();
      }
      return;
    }

    if (action === "left" || action === "right" || action === "up" || action === "down") {
      event.preventDefault();
      var next = moveFocusCoords(focusRows, focusRow, focusCol, action);
      focusRow = next.row;
      focusCol = next.col;
      applyFocus(true);
      return;
    }

    if (action === "ok") {
      event.preventDefault();
      var item = getFocusedItem();
      if (item && item.disabled) return;
      if (item && item.el) {
        var pressedEl = item.el;
        pressedEl.classList.add("tv-pressed");
        setTimeout(function () {
          pressedEl.classList.remove("tv-pressed");
        }, 90);
      }
      if (item && item.onActivate) item.onActivate();
      return;
    }

    if (action === "back") {
      event.preventDefault();
      goBack();
      return;
    }

    if (action === "backspace") {
      event.preventDefault();
      if (currentRoute && currentRoute.path === "/tv/search" && currentRoute._hasQuery && currentRoute._hasQuery()) {
        currentRoute._handleChar("Delete");
      } else {
        goBack();
      }
      return;
    }

    if (
      currentRoute &&
      currentRoute.path === "/tv/search" &&
      currentRoute._handleChar &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      if (event.key && event.key.length === 1 && /^[a-zA-Z0-9 ]$/.test(event.key)) {
        event.preventDefault();
        currentRoute._handleChar(event.key === " " ? "Space" : event.key.toUpperCase());
      }
    }
  });

  window.addEventListener("popstate", function (ev) {
    goBack(true, ev);
  });

  window.addEventListener("storage", function (ev) {
    if (ev && ev.key === LOW_END_MODE_STORAGE_KEY) {
      var enabled = getLowEndMode();
      applyLowEndModeAttr(enabled);
      syncLowEndButtons(enabled);
    }
  });

  window.addEventListener("arvlflix-tv-update-state", function (ev) {
    var detail = ev && ev.detail;
    if (!detail || !detail.state) return;
    tvUpdateState = {
      state: detail.state,
      progress: typeof detail.progress === "number" ? detail.progress : tvUpdateState.progress,
      message: detail.message || "",
    };
    refreshActiveUpdateModal();
  });

  // ---------- Boot ----------

  (function autoDetectLowEndOnFirstOpen() {
    try {
      var stored = window.localStorage.getItem(LOW_END_MODE_STORAGE_KEY);
      var conn =
        typeof navigator !== "undefined" &&
        (navigator.connection || navigator.mozConnection || navigator.webkitConnection);
      var hasApk = Boolean(window.ArvlFlixTV && typeof window.ArvlFlixTV.isTvApk === "function");
      var isTvDev = hasApk || isTvHardwareUserAgent(typeof navigator !== "undefined" ? navigator.userAgent : "");
      if (
        shouldAutoEnableLowEndMode({
          storedValue: stored,
          deviceMemory: typeof navigator !== "undefined" ? navigator.deviceMemory : 0,
          hardwareConcurrency: typeof navigator !== "undefined" ? navigator.hardwareConcurrency : 0,
          isTvDevice: isTvDev,
          saveData: Boolean(conn && conn.saveData === true),
        })
      ) {
        window.localStorage.setItem(LOW_END_MODE_STORAGE_KEY, "true");
      }
    } catch (e) {
      // Ignore storage/navigator errors
    }
  })();

  applyLowEndModeAttr(getLowEndMode());

  (function runTvSplashOncePerSession() {
    var splashEl = typeof document !== "undefined" ? document.getElementById("tv-splash") : null;
    function clearSplashActiveGate() {
      if (typeof document !== "undefined" && document.documentElement && document.documentElement.dataset) {
        delete document.documentElement.dataset.splashActive;
      }
    }
    if (!splashEl) {
      clearSplashActiveGate();
      return;
    }

    var SPLASH_SEEN_KEY = "arvlflix_splash_seen_v3";
    var alreadySeen = false;
    try {
      if (window.sessionStorage.getItem(SPLASH_SEEN_KEY) === "1") {
        alreadySeen = true;
      } else {
        window.sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
      }
    } catch (e) {
      // Ignore storage restrictions
    }

    var skipImmediately =
      alreadySeen ||
      (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.splashSkip === "true");

    if (skipImmediately) {
      clearSplashActiveGate();
      if (splashEl.parentNode) splashEl.parentNode.removeChild(splashEl);
      return;
    }

    var lowEnd = getLowEndMode();
    var reduced = false;
    try {
      reduced =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) {
      reduced = false;
    }

    var exitStartMs = reduced ? 1850 : lowEnd ? 2240 : 2260;
    var removeMs = reduced ? 2120 : lowEnd ? 2600 : 2660;

    window.setTimeout(function () {
      clearSplashActiveGate();
      if (splashEl) splashEl.setAttribute("data-exiting", "true");
    }, exitStartMs);

    window.setTimeout(function () {
      clearSplashActiveGate();
      if (splashEl && splashEl.parentNode) {
        splashEl.parentNode.removeChild(splashEl);
      }
    }, removeMs);
  })();

  var bootAppContext = getTvAppContext();
  if (bootAppContext === "phone-app") {
    window.location.replace("/");
    return;
  }

  try {
    window.localStorage.setItem(TV_MODE_KEY, "tv");
    window.localStorage.removeItem(LEGACY_TV_MODE_KEY);
  } catch (e) {
    // Ignore
  }

  currentRoute = parseTvPath(window.location.pathname, window.location.search);
  try {
    window.history.replaceState({ tvRoute: currentRoute }, "", routeToUrl(currentRoute));
  } catch (e) {
    // Ignore
  }
  renderCurrentRoute(undefined, undefined, null);
  if (getTvApkBridge()) {
    window.setTimeout(function () {
      fetchTvAppUpdateManifest(true);
    }, 350);
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const tv = require("./tv.js");

test("moveFocusCoords clamps left/right at row ends", () => {
  const rows = [
    [{ id: "a" }, { id: "b" }, { id: "c" }],
    [{ id: "d" }, { id: "e" }],
  ];
  assert.deepEqual(tv.moveFocusCoords(rows, 0, 0, "left"), { row: 0, col: 0 });
  assert.deepEqual(tv.moveFocusCoords(rows, 0, 2, "right"), { row: 0, col: 2 });
  assert.deepEqual(tv.moveFocusCoords(rows, 0, 1, "right"), { row: 0, col: 2 });
});

test("moveFocusCoords keeps column on up/down and clamps to shorter rows", () => {
  const rows = [
    [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
    [{ id: "e" }, { id: "f" }],
    [{ id: "g" }, { id: "h" }, { id: "i" }],
  ];
  assert.deepEqual(tv.moveFocusCoords(rows, 0, 3, "down"), { row: 1, col: 1 });
  assert.deepEqual(tv.moveFocusCoords(rows, 1, 1, "down"), { row: 2, col: 1 });
  assert.deepEqual(tv.moveFocusCoords(rows, 2, 2, "up"), { row: 1, col: 1 });
  assert.deepEqual(tv.moveFocusCoords(rows, 0, 1, "up"), { row: 0, col: 1 });
});

test("moveFocusCoords resets column to 0 when entering a carousel row marked _resetColOnEnter", () => {
  const moviesRow = [{ id: "m0" }, { id: "m1" }, { id: "m2" }, { id: "m3" }];
  const seriesRow = [{ id: "s0" }, { id: "s1" }, { id: "s2" }, { id: "s3" }];
  moviesRow._resetColOnEnter = true;
  seriesRow._resetColOnEnter = true;
  const rows = [moviesRow, seriesRow];

  assert.deepEqual(tv.moveFocusCoords(rows, 0, 3, "down"), { row: 1, col: 0 });
  assert.deepEqual(tv.moveFocusCoords(rows, 1, 2, "up"), { row: 0, col: 0 });
  assert.deepEqual(tv.moveFocusCoords(rows, 0, 1, "right"), { row: 0, col: 2 });
});

test("moveFocusCoords resets column to 0 when leaving a filter row downward without affecting grid-to-grid navigation", () => {
  const navRow = [{ id: "home" }, { id: "movies" }, { id: "series" }];
  const filterRow = [{ id: "all" }, { id: "action" }, { id: "drama" }, { id: "comedy" }, { id: "scifi" }, { id: "thriller" }];
  filterRow._resetColOnEnter = true;
  filterRow._resetColOnLeaveDown = true;
  const gridRow1 = [{ id: "m0" }, { id: "m1" }, { id: "m2" }, { id: "m3" }, { id: "m4" }, { id: "m5" }];
  const gridRow2 = [{ id: "m6" }, { id: "m7" }, { id: "m8" }, { id: "m9" }, { id: "m10" }, { id: "m11" }];
  const rows = [navRow, filterRow, gridRow1, gridRow2];

  // Down from Movies nav tab lands on All filter
  assert.deepEqual(tv.moveFocusCoords(rows, 0, 1, "down"), { row: 1, col: 0 });
  // Down from Thriller filter lands on first movie card (col 0)
  assert.deepEqual(tv.moveFocusCoords(rows, 1, 5, "down"), { row: 2, col: 0 });
  // Up/down inside movie grid preserves column
  assert.deepEqual(tv.moveFocusCoords(rows, 2, 2, "down"), { row: 3, col: 2 });
  assert.deepEqual(tv.moveFocusCoords(rows, 3, 2, "up"), { row: 2, col: 2 });
});

test("classifyRemoteKey handles arrows, OK, Tizen 10009, webOS 461, Escape, Backspace", () => {
  assert.equal(tv.classifyRemoteKey({ key: "ArrowLeft" }), "left");
  assert.equal(tv.classifyRemoteKey({ key: "ArrowRight" }), "right");
  assert.equal(tv.classifyRemoteKey({ key: "ArrowUp" }), "up");
  assert.equal(tv.classifyRemoteKey({ key: "ArrowDown" }), "down");
  assert.equal(tv.classifyRemoteKey({ key: "Enter" }), "ok");
  assert.equal(tv.classifyRemoteKey({ key: "Select" }), "ok");
  assert.equal(tv.classifyRemoteKey({ key: "Escape" }), "back");
  assert.equal(tv.classifyRemoteKey({ keyCode: 10009 }), "back");
  assert.equal(tv.classifyRemoteKey({ keyCode: 461 }), "back");
  assert.equal(tv.classifyRemoteKey({ key: "Backspace" }), "backspace");
});

test("toSmallPoster upgrades TMDB and Metahub poster URLs for crisp TV rendering and leaves other URLs intact", () => {
  assert.equal(
    tv.toSmallPoster("https://image.tmdb.org/t/p/w185/abc.jpg"),
    "https://image.tmdb.org/t/p/w500/abc.jpg"
  );
  assert.equal(
    tv.toSmallPoster("https://image.tmdb.org/t/p/w342/abc.jpg"),
    "https://image.tmdb.org/t/p/w500/abc.jpg"
  );
  assert.equal(
    tv.toSmallPoster("https://image.tmdb.org/t/p/original/xyz.jpg"),
    "https://image.tmdb.org/t/p/w500/xyz.jpg"
  );
  assert.equal(
    tv.toSmallPoster("https://images.metahub.space/poster/small/tt1234567/img"),
    "https://images.metahub.space/poster/big/tt1234567/img"
  );
  assert.equal(
    tv.toSmallPoster("https://yts.mx/assets/images/large-cover.jpg"),
    "https://yts.mx/assets/images/large-cover.jpg"
  );
  assert.equal(tv.toSmallPoster(""), "");
});

test("getNavTabIndex maps each navbar tab to its focus column in row 0", () => {
  assert.equal(tv.getNavTabIndex("home"), 0);
  assert.equal(tv.getNavTabIndex("movies"), 1);
  assert.equal(tv.getNavTabIndex("series"), 2);
  assert.equal(tv.getNavTabIndex("anime"), 3);
  assert.equal(tv.getNavTabIndex("sports"), 4);
  assert.equal(tv.getNavTabIndex("saved"), 6);
  assert.equal(tv.getNavTabIndex("unknown"), 0);
  assert.equal(tv.getNavTabIndex(""), 0);
});

test("getDefaultNavFocus defaults fresh entry to the selected navbar tab, not the first card", () => {
  assert.deepEqual(tv.getDefaultNavFocus("movies", undefined, undefined), { row: 0, col: 1 });
  assert.deepEqual(tv.getDefaultNavFocus("series", undefined, undefined), { row: 0, col: 2 });
  assert.deepEqual(tv.getDefaultNavFocus("saved", undefined, undefined), { row: 0, col: 6 });
});

test("getDefaultNavFocus keeps explicit restore coordinates (Back / genre / pager)", () => {
  assert.deepEqual(tv.getDefaultNavFocus("movies", 2, 3), { row: 2, col: 3 });
  assert.deepEqual(tv.getDefaultNavFocus("movies", 1, 4), { row: 1, col: 4 });
  assert.deepEqual(tv.getDefaultNavFocus("movies", 2, undefined), { row: 2, col: 0 });
});

test("formatSavedNavLabel renders the navbar Saved count indicator", () => {
  assert.equal(tv.formatSavedNavLabel(0), "Saved (0)");
  assert.equal(tv.formatSavedNavLabel(3), "Saved (3)");
  assert.equal(tv.formatSavedNavLabel(12), "Saved (12)");
  assert.equal(tv.formatSavedNavLabel(undefined), "Saved (0)");
  assert.equal(tv.formatSavedNavLabel(-2), "Saved (0)");
});

test("shouldScrollToTopOnRender scrolls fresh entries and pager moves to top, not restores", () => {
  // Fresh entry via navbar tab / "See more" / boot: no restore coordinates
  assert.equal(tv.shouldScrollToTopOnRender(undefined, null), true);
  // Restored focus on the navbar row (row 0) also belongs at the top
  assert.equal(tv.shouldScrollToTopOnRender(0, null), true);
  // Back-restore to a card / genre filter keeps the viewport position
  assert.equal(tv.shouldScrollToTopOnRender(2, null), false);
  assert.equal(tv.shouldScrollToTopOnRender(1, null), false);
  // Pager moves (Next/Prev) land at the top of the new page
  assert.equal(tv.shouldScrollToTopOnRender(undefined, "next"), true);
  assert.equal(tv.shouldScrollToTopOnRender(0, "prev"), true);
});

test("resolvePagerFocusTarget keeps focus on Next/Prev unless that button becomes disabled", () => {
  const bothButtons = [{ pagerId: "prev" }, { pagerId: "next" }];
  const onlyNext = [{ pagerId: "next" }];
  const onlyPrev = [{ pagerId: "prev" }];

  // Middle pages keep focus on the exact clicked button
  assert.deepEqual(tv.resolvePagerFocusTarget(4, bothButtons, "next", 5, true), { row: 4, col: 1 });
  assert.deepEqual(tv.resolvePagerFocusTarget(4, bothButtons, "prev", 5, true), { row: 4, col: 0 });
  // Reaching last page (Next disabled) shifts focus to remaining enabled button (Prev)
  assert.deepEqual(tv.resolvePagerFocusTarget(4, onlyPrev, "next", 5, true), { row: 4, col: 0 });
  // Reaching Page 1 (Prev disabled) shifts focus to remaining enabled button (Next)
  assert.deepEqual(tv.resolvePagerFocusTarget(4, onlyNext, "prev", 5, true), { row: 4, col: 0 });
  // Non-pager render returns null
  assert.equal(tv.resolvePagerFocusTarget(4, bothButtons, null, 5, true), null);
});

test("computeTotalPages handles empty, exact, and partial pages", () => {
  assert.equal(tv.computeTotalPages(0, 12), 1);
  assert.equal(tv.computeTotalPages(12, 12), 1);
  assert.equal(tv.computeTotalPages(13, 12), 2);
  assert.equal(tv.computeTotalPages(18, 6), 3);
});

test("parseTvPath parses TV detail and player routes with query params", () => {
  const detail = tv.parseTvPath("/tv/watch/movie/550", "");
  assert.equal(detail.mediaType, "movie");
  assert.equal(detail.mediaId, "550");

  const sportsDetail = tv.parseTvPath("/tv/watch/sports/nba-lal-bos", "");
  assert.equal(sportsDetail.mediaType, "sports");
  assert.equal(sportsDetail.mediaId, "nba-lal-bos");

  const play = tv.parseTvPath("/tv/play/series/1399", "?season=2&episode=4");
  assert.equal(play.mediaType, "series");
  assert.equal(play.mediaId, "1399");
  assert.equal(play.season, 2);
  assert.equal(play.episode, 4);
});

test("splitHeroTitle splits single-word and multi-word movie titles cleanly", () => {
  assert.deepEqual(tv.splitHeroTitle("Clayface"), { solid: "Clay", outline: "face" });
  assert.deepEqual(tv.splitHeroTitle("How to Rob a Bank"), { solid: "How to Rob a ", outline: "Bank" });
  assert.deepEqual(tv.splitHeroTitle("IT"), { solid: "IT", outline: "" });
});

test("parseTvPath parses Global Fixtures routes, filters, detail, and player routes", () => {
  const hub = tv.parseTvPath("/tv/fixtures", "?sport=1&tournament=42&live=1&page=2");
  assert.equal(hub.path, "/tv/fixtures");
  assert.equal(hub.sport, "1");
  assert.equal(hub.tournament, "42");
  assert.equal(hub.live, true);
  assert.equal(hub.page, 2);

  const fxDetail = tv.parseTvPath("/tv/watch/fixture/991", "");
  assert.equal(fxDetail.mediaType, "fixture");
  assert.equal(fxDetail.mediaId, "991");

  const fxPlay = tv.parseTvPath("/tv/play/fixture/991", "");
  assert.equal(fxPlay.mediaType, "fixture");
  assert.equal(fxPlay.mediaId, "991");
});

test("getTeamInitials returns initials for multi-word, single-word, and empty names", () => {
  assert.equal(tv.getTeamInitials("Real Madrid"), "RM");
  assert.equal(tv.getTeamInitials("Paris Saint Germain"), "PG");
  assert.equal(tv.getTeamInitials("Arsenal"), "AR");
  assert.equal(tv.getTeamInitials(""), "?");
});

test("formatFixtureOddLabel and formatFixtureOddValue normalize odds entries", () => {
  assert.equal(tv.formatFixtureOddLabel({ type: 1 }, 0), "1");
  assert.equal(tv.formatFixtureOddLabel({ type: 2 }, 1), "X");
  assert.equal(tv.formatFixtureOddLabel({ type: 3 }, 2), "2");
  assert.equal(tv.formatFixtureOddLabel({ display: "П1" }, 0), "1");
  assert.equal(tv.formatFixtureOddLabel({ display: "Ничья" }, 1), "X");
  assert.equal(tv.formatFixtureOddLabel({ display: "П2" }, 2), "2");
  assert.equal(tv.formatFixtureOddLabel({ display: "Over 2.5" }, 0), "Over 2.5");

  assert.equal(tv.formatFixtureOddValue({ oddsMarketView: { "3": "2.45" }, oddsMarket: 2.5 }), "2.45");
  assert.equal(tv.formatFixtureOddValue({ oddsMarket: 1.8 }), "1.80");
  assert.equal(tv.formatFixtureOddValue({}), "—");
});

test("extractFixtureOdds caps at 3, skips blocked entries, and handles missing odds", () => {
  assert.deepEqual(tv.extractFixtureOdds(null), []);
  assert.deepEqual(tv.extractFixtureOdds({}), []);

  const extracted = tv.extractFixtureOdds({
    odds: {
      e: [
        { type: 1, oddsMarket: 2.1 },
        { type: 2, isBlocked: true, oddsMarket: 3.4 },
        { type: 2, oddsMarket: 3.5 },
        { type: 3, oddsMarketView: { "3": "2.95" } },
        { display: "Extra", oddsMarket: 4.0 },
      ],
    },
  });
  assert.deepEqual(extracted, [
    { label: "1", value: "2.10" },
    { label: "X", value: "3.50" },
    { label: "2", value: "2.95" },
  ]);
});

test("getFixtureDisplayTitle strips Live Feed placeholder and keeps real matchups", () => {
  assert.equal(
    tv.getFixtureDisplayTitle({ home: { name: "Willow" }, away: { name: "Live Feed" } }),
    "Willow"
  );
  assert.equal(
    tv.getFixtureDisplayTitle({ home: { name: "NFL Network" }, away: { name: "live feed" } }),
    "NFL Network"
  );
  assert.equal(
    tv.getFixtureDisplayTitle({ home: { name: "Arsenal" }, away: { name: "Chelsea" } }),
    "Arsenal vs Chelsea"
  );
  assert.equal(tv.getFixtureDisplayTitle(null), "Match");
});

test("getFixtureSportIcon maps known sports and falls back cleanly", () => {
  assert.equal(tv.getFixtureSportIcon("Cricket"), "🏏");
  assert.equal(tv.getFixtureSportIcon("American Football"), "🏈");
  assert.equal(tv.getFixtureSportIcon("Australian Football"), "🏉");
  assert.equal(tv.getFixtureSportIcon("Ice Hockey"), "🏒");
  assert.equal(tv.getFixtureSportIcon("Unknown Sport"), "📺");
});

test("normalizeTvSubtitleLang and getTvSubtitleLabel handle supported and unknown codes", () => {
  assert.equal(tv.normalizeTvSubtitleLang("en"), "en");
  assert.equal(tv.normalizeTvSubtitleLang("TL"), "tl");
  assert.equal(tv.normalizeTvSubtitleLang("off"), "off");
  assert.equal(tv.normalizeTvSubtitleLang("unknown"), "en");
  assert.equal(tv.normalizeTvSubtitleLang(""), "en");

  assert.equal(tv.getTvSubtitleLabel("en"), "English");
  assert.equal(tv.getTvSubtitleLabel("tl"), "Filipino / Tagalog");
  assert.equal(tv.getTvSubtitleLabel("off"), "Off");
  assert.equal(tv.getTvSubtitleLabel("unknown"), "English");
});

test("buildUniversalPlayerQuery builds expected query params for movie, series, and anime", () => {
  assert.equal(
    tv.buildUniversalPlayerQuery("movie", "tt1234567", 0, 0, 1, true, "tl"),
    "id=tt1234567&type=movie&server=1&sub=tl"
  );
  assert.equal(
    tv.buildUniversalPlayerQuery("series", "tt7654321", 2, 5, 0, false, "off"),
    "id=tt7654321&type=tv&season=2&episode=5&sub=off"
  );
  assert.equal(
    tv.buildUniversalPlayerQuery("anime", "110", 0, 3, 2, true, "en"),
    "id=110&type=anime&episode=3&server=2&sub=en"
  );
});

test("classifyRemoteKey handles dedicated media keys", () => {
  assert.equal(tv.classifyRemoteKey({ key: "MediaPlayPause" }), "playpause");
  assert.equal(tv.classifyRemoteKey({ key: "MediaPlay" }), "playpause");
  assert.equal(tv.classifyRemoteKey({ key: "MediaPause" }), "playpause");
  assert.equal(tv.classifyRemoteKey({ key: "MediaFastForward" }), "ff");
  assert.equal(tv.classifyRemoteKey({ key: "MediaRewind" }), "rew");
});

test("tvServerSupportsSubtitles matches subtitleParam servers only", () => {
  assert.equal(tv.tvServerSupportsSubtitles("VidFast"), true);
  assert.equal(tv.tvServerSupportsSubtitles("VidLink"), true);
  assert.equal(tv.tvServerSupportsSubtitles("VidLink Dub"), true);
  assert.equal(tv.tvServerSupportsSubtitles("VidNest"), false);
  assert.equal(tv.tvServerSupportsSubtitles(""), false);
});

test("normalizeTvUiLang maps Tagalog/Filipino codes and defaults to English", () => {
  assert.equal(tv.normalizeTvUiLang("tl"), "tl");
  assert.equal(tv.normalizeTvUiLang("TL"), "tl");
  assert.equal(tv.normalizeTvUiLang("fil"), "tl");
  assert.equal(tv.normalizeTvUiLang("tagalog"), "tl");
  assert.equal(tv.normalizeTvUiLang("en"), "en");
  assert.equal(tv.normalizeTvUiLang("unknown"), "en");
  assert.equal(tv.normalizeTvUiLang(""), "en");
  assert.equal(tv.normalizeTvUiLang(undefined), "en");
});

test("getTvUiString serves English and Tagalog and falls back sensibly", () => {
  assert.equal(tv.getTvUiString("en", "back"), "Back");
  assert.equal(tv.getTvUiString("tl", "back"), "Bumalik");
  assert.equal(tv.getTvUiString("tl", "watchNow"), "Panoorin na");
  assert.equal(tv.getTvUiString("tl", "instrTitle"), "Manood gamit ang remote mo");
  assert.equal(tv.getTvUiString("unknown-lang", "back"), "Back");
  assert.equal(tv.getTvUiString("tl", "no-such-key"), "no-such-key");
});

test("every English UI string has a Tagalog translation and vice versa", () => {
  const enKeys = Object.keys(tv.TV_UI_STRINGS.en).sort();
  const tlKeys = Object.keys(tv.TV_UI_STRINGS.tl).sort();
  assert.deepEqual(tlKeys, enKeys);
  for (const key of enKeys) {
    assert.equal(typeof tv.TV_UI_STRINGS.tl[key], "string", `tl missing ${key}`);
    assert.notEqual(tv.TV_UI_STRINGS.tl[key], "", `tl empty ${key}`);
    assert.notEqual(tv.TV_UI_STRINGS.en[key], "", `en empty ${key}`);
  }
});

test("uiText interpolates placeholders in the current (English) language", () => {
  assert.equal(tv.uiText("pageOf", { page: 2, total: 5 }), "Page 2 of 5");
  assert.equal(tv.uiText("resultsCount", { count: 12 }), "Results (12)");
  assert.equal(tv.uiText("back"), "Back");
});

test("formatTvGenreLabel translates display labels only in Tagalog", () => {
  assert.equal(tv.formatTvGenreLabel("en", "All"), "All");
  assert.equal(tv.formatTvGenreLabel("tl", "All"), "Lahat");
  assert.equal(tv.formatTvGenreLabel("tl", "Comedy"), "Komedya");
  assert.equal(tv.formatTvGenreLabel("tl", "Horror"), "Katakutan");
  // Data values (sports leagues) pass through untouched either way.
  assert.equal(tv.formatTvGenreLabel("tl", "NBA"), "NBA");
  assert.equal(tv.formatTvGenreLabel("en", "NBA"), "NBA");
});

test("buildUniversalPlayerQuery carries subtitle language for anime too", () => {
  const q = new URLSearchParams(tv.buildUniversalPlayerQuery("anime", "21", 1, 0, 0, false, "tl"));
  assert.equal(q.get("sub"), "tl");
  assert.equal(q.get("episode"), "1");
});

test("resolveTvAppContext distinguishes tv-app, phone-app, and browser", () => {
  assert.equal(tv.resolveTvAppContext({ search: "?app=tv" }), "tv-app");
  assert.equal(tv.resolveTvAppContext({ hasTvAppBridge: true }), "tv-app");
  assert.equal(tv.resolveTvAppContext({ userAgent: "Mozilla/5.0 ArvlFlixTV" }), "tv-app");
  assert.equal(tv.resolveTvAppContext({ search: "?app=mobile" }), "phone-app");
  assert.equal(tv.resolveTvAppContext({ userAgent: "Mozilla/5.0 ArvlFlixMobile" }), "phone-app");
  assert.equal(tv.resolveTvAppContext({ storedContext: "phone-app" }), "phone-app");
  assert.equal(tv.resolveTvAppContext({ userAgent: "Mozilla/5.0 (Web0S; SmartTV)" }), "browser");
});

test("shouldShowFullDesignButton hides leave-TV-mode button inside tv-app and phone-app", () => {
  assert.equal(tv.shouldShowFullDesignButton("tv-app"), false);
  assert.equal(tv.shouldShowFullDesignButton("phone-app"), false);
  assert.equal(tv.shouldShowFullDesignButton("browser"), true);
});

test("low-end mode storage key matches main site and parses booleans safely", () => {
  assert.equal(tv.LOW_END_MODE_STORAGE_KEY, "arvlflix_low_end_mode");
  assert.equal(tv.parseLowEndModeValue("true"), true);
  assert.equal(tv.parseLowEndModeValue("false"), false);
  assert.equal(tv.parseLowEndModeValue(null), false);
  assert.equal(tv.parseLowEndModeValue(undefined), false);
});

test("isSportsEventUpcoming marks pre/unstarted events upcoming and live/post not upcoming", () => {
  assert.equal(tv.isSportsEventUpcoming({ status: "pre" }), true);
  assert.equal(tv.isSportsEventUpcoming({}), true);
  assert.equal(tv.isSportsEventUpcoming(null), true);
  assert.equal(tv.isSportsEventUpcoming({ status: "in" }), false);
  assert.equal(tv.isSportsEventUpcoming({ status: "post" }), false);
});

test("isFixtureUpcoming marks non-live fixtures without scores as upcoming", () => {
  assert.equal(tv.isFixtureUpcoming({ is_live: false, home_score: null, away_score: null }), true);
  assert.equal(tv.isFixtureUpcoming({ is_live: false }), true);
  assert.equal(tv.isFixtureUpcoming({ is_live: true, home_score: null, away_score: null }), false);
  assert.equal(tv.isFixtureUpcoming({ is_live: false, home_score: 2, away_score: 1 }), false);
});

test("anime audio preference and fallback order prioritize matching Sub/Dub servers", () => {
  const servers = tv.ANIME_SERVERS.map((label) => ({ label }));
  assert.equal(tv.normalizeAnimeAudioPref("dub"), "dub");
  assert.equal(tv.normalizeAnimeAudioPref("SUB"), "sub");
  assert.equal(tv.normalizeAnimeAudioPref(null), "sub");

  // Default Sub prefers MegaPlay Sub (0); Dub starts at MegaPlay Dub (4)
  assert.equal(tv.getInitialAnimeServerIndex(servers, -1, "sub"), 0);
  assert.equal(tv.getInitialAnimeServerIndex(servers, -1, "dub"), 4);
  // Saved server matching audio preference is honored unless skipped
  assert.equal(tv.getInitialAnimeServerIndex(servers, 0, "sub"), 0);
  assert.equal(tv.getInitialAnimeServerIndex(servers, 1, "sub"), 1);
  assert.equal(tv.getInitialAnimeServerIndex(servers, 4, "dub"), 4);
  // Skipped/broken MegaPlay Sub (0) falls back to BingeAPI (1), then VidPro (2)
  assert.equal(tv.getInitialAnimeServerIndex(servers, 0, "sub", { 0: true }), 1);
  assert.equal(tv.getInitialAnimeServerIndex(servers, 0, "sub", { 0: true, 1: true }), 2);
  // Saved server mismatching audio preference falls back to TV-preferred matching audio server
  assert.equal(tv.getInitialAnimeServerIndex(servers, 4, "sub"), 0);

  // Fallback stays within Sub servers first, then crosses to Dub once exhausted
  const tried = { 0: true };
  assert.equal(tv.getNextFallbackServerIndex("anime", 0, servers, tried, "sub"), 1);
  // Once Dub server (4) is exhausted, falls back to next untried Sub server (5)
  assert.equal(tv.getNextFallbackServerIndex("anime", 4, servers, { 4: true }, "dub"), 5);
});

test("groupGlobalSearchResults groups global results by Movies, Series, Anime, Sports", () => {
  const grouped = tv.groupGlobalSearchResults([
    { kind: "anime", title: "JJK" },
    { kind: "movie", title: "Inception" },
    { kind: "fixture", title: "Arsenal vs Chelsea" },
    { kind: "sports", title: "Lakers vs Celtics" },
    { kind: "movie", title: "Interstellar" },
  ]);
  assert.deepEqual(
    grouped.map((g) => [g.key, g.items.length]),
    [
      ["movies", 2],
      ["anime", 1],
      ["sports", 2],
    ]
  );
});

test("low-end mode reduces backdrop size and page/row limits", () => {
  const url = "https://image.tmdb.org/t/p/original/abc.jpg";
  assert.equal(tv.toHeroBackdrop(url, false), "https://image.tmdb.org/t/p/w1280/abc.jpg");
  assert.equal(tv.toHeroBackdrop(url, true), "https://image.tmdb.org/t/p/w780/abc.jpg");
  assert.ok(tv.getHomeRowLimit(true) < tv.getHomeRowLimit(false));
  assert.ok(tv.getPosterPageSize(true) < tv.getPosterPageSize(false));
  assert.ok(tv.getSportsPageSize(true) < tv.getSportsPageSize(false));
});

test("TV poster grid uses 5 columns and exact-multiple page sizes", () => {
  assert.equal(tv.POSTER_GRID_COLS, 5);
  assert.equal(tv.getPosterPageSize(false), 25);
  assert.equal(tv.getPosterPageSize(true), 15);
  assert.equal(tv.getPosterPageSize(false) % tv.POSTER_GRID_COLS, 0);
  assert.equal(tv.getPosterPageSize(true) % tv.POSTER_GRID_COLS, 0);

  const row1 = Array.from({ length: tv.POSTER_GRID_COLS }, (_, i) => ({ id: `r1-${i}` }));
  const row2 = Array.from({ length: tv.POSTER_GRID_COLS }, (_, i) => ({ id: `r2-${i}` }));
  assert.deepEqual(tv.moveFocusCoords([row1, row2], 0, 4, "right"), { row: 0, col: 4 });
  assert.deepEqual(tv.moveFocusCoords([row1, row2], 0, 4, "down"), { row: 1, col: 4 });
  assert.deepEqual(tv.moveFocusCoords([row1, row2], 1, 4, "up"), { row: 0, col: 4 });
});

test("broken server skipping and faster embed timeout work cleanly", () => {
  assert.equal(tv.EMBED_LOAD_TIMEOUT_MS, 5500);
  const servers = [{ label: "A" }, { label: "B" }, { label: "C" }];
  assert.equal(tv.getInitialStandardServerIndex(servers, 0, { 0: true }), 1);
  assert.equal(tv.getInitialStandardServerIndex(servers, 2, { 0: true }), 2);
  assert.equal(tv.getInitialStandardServerIndex(servers, -1, { 0: true, 1: true }), 2);
});

test("sports SD-first helpers detect SD mirrors, slow connections, and reorder mirrors", () => {
  assert.equal(tv.isSdSportsMirror({ label: "PPV — SD Backup", url: "https://x.test/1" }), true);
  assert.equal(tv.isSdSportsMirror({ label: "Mirror 1", quality: "SD", url: "https://x.test/1" }), true);
  assert.equal(tv.isSdSportsMirror({ label: "Mirror 1 480p", url: "https://x.test/1" }), true);
  assert.equal(tv.isSdSportsMirror({ label: "PPV — HD Server", quality: "HD", url: "https://x.test/2" }), false);

  assert.equal(tv.isSlowNetworkConnection({ effectiveType: "3g" }), true);
  assert.equal(tv.isSlowNetworkConnection({ saveData: true, effectiveType: "4g" }), true);
  assert.equal(tv.isSlowNetworkConnection({ effectiveType: "4g", downlink: 1.5 }), true);
  assert.equal(tv.isSlowNetworkConnection({ effectiveType: "4g", downlink: 15 }), false);

  const mirrors = [
    { label: "HD 1", quality: "HD", url: "https://x.test/hd1" },
    { label: "SD 1", quality: "SD", url: "https://x.test/sd1" },
    { label: "HD 2", quality: "HD", url: "https://x.test/hd2" },
    { label: "SD 2", quality: "SD", url: "https://x.test/sd2" },
  ];
  assert.deepEqual(
    tv.orderSportsMirrors(mirrors, true).map((m) => m.label),
    ["SD 1", "SD 2", "HD 1", "HD 2"]
  );
  assert.deepEqual(
    tv.orderSportsMirrors(mirrors, false).map((m) => m.label),
    ["HD 1", "SD 1", "HD 2", "SD 2"]
  );
});

test("orderSportsMirrors always prioritizes DamiTV ahead of PPV and other providers", () => {
  assert.equal(tv.isDamiTvSportsMirror({ label: "DamiTV — Main Embed", url: "https://x.test/1" }), true);
  assert.equal(tv.isDamiTvSportsMirror({ label: "Main Feed", provider: "damitv", url: "https://x.test/2" }), true);
  assert.equal(tv.isDamiTvSportsMirror({ label: "PPV — HD Server", provider: "ppv", url: "https://x.test/3" }), false);

  const mixed = [
    { label: "PPV — HD Server", provider: "ppv", quality: "HD", url: "https://x.test/ppv-hd" },
    { label: "PPV — SD Backup", provider: "ppv", quality: "SD", url: "https://x.test/ppv-sd" },
    { label: "DamiTV — Main Embed", provider: "damitv", quality: "HD", url: "https://x.test/dami-hd" },
    { label: "DamiTV — SD Mirror", provider: "damitv", quality: "SD", url: "https://x.test/dami-sd" },
    { label: "IPTV (Ad-Free) — ESPN", provider: "iptv", quality: "HD", url: "https://x.test/iptv" },
  ];
  assert.deepEqual(
    tv.orderSportsMirrors(mixed, false).map((m) => m.label),
    [
      "DamiTV — Main Embed",
      "DamiTV — SD Mirror",
      "PPV — HD Server",
      "PPV — SD Backup",
      "IPTV (Ad-Free) — ESPN",
    ]
  );
  // Even with SD-first enabled, DamiTV stays ahead of PPV (SD DamiTV first, then HD DamiTV, then SD PPV, etc.)
  assert.deepEqual(
    tv.orderSportsMirrors(mixed, true).map((m) => m.label),
    [
      "DamiTV — SD Mirror",
      "DamiTV — Main Embed",
      "PPV — SD Backup",
      "PPV — HD Server",
      "IPTV (Ad-Free) — ESPN",
    ]
  );

  // When no DamiTV servers exist, falls back cleanly to PPV / others
  const noDami = [
    { label: "PPV — HD Server", provider: "ppv", quality: "HD", url: "https://x.test/ppv-hd" },
    { label: "IPTV (Ad-Free) — ESPN", provider: "iptv", quality: "HD", url: "https://x.test/iptv" },
  ];
  assert.deepEqual(
    tv.orderSportsMirrors(noDami, false).map((m) => m.label),
    ["PPV — HD Server", "IPTV (Ad-Free) — ESPN"]
  );
});

test("formatShortSportsServerLabel drops the provider prefix and caps long names", () => {
  assert.equal(tv.formatShortSportsServerLabel("DamiTV \u2014 NBA TV USA"), "NBA TV USA");
  assert.equal(tv.formatShortSportsServerLabel("PPV \u2014 SD Backup"), "SD Backup");
  assert.equal(tv.formatShortSportsServerLabel("HD 1"), "HD 1");
  assert.equal(tv.formatShortSportsServerLabel("  Mirror   1  "), "Mirror 1");
  assert.equal(tv.formatShortSportsServerLabel(""), "");
  // Still too long after dropping the provider: cut at a word boundary.
  assert.equal(
    tv.formatShortSportsServerLabel("StreamEast \u2014 Manchester United vs Liverpool HD"),
    "Manchester United\u2026"
  );
  // No provider prefix, long single label: capped the same way.
  const longNoDash = tv.formatShortSportsServerLabel("A Very Long Server Name Indeed");
  assert.ok(longNoDash.length <= 21 && longNoDash.endsWith("\u2026"));
});

test("TV embed resume helpers format timestamps and parse BingeAPI messages", () => {
  assert.equal(tv.formatTvResumeTime(0), null);
  assert.equal(tv.formatTvResumeTime(4.9), null);
  assert.equal(tv.formatTvResumeTime(1800), "30:00");
  assert.equal(tv.formatTvResumeTime(3665), "1:01:05");

  assert.deepEqual(
    tv.parseTvEmbedMessage({ source: "bingeapi_player", event: "time", info: 1812.5 }),
    { isBingeApi: true, event: "time", seconds: 1812.5 }
  );
  assert.deepEqual(
    tv.parseTvEmbedMessage(JSON.stringify({ type: "PLAYER_EVENT", data: { event: "timeupdate", currentTime: 600 } })),
    { isBingeApi: false, event: "timeupdate", seconds: 600 }
  );
  assert.equal(tv.parseTvEmbedMessage({ unrelated: true }), null);
});

test("computeHeroFocalPoint falls back cleanly on uniform or invalid images", () => {
  assert.deepEqual(tv.computeHeroFocalPoint(null, 0, 0), { x: 50, y: 25 });
  const makeFlat = (w, h) => {
    const buf = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      buf[i * 4] = 10;
      buf[i * 4 + 1] = 16;
      buf[i * 4 + 2] = 32;
      buf[i * 4 + 3] = 255;
    }
    return buf;
  };
  assert.deepEqual(tv.computeHeroFocalPoint(makeFlat(32, 18), 32, 18), { x: 50, y: 25 });
  assert.deepEqual(tv.computeHeroFocalPoint(makeFlat(24, 36), 24, 36), { x: 50, y: 12 });
});

test("computeHeroFocalPoint centers on faces and title in the upper section of posters", () => {
  const w = 48;
  const h = 72;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = 10;
    buf[i * 4 + 1] = 14;
    buf[i * 4 + 2] = 24;
    buf[i * 4 + 3] = 255;
  }

  // Character face in the upper section (y ≈ 22%..34%)
  for (let y = 16; y < 25; y++) {
    for (let x = 22; x < 34; x++) {
      const idx = (y * w + x) * 4;
      const shade = (x + y) % 2 === 0 ? 1 : 0.72;
      buf[idx] = Math.round(215 * shade);
      buf[idx + 1] = Math.round(162 * shade);
      buf[idx + 2] = Math.round(126 * shade);
    }
  }
  // High-contrast billing-block text at the bottom (y ≈ 82%..92%) should be ignored on posters
  for (let y = 59; y < 67; y++) {
    for (let x = 6; x < 42; x++) {
      if ((x + y) % 2 === 0) {
        const idx = (y * w + x) * 4;
        buf[idx] = 250;
        buf[idx + 1] = 250;
        buf[idx + 2] = 255;
      }
    }
  }

  const pt = tv.computeHeroFocalPoint(buf, w, h);
  assert.ok(pt.y >= 15 && pt.y <= 38, `expected upper-poster face y, got ${pt.y}`);
  assert.ok(pt.x >= 45 && pt.x <= 70, `expected face x, got ${pt.x}`);

  // Explicit FaceDetector bounding box in the upper section centers on eye level
  const boxPt = tv.computeHeroFocalPoint(
    new Uint8ClampedArray(w * h * 4).fill(255),
    w,
    h,
    [{ x: 0.35, y: 0.14, width: 0.24, height: 0.18 }]
  );
  assert.ok(boxPt.y >= 14 && boxPt.y <= 28, `expected face-box y near 21, got ${boxPt.y}`);
});

test("pickDistinctBackdrop picks a distinct backdrop and never duplicates the poster", () => {
  const movieWithBackdrop = {
    medium_cover_image: "https://image.tmdb.org/t/p/w342/poster123.jpg",
    large_cover_image: "https://image.tmdb.org/t/p/w500/poster123.jpg",
    background_image: "https://image.tmdb.org/t/p/w1280/backdrop999.jpg",
    background_image_original: "https://image.tmdb.org/t/p/w1280/backdrop999.jpg",
  };
  assert.equal(
    tv.pickDistinctBackdrop(movieWithBackdrop, "movie", false),
    "https://image.tmdb.org/t/p/w1280/backdrop999.jpg"
  );

  // Same TMDB image at a different resolution must be rejected as a duplicate of the poster
  const movieSameImageDifferentSize = {
    medium_cover_image: "https://image.tmdb.org/t/p/w342/poster123.jpg",
    large_cover_image: "https://image.tmdb.org/t/p/w500/poster123.jpg",
    background_image: "https://image.tmdb.org/t/p/w1280/poster123.jpg",
    background_image_original: "https://image.tmdb.org/t/p/original/poster123.jpg",
  };
  assert.equal(tv.pickDistinctBackdrop(movieSameImageDifferentSize, "movie", false), "");

  // Falls back to distinct screenshot when background_image duplicates poster
  const movieWithScreenshot = {
    large_cover_image: "https://image.tmdb.org/t/p/w500/poster123.jpg",
    background_image: "https://image.tmdb.org/t/p/w500/poster123.jpg",
    large_screenshot_image1: "https://example.com/scene1.jpg",
  };
  assert.equal(
    tv.pickDistinctBackdrop(movieWithScreenshot, "movie", false),
    "https://example.com/scene1.jpg"
  );

  // Series / anime distinct backdrop check
  assert.equal(
    tv.pickDistinctBackdrop(
      {
        poster: "https://image.tmdb.org/t/p/w500/s1.jpg",
        backdrop: "https://image.tmdb.org/t/p/w1280/s1_bg.jpg",
      },
      "series",
      false
    ),
    "https://image.tmdb.org/t/p/w1280/s1_bg.jpg"
  );
  assert.equal(
    tv.pickDistinctBackdrop(
      {
        poster: "https://image.tmdb.org/t/p/w500/s1.jpg",
        backdrop: "https://image.tmdb.org/t/p/w1280/s1.jpg",
      },
      "series",
      false
    ),
    ""
  );
});

test("getServerGuideConfig resolves BingeAPI and VidPro guides and returns null for unconfigured servers", () => {
  const guide = tv.getServerGuideConfig("BingeAPI");
  assert.ok(guide, "expected BingeAPI guide config");
  assert.equal(guide.key, "bingeapi");
  assert.equal(guide.image, "/tv/guides/bingeapi.png");
  assert.equal(guide.items.length, 6);
  assert.equal(tv.getServerGuideConfig("  binge api "), guide);

  const vidProGuide = tv.getServerGuideConfig("VidPro");
  assert.ok(vidProGuide, "expected VidPro guide config");
  assert.equal(vidProGuide.key, "vidpro");
  assert.equal(vidProGuide.image, "/tv/guides/vidpro.png");
  assert.equal(vidProGuide.items.length, 6);
  assert.equal(tv.getServerGuideConfig("vid pro"), vidProGuide);

  const embedWaveGuide = tv.getServerGuideConfig("EmbedWave");
  assert.ok(embedWaveGuide, "expected EmbedWave guide config");
  assert.equal(embedWaveGuide.key, "embedwave");
  assert.equal(embedWaveGuide.image, "/tv/guides/embedwave.png");
  assert.equal(embedWaveGuide.items.length, 5);
  assert.equal(tv.getServerGuideConfig("embed wave"), embedWaveGuide);

  const vidLinkGuide = tv.getServerGuideConfig("VidLink");
  assert.ok(vidLinkGuide, "expected VidLink guide config");
  assert.equal(vidLinkGuide.key, "vidlink");
  assert.equal(vidLinkGuide.image, "/tv/guides/vidlink.png");
  assert.equal(vidLinkGuide.items.length, 5);
  assert.equal(tv.getServerGuideConfig("vid link"), vidLinkGuide);

  const megaPlaySubGuide = tv.getServerGuideConfig("MegaPlay Sub");
  assert.ok(megaPlaySubGuide, "expected MegaPlay Sub guide config");
  assert.equal(megaPlaySubGuide.key, "megaplay");
  assert.equal(megaPlaySubGuide.image, "/tv/guides/megaplay.png");
  assert.equal(megaPlaySubGuide.items.length, 6);
  assert.equal(tv.getServerGuideConfig("MegaPlay Dub"), megaPlaySubGuide);
  assert.equal(tv.getServerGuideConfig("megaplay"), megaPlaySubGuide);

  assert.equal(tv.getServerGuideConfig("UnknownServer"), null);
  assert.equal(tv.getServerGuideConfig(""), null);
});

test("countLiveSportsByLeague tallies only live ('in') sports events for All and each league", () => {
  const counts = tv.countLiveSportsByLeague([
    { league: "nhl", status: "in" },
    { league: "NHL", status: "in" },
    { league: "NBA", status: "pre" },
    { league: "nba", status: "post" },
    { league: "ufc", status: "in" },
    null,
  ]);
  assert.deepEqual(counts, { All: 3, NHL: 2, UFC: 1 });
  assert.deepEqual(tv.countLiveSportsByLeague([]), { All: 0 });
});

test("shouldEnableApkPlayerCursor stays off while loading or showing the server guide", () => {
  assert.equal(tv.shouldEnableApkPlayerCursor(null), false);
  assert.equal(
    tv.shouldEnableApkPlayerCursor({
      hasActivePlayer: false,
      serverGuideOpen: false,
      hasSuspendedEmbed: false,
      hasGuideAutoTimer: false,
    }),
    false
  );
  assert.equal(
    tv.shouldEnableApkPlayerCursor({
      hasActivePlayer: true,
      serverGuideOpen: true,
      hasSuspendedEmbed: false,
      hasGuideAutoTimer: false,
    }),
    false
  );
  assert.equal(
    tv.shouldEnableApkPlayerCursor({
      hasActivePlayer: true,
      serverGuideOpen: false,
      hasSuspendedEmbed: true,
      hasGuideAutoTimer: false,
    }),
    false
  );
  assert.equal(
    tv.shouldEnableApkPlayerCursor({
      hasActivePlayer: true,
      serverGuideOpen: false,
      hasSuspendedEmbed: false,
      hasGuideAutoTimer: true,
    }),
    false
  );
  assert.equal(
    tv.shouldEnableApkPlayerCursor({
      hasActivePlayer: true,
      serverGuideOpen: false,
      menuOpen: true,
      hasSuspendedEmbed: false,
      hasGuideAutoTimer: false,
    }),
    false
  );
  assert.equal(
    tv.shouldEnableApkPlayerCursor({
      hasActivePlayer: true,
      serverGuideOpen: false,
      menuOpen: false,
      hasSuspendedEmbed: false,
      hasGuideAutoTimer: false,
    }),
    true
  );
});

test("fetchDedupedCatalogPage prevents Page 1 movies from reappearing on Page 2", async () => {
  const store = {};
  const apiCalls = [];
  const homeSeed = [
    { id: 1, title: "Dune", year: 2021, imdb_code: "tt1160419" },
    { id: 2, title: "After the Silence", year: 2026 },
    { id: 3, title: "Crypto", year: 2019 },
    { id: 4, title: "My Face", year: 2025 },
  ];
  const apiPages = {
    1: {
      data: [
        { id: 1, title: "Dune", year: 2021 }, // same id
        { id: 99, title: "After the Silence", year: 2026 }, // different provider id, same title+year
        { id: 5, title: "New Movie 5", year: 2026 },
        { id: 6, title: "New Movie 6", year: 2026 },
      ],
      totalPages: 5,
      hasMore: true,
    },
    2: {
      data: [
        { id: 100, title: "Dune Alternate", year: 2021, imdb_code: "tt1160419" }, // same imdb_code
        { id: 4, title: "My Face", year: 2025 }, // already on page 1
        { id: 7, title: "New Movie 7", year: 2026 },
        { id: 8, title: "New Movie 8", year: 2026 },
      ],
      totalPages: 5,
      hasMore: true,
    },
  };

  const fetchApi = async (apiPage) => {
    apiCalls.push(apiPage);
    return apiPages[apiPage] || { data: [], totalPages: 5, hasMore: false };
  };

  const page1 = await tv.fetchDedupedCatalogPage(
    store,
    "movies:4:",
    1,
    4,
    "movies",
    fetchApi,
    async () => homeSeed
  );
  assert.deepEqual(
    page1.items.map((m) => m.id),
    [1, 2, 3, 4]
  );

  const page2 = await tv.fetchDedupedCatalogPage(
    store,
    "movies:4:",
    2,
    4,
    "movies",
    fetchApi,
    async () => homeSeed
  );
  assert.deepEqual(
    page2.items.map((m) => m.id),
    [5, 6, 7, 8]
  );

  // Going back to page 1 serves the cached slice without extra API calls
  const callsBeforeBack = apiCalls.length;
  const page1Again = await tv.fetchDedupedCatalogPage(
    store,
    "movies:4:",
    1,
    4,
    "movies",
    fetchApi,
    async () => homeSeed
  );
  assert.deepEqual(
    page1Again.items.map((m) => m.id),
    [1, 2, 3, 4]
  );
  assert.equal(apiCalls.length, callsBeforeBack);
});

test("fetchDedupedCatalogPage deduplicates overlapping backend pages and tops up for series/anime/genres", async () => {
  const store = {};
  const apiPages = {
    1: { data: [{ id: 10 }, { id: 11 }, { id: 12 }, { id: 13 }], totalPages: 4, hasMore: true },
    // Simulate TMDB filtered slice overlap where ids 12 & 13 repeat on backend page 2
    2: { data: [{ id: 12 }, { id: 13 }, { id: 14 }, { id: 15 }], totalPages: 4, hasMore: true },
    3: { data: [{ id: 15 }, { id: 16 }, { id: 17 }, { id: 18 }], totalPages: 4, hasMore: true },
  };
  const fetchApi = async (apiPage) => apiPages[apiPage] || { data: [], totalPages: 4, hasMore: false };

  const p1 = await tv.fetchDedupedCatalogPage(store, "series:4:Drama", 1, 4, "series", fetchApi, null);
  const p2 = await tv.fetchDedupedCatalogPage(store, "series:4:Drama", 2, 4, "series", fetchApi, null);

  assert.deepEqual(
    p1.items.map((x) => x.id),
    [10, 11, 12, 13]
  );
  assert.deepEqual(
    p2.items.map((x) => x.id),
    [14, 15, 16, 17]
  );
});

test("dedupeCatalogItems removes duplicate sports and fixtures before page slicing", () => {
  const sports = tv.dedupeCatalogItems(
    [
      { slug: "nba-lal-bos", title: "LAL vs BOS" },
      { slug: "NBA-LAL-BOS", title: "LAL vs BOS" },
      { slug: "nfl-kc-buf", title: "KC vs BUF" },
    ],
    "sports"
  );
  assert.deepEqual(
    sports.map((s) => s.slug),
    ["nba-lal-bos", "nfl-kc-buf"]
  );

  const fixtures = tv.dedupeCatalogItems(
    [
      { id: 501, home: "A", away: "B" },
      { id: 501, home: "A", away: "B" },
      { id: 502, home: "C", away: "D" },
    ],
    "fixture"
  );
  assert.deepEqual(
    fixtures.map((f) => f.id),
    [501, 502]
  );
});

test("shouldAutoEnableLowEndMode enables on low-spec TVs on first open and respects manual preference", () => {
  assert.equal(
    tv.shouldAutoEnableLowEndMode({
      storedValue: null,
      deviceMemory: 2,
      hardwareConcurrency: 4,
      isTvDevice: true,
      saveData: false,
    }),
    true
  );
  assert.equal(
    tv.shouldAutoEnableLowEndMode({
      storedValue: null,
      deviceMemory: 0,
      hardwareConcurrency: 4,
      isTvDevice: true,
      saveData: false,
    }),
    true
  );
  // Desktop with 8 GB RAM / 8 cores stays normal mode
  assert.equal(
    tv.shouldAutoEnableLowEndMode({
      storedValue: null,
      deviceMemory: 8,
      hardwareConcurrency: 8,
      isTvDevice: false,
      saveData: false,
    }),
    false
  );
  // Respects user explicitly turning Low-End Mode off
  assert.equal(
    tv.shouldAutoEnableLowEndMode({
      storedValue: "false",
      deviceMemory: 1,
      hardwareConcurrency: 4,
      isTvDevice: true,
      saveData: true,
    }),
    false
  );
});

test("Recently Played helpers parse episodes, format time left, and drop finished titles", () => {
  assert.deepEqual(
    tv.parseContinueWatchingEpisode({ kind: "series", href: "/watch/series/42?season=2&episode=5" }),
    { season: 2, episode: 5 }
  );
  assert.deepEqual(
    tv.parseContinueWatchingEpisode({ kind: "anime", href: "/watch/anime/99?episode=7" }),
    { season: 0, episode: 7 }
  );
  assert.equal(tv.formatContinueTimeLeft(1800, 5400), "1h left");
  assert.equal(tv.formatContinueTimeLeft(600, 1800), "20m left");
  assert.equal(tv.formatContinueTimeLeft(125, 0), "Resume at 2:05");

  const inProgress = tv.buildContinueWatchingEntry(null, {
    key: "movie-10",
    id: 10,
    kind: "movie",
    title: "Inception",
    currentTime: 1800,
    duration: 7200,
    updatedAt: 1000,
  });
  assert.equal(inProgress.progress, 25);
  assert.equal(inProgress.href, "/watch/movie/10");

  // >= 95% watched returns null so it is removed from Recently Played
  const finished = tv.buildContinueWatchingEntry(inProgress, {
    key: "movie-10",
    id: 10,
    kind: "movie",
    title: "Inception",
    currentTime: 6900,
    duration: 7200,
  });
  assert.equal(finished, null);
});

test("resolveSeeMoreMoviesGenre retains active Movies genre filter or falls back to movie primary genre", () => {
  assert.equal(
    tv.resolveSeeMoreMoviesGenre(
      { path: "/tv/watch/movie/346364", genre: "All" },
      [{ route: { path: "/tv/movies", genre: "Horror" } }],
      ["Action", "Horror"]
    ),
    "Horror"
  );
  assert.equal(
    tv.resolveSeeMoreMoviesGenre(
      { path: "/tv/watch/movie/474350", genre: "All" },
      [
        { route: { path: "/tv/movies", genre: "Horror" } },
        { route: { path: "/tv/watch/movie/346364", genre: "All" } },
      ],
      ["Drama", "Horror"]
    ),
    "Horror"
  );
  assert.equal(
    tv.resolveSeeMoreMoviesGenre(
      { path: "/tv/watch/movie/346364", genre: "All" },
      [{ route: { path: "/tv/movies", genre: "All" } }],
      ["Horror", "Thriller"]
    ),
    "Horror"
  );
  assert.equal(
    tv.resolveSeeMoreMoviesGenre(
      { path: "/tv/watch/movie/346364", genre: "All" },
      [{ route: { path: "/tv", genre: "All" } }],
      ["Science Fiction", "Action"]
    ),
    "Sci-Fi"
  );
  assert.equal(
    tv.resolveSeeMoreMoviesGenre(
      { path: "/tv/watch/movie/346364", genre: "All" },
      [{ route: { path: "/tv", genre: "All" } }],
      ["Documentary"]
    ),
    "All"
  );
  assert.equal(
    tv.resolveSeeMoreMoviesGenre(
      { path: "/tv/watch/movie/346364", genre: "Action" },
      [],
      ["Horror"]
    ),
    "Action"
  );
});

test("parseTvResolutionTier, formatTvDualResolution, resolveTvItemResolution, and extractTvItemYear classify CAM/HD/4K cleanly", () => {
  assert.equal(tv.parseTvResolutionTier("CAM"), "CAM");
  assert.equal(tv.parseTvResolutionTier("HDCAM 1080p"), "CAM");
  assert.equal(tv.parseTvResolutionTier("1080p"), "HD");
  assert.equal(tv.parseTvResolutionTier("HD"), "HD");
  assert.equal(tv.parseTvResolutionTier("2160p"), "4K");
  assert.equal(tv.parseTvResolutionTier("SD"), "");

  assert.equal(tv.formatTvDualResolution("HD", "4K"), "HD/4K");
  assert.equal(tv.formatTvDualResolution("CAM", "HD"), "CAM/HD");
  assert.equal(tv.formatTvDualResolution("HD", "HD"), "HD");
  assert.equal(tv.formatTvDualResolution("4K", "4K"), "4K");
  assert.equal(tv.parseTvResolutionLabel("HD/HD"), "HD");
  assert.equal(tv.parseTvResolutionLabel("HD/4K"), "HD/4K");

  assert.equal(
    tv.resolveTvItemResolution("movie", { torrents: [{ quality: "2160p" }, { quality: "720p" }] }),
    "4K"
  );
  assert.equal(
    tv.resolveTvItemResolution("movie", { torrents: [{ quality: "1080p" }] }, "4K"),
    "HD/4K"
  );
  assert.equal(
    tv.resolveTvItemResolution("movie", { torrents: [{ quality: "1080p" }] }, "HD"),
    "HD"
  );
  assert.equal(tv.resolveTvItemResolution("movie", { quality: "CAM" }), "CAM");
  assert.equal(tv.resolveTvItemResolution("movie", {}), "");
  assert.equal(tv.resolveTvItemResolution("series", {}), "");
  assert.equal(tv.resolveTvItemResolution("anime", { quality: "HD" }), "HD");
  assert.equal(
    tv.resolveTvItemResolution("fixture", { embed_streams: [{ quality: "SD" }, { quality: "HD" }] }),
    "HD"
  );
  assert.equal(
    tv.resolveTvItemResolution("fixture", { embed_streams: [{ quality: "SD" }] }),
    ""
  );

  assert.equal(tv.extractTvItemYear("movie", { year: 2026 }), "2026");
  assert.equal(tv.extractTvItemYear("fixture", { start: "2026-12-25T18:00:00.000Z" }), "2026");
  assert.equal(tv.extractTvItemYear("series", { premiered: "2025-04-01" }), "2025");
  assert.equal(tv.extractTvItemYear("movie", {}), "");
});

test("isTvCamTitle and buildCamUniversalPlayerQuery only activate CAM scan for CAM titles", () => {
  assert.equal(tv.isTvCamTitle("movie", { quality: "CAM" }, null), true);
  assert.equal(
    tv.isTvCamTitle("movie", { quality: "CAM", torrents: [{ quality: "1080p", type: "torrentio", title: "Jumanji.2026.1080p" }] }, null),
    true
  );
  assert.equal(
    tv.isTvCamTitle("movie", { quality: "CAM", torrents: [{ quality: "1080p", type: "web", title: "Movie.2026.1080p.WEB-DL" }] }, { quality: "CAM" }),
    false
  );
  assert.equal(tv.isTvCamTitle("movie", {}, { quality: "CAM" }), true);
  assert.equal(tv.isTvCamTitle("movie", { quality: "4K" }, null), false);
  assert.equal(tv.isTvCamTitle("series", { quality: "CAM" }, null), true);
  assert.equal(tv.isTvCamTitle("anime", { quality: "CAM" }, null), true);
  assert.equal(tv.isTvCamTitle("fixture", { quality: "CAM" }, null), false);

  const movieQ = new URLSearchParams(
    tv.buildCamUniversalPlayerQuery("movie", "tt1234567", 0, 0, "en")
  );
  assert.equal(movieQ.get("id"), "tt1234567");
  assert.equal(movieQ.get("type"), "movie");
  assert.equal(movieQ.get("server"), "auto");
  assert.equal(movieQ.get("cam"), "1");
  assert.equal(movieQ.get("sub"), "en");

  const animeQ = new URLSearchParams(
    tv.buildCamUniversalPlayerQuery("anime", "21", 0, 3, "tl", "dub")
  );
  assert.equal(animeQ.get("type"), "anime");
  assert.equal(animeQ.get("episode"), "3");
  assert.equal(animeQ.get("cam"), "1");
  assert.equal(animeQ.get("audio"), "dub");
});

test("resolveTvDetailResolution syncs detail badge with detected resolution across movies, series, and anime", () => {
  // 4K movie where 720p torrent is ordered first for fast startup must still display 4K
  assert.equal(
    tv.resolveTvDetailResolution(
      "movie",
      {
        torrents: [
          { quality: "720p", type: "yts" },
          { quality: "1080p", type: "yts" },
          { quality: "2160p", type: "yts" },
        ],
      },
      null
    ),
    "4K"
  );
  // Explicit CAM movie stays CAM when no verified non-CAM digital/disc release exists
  assert.equal(
    tv.resolveTvDetailResolution("movie", { quality: "CAM", torrents: [] }, null),
    "CAM"
  );
  // Preview CAM flag carries over if detail lacks verified digital torrents
  assert.equal(
    tv.resolveTvDetailResolution("movie", { torrents: [] }, { quality: "CAM" }),
    "CAM"
  );
  // Verified digital release overrides CAM preview
  assert.equal(
    tv.resolveTvDetailResolution(
      "movie",
      {
        quality: "CAM",
        torrents: [{ quality: "2160p", type: "web", title: "Movie.2026.2160p.WEB-DL" }],
      },
      { quality: "CAM" }
    ),
    "4K"
  );
  // Series and Anime honor explicit quality/CAM, dual-source torrents, and avoid fake 4K defaults
  assert.equal(tv.resolveTvDetailResolution("series", { id: 1, name: "Show" }, null), "");
  assert.equal(tv.resolveTvDetailResolution("series", { id: 1, quality: "HD" }, null), "HD");
  assert.equal(
    tv.resolveTvDetailResolution(
      "series",
      { id: 1, name: "Show", embedded_quality: "HD" },
      null,
      [{ quality: "2160p", title: "Show.S01E01.2160p" }]
    ),
    "4K/HD"
  );
  assert.equal(
    tv.resolveTvDetailResolution(
      "series",
      { id: 1, name: "Show", embedded_quality: "HD" },
      null,
      [{ quality: "1080p", title: "Show.S01E01.1080p" }]
    ),
    "HD"
  );
  assert.equal(tv.resolveTvDetailResolution("series", { id: 1, quality: "CAM" }, null), "CAM");
  assert.equal(tv.resolveTvDetailResolution("anime", { id: 2, title: "Anime" }, null), "");
  assert.equal(
    tv.resolveTvDetailResolution(
      "anime",
      { id: 2, title: "Anime", embedded_quality: "HD" },
      null,
      [{ quality: "2160p", title: "Anime.01.2160p" }]
    ),
    "4K/HD"
  );
  assert.equal(tv.resolveTvDetailResolution("anime", { id: 2, quality: "CAM" }, null), "CAM");

  // Live TV embed postMessage resolution parser
  assert.equal(
    tv.parseTvEmbedResolutionEvent({ source: "bingeapi_player", event: "quality", info: "2160p" }),
    "4K"
  );
  assert.equal(
    tv.parseTvEmbedResolutionEvent({ type: "PLAYER_EVENT", data: { event: "loadedmetadata", videoHeight: 1080 } }),
    "HD"
  );
  assert.equal(tv.parseTvEmbedResolutionEvent({ source: "bingeapi_player", event: "time", info: 42 }), "");
});

test("TV player navbar collapses to idle badge after 3s unless menu, guide, tip, or hover is active", () => {
  assert.equal(tv.PLAYER_CURSOR_BAR_IDLE_MS, 3000);
  assert.equal(
    tv.shouldCollapseCursorBar({
      menuOpen: false,
      serverGuideOpen: false,
      camServerTipVisible: false,
      hovered: false,
    }),
    true
  );
  assert.equal(
    tv.shouldCollapseCursorBar({
      menuOpen: true,
      serverGuideOpen: false,
      camServerTipVisible: false,
      hovered: false,
    }),
    false
  );
  assert.equal(
    tv.shouldCollapseCursorBar({
      menuOpen: false,
      serverGuideOpen: true,
      camServerTipVisible: false,
      hovered: false,
    }),
    false
  );
  assert.equal(
    tv.shouldCollapseCursorBar({
      menuOpen: false,
      serverGuideOpen: false,
      camServerTipVisible: true,
      hovered: false,
    }),
    false
  );
  assert.equal(
    tv.shouldCollapseCursorBar({
      menuOpen: false,
      serverGuideOpen: false,
      camServerTipVisible: false,
      hovered: true,
    }),
    false
  );
});

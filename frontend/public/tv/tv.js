/* ArvlFlix TV Mode — Vanilla JS, zero dependencies, D-pad first, TV-only navigation */
(function (root) {
  "use strict";

  var TV_MODE_KEY = "arvlflix_mode";
  var LEGACY_TV_MODE_KEY = "arvlflix_tv_mode";
  var MY_LIST_KEY = "arvlflix_my_list";
  var LAST_WATCHED_KEY = "arvlflix_tv_last_watched";
  var GLOBAL_FIXTURES_URL = "/sports/sportplus";

  var HOME_ROW_LIMIT = 8;
  var POSTER_PAGE_SIZE = 12;
  var SPORTS_PAGE_SIZE = 6;
  var SEARCH_DEBOUNCE_MS = 250;
  var SEARCH_MAX_RESULTS = 20;
  var PLAYER_HUD_HIDE_MS = 3000;

  var TIZEN_BACK = 10009;
  var WEBOS_BACK = 461;

  var MOVIE_GENRES = ["All", "Action", "Drama", "Comedy", "Documentary", "Sci-Fi"];
  var SERIES_GENRES = ["All", "Action", "Drama", "Comedy", "Documentary", "Sci-Fi"];
  var ANIME_GENRES = ["All", "Action", "Adventure", "Comedy", "Drama", "Fantasy"];

  // Ordered to match frontend/app/api/universal/route.ts
  var MOVIE_TV_SERVERS = [
    "BingeAPI", "VidFast", "CineSrc", "EmbedWave", "VidRock", "VixSrc",
    "Vidora", "MappleTV", "VidLink", "VidSrc V2", "VidSrc V1", "VidCore",
    "Rive", "Embed.su", "VidKing", "VidSpark", "VidBolt", "VidRush",
  ];
  var ANIME_SERVERS = [
    "VidNest", "VidRock", "VidSrc Su", "Vidora", "VidSrc CC", "VidNest Dub",
    "VidLink", "VidLink Dub", "VidSrc ICU", "AutoEmbed",
  ];

  // ---------- Pure Helpers (exported for unit tests) ----------

  function toSmallPoster(url) {
    if (!url || typeof url !== "string") return "";
    if (url.indexOf("image.tmdb.org/t/p/") !== -1) {
      return url.replace(/\/t\/p\/(?:original|w\d+)\//, "/t/p/w185/");
    }
    return url;
  }

  function toSmallBackdrop(url) {
    if (!url || typeof url !== "string") return "";
    if (url.indexOf("image.tmdb.org/t/p/") !== -1) {
      return url.replace(/\/t\/p\/(?:original|w\d+)\//, "/t/p/w300/");
    }
    return url;
  }

  function toHeroBackdrop(url) {
    if (!url || typeof url !== "string") return "";
    if (url.indexOf("image.tmdb.org/t/p/") !== -1) {
      return url.replace(/\/t\/p\/(?:original|w\d+)\//, "/t/p/w780/");
    }
    return url;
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
        c = clamp(c, 0, Math.max(0, (rows[r] || []).length - 1));
      }
    } else if (direction === "down") {
      if (r < rows.length - 1) {
        r = r + 1;
        c = clamp(c, 0, Math.max(0, (rows[r] || []).length - 1));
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
    return null;
  }

  function computeTotalPages(totalItems, pageSize) {
    if (!totalItems || totalItems <= 0) return 1;
    return Math.max(1, Math.ceil(totalItems / pageSize));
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
      season: isNaN(seasonNum) || seasonNum < 1 ? 0 : seasonNum,
      episode: isNaN(epNum) || epNum < 1 ? 0 : epNum,
      mediaType: "",
      mediaId: "",
    };

    var watchMatch = path.match(/^\/tv\/watch\/(movie|series|anime|sports)\/(.+)$/);
    if (watchMatch) {
      route.mediaType = watchMatch[1];
      route.mediaId = decodeURIComponent(watchMatch[2]);
      return route;
    }

    var playMatch = path.match(/^\/tv\/play\/(movie|series|anime|sports)\/(.+)$/);
    if (playMatch) {
      route.mediaType = playMatch[1];
      route.mediaId = decodeURIComponent(playMatch[2]);
      return route;
    }

    return route;
  }

  // Export pure helpers when loaded in Node for testing
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      toSmallPoster: toSmallPoster,
      moveFocusCoords: moveFocusCoords,
      classifyRemoteKey: classifyRemoteKey,
      computeTotalPages: computeTotalPages,
      parseTvPath: parseTvPath,
      TIZEN_BACK: TIZEN_BACK,
      WEBOS_BACK: WEBOS_BACK,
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
    external:
      '<svg class="tv-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    externalLarge:
      '<svg class="tv-fixtures-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
  };

  // ---------- App State & Caches ----------

  var appEl = document.getElementById("tv-app");
  var infoTitleEl = document.getElementById("tv-info-title");
  var infoSubEl = document.getElementById("tv-info-sub");

  var focusRows = [];
  var focusRow = 0;
  var focusCol = 0;
  var navStack = [];
  var currentRoute = null;
  var renderToken = 0;
  var searchTimer = null;
  var activeCleanup = null;

  var cache = {
    homeMovies: null,
    moviesPages: {},
    seriesPages: {},
    animePages: {},
    sportsAll: null,
    itemPreview: {},
    detail: {},
  };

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

  function applyFocus(shouldScroll) {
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

    if (shouldScroll !== false) {
      if (focusRow === 0 && !document.body.classList.contains("tv-player-mode")) {
        window.scrollTo(0, 0);
      } else if (typeof active.el.scrollIntoView === "function") {
        active.el.scrollIntoView({ block: "center", inline: "center", behavior: "auto" });
      }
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
      if (info.meta && info.meta.onActivate) info.meta.onActivate();
    });
    elNode.addEventListener("focus", function () {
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
      season: nextRoute.season !== undefined ? nextRoute.season : parsed.season,
      episode: nextRoute.episode !== undefined ? nextRoute.episode : parsed.episode,
      mediaType: nextRoute.mediaType || parsed.mediaType,
      mediaId: nextRoute.mediaId || parsed.mediaId,
    };

    if (currentRoute && !opts.replace) {
      navStack.push({
        route: currentRoute,
        focusRow: focusRow,
        focusCol: focusCol,
      });
    }
    currentRoute = merged;
    try {
      window.history.replaceState({ tvRoute: merged }, "", routeToUrl(merged));
    } catch (e) {
      // Ignore history errors
    }
    renderCurrentRoute(opts.focusRow, opts.focusCol, opts.keepPagerId || null);
  }

  function goBack() {
    if (currentRoute && currentRoute._onBack && currentRoute._onBack()) {
      return;
    }

    if (!currentRoute || currentRoute.path === "/tv") {
      focusRow = 0;
      focusCol = 0;
      applyFocus(true);
      return;
    }

    if (navStack.length > 0) {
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

    navigate({ path: "/tv", page: 1, scope: "", query: "", genre: "All" }, { replace: true, focusRow: 0, focusCol: 0 });
  }

  function openExternalFixtures() {
    var win = window.open(GLOBAL_FIXTURES_URL, "_blank", "noopener");
    if (!win) {
      window.location.href = GLOBAL_FIXTURES_URL;
    }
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

  function openPlayer(kind, id, season, episode) {
    navigate({
      path: "/tv/play/" + kind + "/" + encodeURIComponent(id),
      mediaType: kind,
      mediaId: String(id),
      season: season || 0,
      episode: episode || 0,
    });
  }

  function exitToFullDesign() {
    try {
      window.localStorage.removeItem(TV_MODE_KEY);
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

  // ---------- Data Fetching (Reusing Existing APIs) ----------

  function fetchJsonWithMeta(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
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

  function fetchMoviesPage(tvPage, size, genre) {
    var pageSize = size || POSTER_PAGE_SIZE;
    var activeGenre = genre && genre !== "All" ? genre : "";
    var key = tvPage + ":" + pageSize + ":" + activeGenre;
    if (cache.moviesPages[key]) return Promise.resolve(cache.moviesPages[key]);

    var url = "/api/movies?category=all&limit=" + pageSize + "&page=" + tvPage;
    if (activeGenre) url += "&genre=" + encodeURIComponent(activeGenre);

    return fetchJsonWithMeta(url).then(function (res) {
      var list = Array.isArray(res.data) ? res.data : [];
      var totalPages = res.totalPages > 0 ? res.totalPages : res.hasMore ? tvPage + 1 : tvPage;

      if (tvPage === 1 && !activeGenre) {
        return fetchHomeMovies()
          .then(function (homeList) {
            var items = homeList.length > 0 ? homeList.slice(0, pageSize) : list;
            var entry = { items: items, totalPages: totalPages, totalCount: totalPages * pageSize };
            cache.moviesPages[key] = entry;
            return entry;
          })
          .catch(function () {
            var entry = { items: list, totalPages: totalPages, totalCount: totalPages * pageSize };
            cache.moviesPages[key] = entry;
            return entry;
          });
      }

      var entry = { items: list, totalPages: totalPages, totalCount: totalPages * pageSize };
      cache.moviesPages[key] = entry;
      return entry;
    });
  }

  function fetchSeriesPage(page, limit, genre) {
    var size = limit || POSTER_PAGE_SIZE;
    var activeGenre = genre && genre !== "All" ? genre : "";
    var key = page + ":" + size + ":" + activeGenre;
    if (cache.seriesPages[key]) return Promise.resolve(cache.seriesPages[key]);

    var url = "/api/series?limit=" + size + "&page=" + page;
    if (activeGenre) url += "&genre=" + encodeURIComponent(activeGenre);

    return fetchJsonWithMeta(url).then(function (res) {
      var list = Array.isArray(res.data) ? res.data : [];
      var totalPages = res.totalPages > 0 ? res.totalPages : res.hasMore ? page + 1 : page;
      var entry = { items: list, totalPages: totalPages, totalCount: totalPages * size };
      cache.seriesPages[key] = entry;
      return entry;
    });
  }

  function fetchAnimePage(page, limit, genre) {
    var size = limit || POSTER_PAGE_SIZE;
    var activeGenre = genre && genre !== "All" ? genre : "";
    var key = page + ":" + size + ":" + activeGenre;
    if (cache.animePages[key]) return Promise.resolve(cache.animePages[key]);

    var url = "/api/anime?limit=" + size + "&page=" + page;
    if (activeGenre) url += "&genre=" + encodeURIComponent(activeGenre);

    return fetchJsonWithMeta(url).then(function (res) {
      var list = Array.isArray(res.data) ? res.data : [];
      var totalPages = res.totalPages > 0 ? res.totalPages : res.hasMore ? page + 1 : page;
      var entry = { items: list, totalPages: totalPages, totalCount: totalPages * size };
      cache.animePages[key] = entry;
      return entry;
    });
  }

  function fetchAllSports() {
    if (cache.sportsAll) return Promise.resolve(cache.sportsAll);
    return fetchJsonWithMeta("/api/sports/events").then(function (res) {
      var list = Array.isArray(res.data) ? res.data : [];
      cache.sportsAll = list;
      return list;
    });
  }

  function fetchDetailPayload(kind, id) {
    var key = kind + ":" + id;
    if (cache.detail[key]) return Promise.resolve(cache.detail[key]);

    var url =
      kind === "movie"
        ? "/api/movies/" + encodeURIComponent(id)
        : kind === "series"
          ? "/api/series/" + encodeURIComponent(id)
          : kind === "anime"
            ? "/api/anime/" + encodeURIComponent(id)
            : "/api/sports/events/" + encodeURIComponent(id);

    return fetchJsonWithMeta(url).then(function (res) {
      cache.detail[key] = res.data;
      return res.data;
    });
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
    if (ev.status === "in") return "LIVE";
    if (ev.status === "post") {
      return ev.home_score && ev.away_score ? "Final " + ev.home_score + "-" + ev.away_score : "Final";
    }
    if (!ev.starts_at) return "Upcoming";
    try {
      var d = new Date(ev.starts_at);
      return d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    } catch (e) {
      return "Upcoming";
    }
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

    var tabs = [
      { id: "home", label: "Home", path: "/tv", sub: "Featured and trending rows" },
      { id: "movies", label: "Movies", path: "/tv/movies", sub: "Browse movies by genre" },
      { id: "series", label: "Series", path: "/tv/series", sub: "Browse series by genre" },
      { id: "anime", label: "Anime", path: "/tv/anime", sub: "Browse anime by genre" },
      { id: "sports", label: "Sports", path: "/tv/sports", sub: "Live and upcoming matches" },
      { id: "saved", label: "Saved", path: "/tv/saved", sub: "Your saved titles (" + readSavedMovies().length + ")" },
    ];

    var topRow = [];
    tabs.forEach(function (t) {
      var tabBtn = el(
        "button",
        "tv-nav-tab" + (activeTab === t.id ? " tv-nav-tab-active" : ""),
        t.label
      );
      tabBtn.type = "button";
      navPills.appendChild(tabBtn);
      topRow.push({
        el: tabBtn,
        title: t.label,
        subtitle: t.sub,
        onActivate: function () {
          if (activeTab === t.id) return;
          navigate({ path: t.path, page: 1, scope: "", query: "", genre: "All" });
        },
      });
    });

    left.appendChild(navPills);

    var actions = el("div", "tv-header-actions");
    var btnSearch = makePillButton("dark", ICONS.search, "Search");
    var btnFull = makePillButton("muted", ICONS.monitor, "Full Design");
    actions.appendChild(btnSearch);
    actions.appendChild(btnFull);

    topRow.push({
      el: btnSearch,
      title: searchScope ? "Search " + searchScope : "Search",
      subtitle: searchScope ? "Search within " + searchScope : "Search Movies, Series, Anime, and Sports",
      onActivate: function () {
        navigate({ path: "/tv/search", page: 1, scope: searchScope || "", query: "" });
      },
    });
    topRow.push({
      el: btnFull,
      title: "Full Design",
      subtitle: "Return to the standard ArvlFlix website",
      onActivate: exitToFullDesign,
    });

    header.appendChild(left);
    header.appendChild(actions);
    return { header: header, topRow: topRow };
  }

  function normalizeItem(kind, raw) {
    if (kind === "movie") {
      var title = raw.title_english || raw.title || "Untitled";
      var poster = toSmallPoster(raw.medium_cover_image || raw.large_cover_image || "");
      var backdrop = toSmallBackdrop(raw.background_image || raw.background_image_original || "") || poster;
      var parts = ["Movie"];
      if (raw.year) parts.push(String(raw.year));
      if (raw.rating) parts.push(formatRating(raw.rating));
      if (raw.genres && raw.genres.length) parts.push(raw.genres.slice(0, 2).join(", "));
      return { kind: "movie", raw: raw, title: title, subtitle: parts.join(" · "), poster: poster, backdrop: backdrop };
    }
    if (kind === "series") {
      var sTitle = raw.name || "Untitled Series";
      var sPoster = toSmallPoster(raw.poster || "");
      var sBackdrop = toSmallBackdrop(raw.backdrop || "") || sPoster;
      var sParts = ["Series"];
      if (raw.year) sParts.push(String(raw.year));
      if (raw.rating) sParts.push(formatRating(raw.rating));
      if (raw.genres && raw.genres.length) sParts.push(raw.genres.slice(0, 2).join(", "));
      return { kind: "series", raw: raw, title: sTitle, subtitle: sParts.join(" · "), poster: sPoster, backdrop: sBackdrop };
    }
    if (kind === "anime") {
      var aTitle = raw.title_english || raw.title || "Untitled Anime";
      var aPoster = toSmallPoster(raw.poster || "");
      var aBackdrop = toSmallBackdrop(raw.backdrop || "") || aPoster;
      var aParts = ["Anime"];
      if (raw.year) aParts.push(String(raw.year));
      if (raw.rating) aParts.push(formatRating(raw.rating));
      if (raw.episodes_count) aParts.push(raw.episodes_count + " eps");
      return { kind: "anime", raw: raw, title: aTitle, subtitle: aParts.join(" · "), poster: aPoster, backdrop: aBackdrop };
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
      grid.appendChild(el("div", "tv-skel-box tv-skel-grid-card"));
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
    btn.appendChild(wrap);
    tile.appendChild(btn);
    tile.appendChild(el("div", "tv-poster-caption", norm.title));
    return {
      tileEl: tile,
      el: btn,
      title: norm.title,
      subtitle: norm.subtitle,
      onActivate: function () {
        openDetail(norm.kind, norm.raw);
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
    var footer = el("div", "tv-card-footer");
    footer.appendChild(el("div", "tv-card-title", norm.title));
    btn.appendChild(wrap);
    btn.appendChild(footer);
    return {
      el: btn,
      title: norm.title,
      subtitle: norm.subtitle,
      onActivate: function () {
        openDetail(norm.kind, norm.raw);
      },
    };
  }

  function makeSportsCard(norm) {
    var btn = el("button", "tv-sports-card");
    btn.type = "button";
    var meta = el("div", "tv-sports-meta");
    meta.appendChild(el("span", "tv-sports-league", norm.league));
    meta.appendChild(
      el(
        "span",
        "tv-sports-time" + (norm.isLive ? " tv-sports-time-live" : ""),
        norm.timeLabel
      )
    );
    btn.appendChild(meta);
    btn.appendChild(el("div", "tv-sports-teams", norm.title));
    btn.appendChild(el("div", "tv-sports-sub", norm.raw.status_detail || norm.raw.venue || "Live & Replay Streams"));
    return {
      el: btn,
      title: norm.title,
      subtitle: norm.subtitle,
      onActivate: function () {
        openDetail("sports", norm.raw);
      },
    };
  }

  function makeFixturesCard() {
    var btn = el("button", "tv-fixtures-card");
    btn.type = "button";
    btn.innerHTML = ICONS.externalLarge + '<span class="tv-fixtures-label">Global Fixtures &amp; Odds</span>';
    return {
      el: btn,
      title: "Global Fixtures & Odds",
      subtitle: "Open global live scores, fixtures, odds, and international streams",
      onActivate: openExternalFixtures,
    };
  }

  function makeSeeMoreCard(label, categoryPath, isWide) {
    var btn = el("button", "tv-seemore-card" + (isWide ? " tv-seemore-card-wide" : ""), "See more >");
    btn.type = "button";
    return {
      el: btn,
      title: "See more " + label,
      subtitle: "Browse all " + label.toLowerCase(),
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

    var sections = [
      { key: "movies", label: "Movies", path: "/tv/movies", wide: false },
      { key: "series", label: "Series", path: "/tv/series", wide: false },
      { key: "anime", label: "Anime", path: "/tv/anime", wide: false },
      { key: "sports", label: "Sports", path: "/tv/sports", wide: true },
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
      fetchAllSports().catch(function () { return []; }),
    ]).then(function (results) {
      if (token !== renderToken) return;

      var allRows = [topRow];
      var moviesList = results[0].items || [];

      // Featured Hero Banner (#1 featured movie with full-bleed landscape backdrop)
      heroHost.innerHTML = "";
      if (moviesList.length > 0) {
        var featuredRaw = moviesList[0];
        var featured = normalizeItem("movie", featuredRaw);
        var hero = el("section", "tv-hero");

        var heroBgUrl = toHeroBackdrop(
          featuredRaw.background_image_original ||
            featuredRaw.background_image ||
            featuredRaw.large_cover_image ||
            featured.poster
        );
        if (heroBgUrl) {
          var bgImg = document.createElement("img");
          bgImg.className = "tv-hero-bg";
          bgImg.src = heroBgUrl;
          bgImg.alt = "";
          hero.appendChild(bgImg);
        }
        hero.appendChild(el("div", "tv-hero-scrim"));

        var content = el("div", "tv-hero-content");

        var genreLine =
          Array.isArray(featuredRaw.genres) && featuredRaw.genres.length > 0
            ? "Featured · " + featuredRaw.genres.slice(0, 2).join(", ")
            : "Featured";
        content.appendChild(el("div", "tv-hero-eyebrow", genreLine));
        content.appendChild(el("h1", "tv-hero-title", featured.title));

        var metaParts = [];
        if (featuredRaw.year) metaParts.push(String(featuredRaw.year));
        if (featuredRaw.rating > 0) metaParts.push(formatRating(featuredRaw.rating));
        metaParts.push("Movie");
        content.appendChild(el("div", "tv-hero-meta", metaParts.join(" · ")));

        var actions = el("div", "tv-hero-actions");
        var btnPlay = makePillButton("primary", ICONS.play, "Play");
        var isSaved = isInSavedList(featuredRaw.id);
        var btnSave = makePillButton("dark", isSaved ? ICONS.savedFilled : ICONS.saved, isSaved ? "Saved" : "Save");
        actions.appendChild(btnPlay);
        actions.appendChild(btnSave);
        content.appendChild(actions);
        hero.appendChild(content);

        heroHost.appendChild(hero);
        allRows.push([
          {
            el: btnPlay,
            title: featured.title,
            subtitle: featured.subtitle,
            onActivate: function () {
              cache.itemPreview["movie:" + featuredRaw.id] = featuredRaw;
              openPlayer("movie", String(featuredRaw.id), 0, 0);
            },
          },
          {
            el: btnSave,
            title: "Save " + featured.title,
            subtitle: "Add or remove from Saved list",
            onActivate: function () {
              var nowSaved = toggleSavedItem(Object.assign({}, featuredRaw, { _tvKind: "movie" }));
              btnSave.innerHTML =
                (nowSaved ? ICONS.savedFilled : ICONS.saved) +
                "<span>" + (nowSaved ? "Saved" : "Save") + "</span>";
            },
          },
        ]);
      }

      // Movies row (vertical poster tiles + caption below + See more > at the end)
      var movieTrack = sectionTracks.movies;
      movieTrack.innerHTML = "";
      var movieRow = [];
      moviesList.slice(0, HOME_ROW_LIMIT).forEach(function (m) {
        var card = makeHomePosterTile(normalizeItem("movie", m));
        movieTrack.appendChild(card.tileEl);
        movieRow.push(card);
      });
      var moreMovies = makeSeeMoreCard("Movies", "/tv/movies", false);
      movieTrack.appendChild(moreMovies.el);
      movieRow.push(moreMovies);
      allRows.push(movieRow);

      // Series row (vertical poster tiles + caption below + See more > at the end)
      var seriesTrack = sectionTracks.series;
      seriesTrack.innerHTML = "";
      var seriesRow = [];
      results[1].items.slice(0, HOME_ROW_LIMIT).forEach(function (s) {
        var card = makeHomePosterTile(normalizeItem("series", s));
        seriesTrack.appendChild(card.tileEl);
        seriesRow.push(card);
      });
      var moreSeries = makeSeeMoreCard("Series", "/tv/series", false);
      seriesTrack.appendChild(moreSeries.el);
      seriesRow.push(moreSeries);
      allRows.push(seriesRow);

      // Anime row (vertical poster tiles + caption below + See more > at the end)
      var animeTrack = sectionTracks.anime;
      animeTrack.innerHTML = "";
      var animeRow = [];
      results[2].items.slice(0, HOME_ROW_LIMIT).forEach(function (a) {
        var card = makeHomePosterTile(normalizeItem("anime", a));
        animeTrack.appendChild(card.tileEl);
        animeRow.push(card);
      });
      var moreAnime = makeSeeMoreCard("Anime", "/tv/anime", false);
      animeTrack.appendChild(moreAnime.el);
      animeRow.push(moreAnime);
      allRows.push(animeRow);

      // Sports row (Global Fixtures & Odds first, 8 events, See more > at the end)
      var sportsTrack = sectionTracks.sports;
      sportsTrack.innerHTML = "";
      var sportsRow = [];
      var fixturesCard = makeFixturesCard();
      sportsTrack.appendChild(fixturesCard.el);
      sportsRow.push(fixturesCard);

      results[3].slice(0, HOME_ROW_LIMIT).forEach(function (ev) {
        var card = makeSportsCard(normalizeItem("sports", ev));
        sportsTrack.appendChild(card.el);
        sportsRow.push(card);
      });
      var moreSports = makeSeeMoreCard("Sports", "/tv/sports", true);
      sportsTrack.appendChild(moreSports.el);
      sportsRow.push(moreSports);
      allRows.push(sportsRow);

      // Default focus on first Movies card (row 2 if hero exists) when opening fresh
      var defaultRow = moviesList.length > 0 ? 2 : 1;
      registerRows(
        allRows,
        typeof restoreRow === "number" ? restoreRow : defaultRow,
        typeof restoreCol === "number" ? restoreCol : 0
      );
    });
  }

  // ---------- Category Pages (/tv/movies, /tv/series, /tv/anime, /tv/sports) ----------

  function renderCategory(kind, page, genre, token, restoreRow, restoreCol, keepPagerId) {
    appEl.innerHTML = "";

    var titles = { movies: "Movies", series: "Series", anime: "Anime", sports: "Sports" };
    var label = titles[kind] || "Browse";
    var isSports = kind === "sports";
    var cols = isSports ? 3 : 6;
    var pageSize = isSports ? SPORTS_PAGE_SIZE : POSTER_PAGE_SIZE;
    var activeGenre = genre || "All";

    var nav = buildTopNav(kind, kind);
    appEl.appendChild(nav.header);
    var topRow = nav.topRow;

    var heading = el("div", "tv-cat-heading");
    var titleEl = el("h1", "tv-page-title", label);
    var countEl = el("span", "tv-page-count", "");
    titleEl.appendChild(countEl);
    heading.appendChild(titleEl);
    heading.appendChild(
      el("span", "tv-page-subtitle", isSports ? "Live & upcoming matches" : "Browse by genre")
    );
    appEl.appendChild(heading);

    var filterBar = el("div", "tv-filter-row");
    appEl.appendChild(filterBar);

    var gridHost = el("div", "");
    gridHost.appendChild(makeGridSkeleton(isSports, pageSize));
    appEl.appendChild(gridHost);

    function buildFilterRow(filterLabels) {
      filterBar.innerHTML = "";
      var row = [];

      if (isSports) {
        var btnFixtures = makePillButton("green", ICONS.external, "Global Fixtures & Odds");
        filterBar.appendChild(btnFixtures);
        row.push({
          el: btnFixtures,
          title: "Global Fixtures & Odds",
          subtitle: "Open global live scores, fixtures, and odds",
          onActivate: openExternalFixtures,
        });
      }

      filterLabels.forEach(function (fLabel, idx) {
        var pill = el(
          "button",
          "tv-filter-pill" + (activeGenre === fLabel ? " tv-filter-pill-active" : ""),
          fLabel
        );
        pill.type = "button";
        filterBar.appendChild(pill);
        row.push({
          el: pill,
          title: label + " — " + fLabel,
          subtitle: isSports ? "Filter by " + fLabel : "Browse " + fLabel.toLowerCase() + " " + label.toLowerCase(),
          onActivate: function () {
            if (activeGenre === fLabel) return;
            navigate(
              { path: currentRoute.path, page: 1, genre: fLabel, scope: "", query: "" },
              { replace: true, focusRow: 1, focusCol: isSports ? idx + 1 : idx }
            );
          },
        });
      });
      return row;
    }

    var baseFilters =
      kind === "movies" ? MOVIE_GENRES : kind === "series" ? SERIES_GENRES : kind === "anime" ? ANIME_GENRES : ["All"];
    var initialFilterRow = buildFilterRow(baseFilters);
    registerRows([topRow, initialFilterRow], 0, 0);

    var loader;
    if (kind === "movies") {
      loader = fetchMoviesPage(page, pageSize, activeGenre);
    } else if (kind === "series") {
      loader = fetchSeriesPage(page, pageSize, activeGenre);
    } else if (kind === "anime") {
      loader = fetchAnimePage(page, pageSize, activeGenre);
    } else {
      loader = fetchAllSports().then(function (all) {
        var leagues = ["All"];
        var seenL = { All: true };
        all.forEach(function (ev) {
          var l = (ev.league || "").toUpperCase();
          if (l && !seenL[l] && leagues.length < 7) {
            seenL[l] = true;
            leagues.push(l);
          }
        });
        var filtered =
          activeGenre === "All"
            ? all
            : all.filter(function (ev) {
                return (ev.league || "").toUpperCase() === activeGenre.toUpperCase();
              });
        var totalPages = computeTotalPages(filtered.length, pageSize);
        var safePage = clamp(page, 1, totalPages);
        var start = (safePage - 1) * pageSize;
        return {
          items: filtered.slice(start, start + pageSize),
          totalPages: totalPages,
          totalCount: filtered.length,
          leagues: leagues,
        };
      });
    }

    loader
      .then(function (result) {
        if (token !== renderToken) return;
        gridHost.innerHTML = "";
        var items = result.items || [];
        var totalPages = Math.max(1, result.totalPages || 1);
        countEl.textContent = result.totalCount ? "(" + result.totalCount + ")" : "";

        var filterRow = isSports && result.leagues ? buildFilterRow(result.leagues) : initialFilterRow;
        var allRows = [topRow, filterRow];

        if (items.length === 0) {
          gridHost.appendChild(el("div", "tv-status", "No " + label.toLowerCase() + " found for " + activeGenre + "."));
        } else {
          var grid = el("div", "tv-grid " + (isSports ? "tv-grid-sports" : "tv-grid-posters"));
          var itemKind = kind === "movies" ? "movie" : kind;
          for (var i = 0; i < items.length; i += cols) {
            var line = [];
            for (var j = i; j < Math.min(i + cols, items.length); j++) {
              var norm = normalizeItem(itemKind, items[j]);
              var card = isSports ? makeSportsCard(norm) : makeMediaCard(norm, "tv-card", false);
              grid.appendChild(card.el);
              line.push(card);
            }
            allRows.push(line);
          }
          gridHost.appendChild(grid);
        }

        var pager = el("div", "tv-pager");
        var pagerRow = [];
        var prevIndex = -1;
        var nextIndex = -1;

        if (page > 1) {
          var btnPrev = makePillButton("dark", ICONS.back, "Previous");
          pager.appendChild(btnPrev);
          prevIndex = pagerRow.length;
          pagerRow.push({
            el: btnPrev,
            title: "Previous Page",
            subtitle: "Go to page " + (page - 1) + " of " + totalPages,
            onActivate: function () {
              navigate(
                { path: currentRoute.path, page: page - 1, genre: activeGenre, scope: "", query: "" },
                { replace: true, keepPagerId: "prev" }
              );
            },
          });
        }

        pager.appendChild(el("span", "tv-pager-label", "Page " + page + " of " + totalPages));

        if (page < totalPages) {
          var btnNext = makePillButton("primary", "", "Next >");
          pager.appendChild(btnNext);
          nextIndex = pagerRow.length;
          pagerRow.push({
            el: btnNext,
            title: "Next Page",
            subtitle: "Go to page " + (page + 1) + " of " + totalPages,
            onActivate: function () {
              navigate(
                { path: currentRoute.path, page: page + 1, genre: activeGenre, scope: "", query: "" },
                { replace: true, keepPagerId: "next" }
              );
            },
          });
        }

        if (pagerRow.length > 0) {
          gridHost.appendChild(pager);
          allRows.push(pagerRow);
        }

        var defaultGridRow = allRows.length > 2 ? 2 : 1;
        var targetRow = typeof restoreRow === "number" ? restoreRow : defaultGridRow;
        var targetCol = typeof restoreCol === "number" ? restoreCol : 0;
        if (keepPagerId && pagerRow.length > 0) {
          targetRow = allRows.length - 1;
          targetCol = keepPagerId === "next" ? (nextIndex >= 0 ? nextIndex : 0) : (prevIndex >= 0 ? prevIndex : 0);
        }

        registerRows(allRows, targetRow, targetCol);
      })
      .catch(function () {
        if (token !== renderToken) return;
        gridHost.innerHTML = "";
        gridHost.appendChild(el("div", "tv-status", "Failed to load " + label.toLowerCase() + "."));
        registerRows([topRow, initialFilterRow], 0, 0);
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
    var titleEl = el("h1", "tv-page-title", "Saved");
    titleEl.appendChild(el("span", "tv-page-count", "(" + saved.length + ")"));
    heading.appendChild(titleEl);
    heading.appendChild(el("span", "tv-page-subtitle", "Your saved titles"));
    appEl.appendChild(heading);

    var allRows = [topRow];

    if (saved.length === 0) {
      appEl.appendChild(el("div", "tv-status", "No saved titles yet."));
    } else {
      var grid = el("div", "tv-grid tv-grid-posters");
      for (var i = 0; i < saved.length; i += 6) {
        var line = [];
        for (var j = i; j < Math.min(i + 6, saved.length); j++) {
          var kind = saved[j]._tvKind || "movie";
          var card = makeMediaCard(normalizeItem(kind, saved[j]), "tv-card", false);
          grid.appendChild(card.el);
          line.push(card);
        }
        allRows.push(line);
      }
      appEl.appendChild(grid);
    }

    if (token === renderToken) {
      registerRows(
        allRows,
        typeof restoreRow === "number" ? restoreRow : allRows.length > 1 ? 1 : 0,
        typeof restoreCol === "number" ? restoreCol : 0
      );
    }
  }

  // ---------- Search Page (/tv/search) ----------

  function fetchSearchResults(query, scope) {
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
      return Promise.all([
        fetchHomeMovies().then(function (list) { return { items: list }; }).catch(function () { return { items: [] }; }),
        fetchSeriesPage(1, 3).catch(function () { return { items: [] }; }),
        fetchAnimePage(1, 3).catch(function () { return { items: [] }; }),
      ]).then(function (res) {
        var out = [];
        res[0].items.slice(0, 4).forEach(function (m) { out.push(normalizeItem("movie", m)); });
        res[1].items.slice(0, 3).forEach(function (s) { out.push(normalizeItem("series", s)); });
        res[2].items.slice(0, 3).forEach(function (a) { out.push(normalizeItem("anime", a)); });
        return out.slice(0, 10);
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

    function searchMovies() {
      return fetchJsonWithMeta("/api/search?q=" + qEnc)
        .then(function (r) {
          var list = Array.isArray(r.data) ? r.data : [];
          return list.slice(0, SEARCH_MAX_RESULTS).map(function (m) { return normalizeItem("movie", m); });
        })
        .catch(function () { return []; });
    }

    function searchSeries() {
      return fetchJsonWithMeta("/api/series?q=" + qEnc + "&limit=" + SEARCH_MAX_RESULTS)
        .then(function (r) {
          var list = Array.isArray(r.data) ? r.data : [];
          return list.slice(0, SEARCH_MAX_RESULTS).map(function (s) { return normalizeItem("series", s); });
        })
        .catch(function () { return []; });
    }

    function searchAnime() {
      return fetchJsonWithMeta("/api/anime?q=" + qEnc + "&limit=" + SEARCH_MAX_RESULTS)
        .then(function (r) {
          var list = Array.isArray(r.data) ? r.data : [];
          return list.slice(0, SEARCH_MAX_RESULTS).map(function (a) { return normalizeItem("anime", a); });
        })
        .catch(function () { return []; });
    }

    if (scope === "movies") return searchMovies();
    if (scope === "series") return searchSeries();
    if (scope === "anime") return searchAnime();
    if (scope === "sports") return searchSports();

    return Promise.all([searchMovies(), searchSeries(), searchAnime(), searchSports()]).then(function (res) {
      var merged = [];
      var maxLen = Math.max(res[0].length, res[1].length, res[2].length, res[3].length);
      for (var i = 0; i < maxLen && merged.length < SEARCH_MAX_RESULTS; i++) {
        for (var g = 0; g < res.length && merged.length < SEARCH_MAX_RESULTS; g++) {
          if (res[g][i]) merged.push(res[g][i]);
        }
      }
      return merged;
    });
  }

  function renderSearch(scope, initialQuery, token, restoreRow, restoreCol) {
    appEl.innerHTML = "";
    var query = initialQuery || "";
    var scopeHint = scope ? "Type to search " + scope + "..." : "Type to search...";

    var bgHost = el("div", "");
    appEl.appendChild(bgHost);

    var header = el("header", "tv-header");
    var left = el("div", "tv-header-left");
    var btnBack = makePillButton("dark", ICONS.back, "Back");
    var display = el("div", "tv-search-display");
    left.appendChild(btnBack);
    left.appendChild(display);
    header.appendChild(left);
    appEl.appendChild(header);

    var topRow = [
      { el: btnBack, title: "Back", subtitle: "Return to previous page", onActivate: goBack },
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
    kb.setAttribute("aria-label", "On-screen keyboard");

    var kbRowsDef = [
      "ABCDEFGHIJKLM".split(""),
      "NOPQRSTUVWXYZ".split(""),
      "0123456789".split(""),
      ["Space", "Delete", "Clear"],
    ];

    var kbFocusRows = [];
    var resultsHeading = el("h2", "tv-row-title", "Popular");
    var resultsTrack = el("div", "tv-row-track");
    var resultsFocusRow = [];

    function rebuildSearchRows(keepRow, keepCol) {
      var rows = [topRow].concat(kbFocusRows);
      if (resultsFocusRow.length > 0) {
        rows.push(resultsFocusRow);
      }
      registerRows(rows, keepRow, keepCol);
    }

    function runSearch(immediate, targetRow, targetCol) {
      if (searchTimer) clearTimeout(searchTimer);
      var myQuery = query;
      var exec = function () {
        if (token !== renderToken) return;
        resultsHeading.textContent = myQuery.trim() ? "Searching..." : "Popular";
        fillRowSkeleton(resultsTrack, 5, "wide");
        fetchSearchResults(myQuery, scope).then(function (items) {
          if (token !== renderToken || query !== myQuery) return;
          resultsTrack.innerHTML = "";
          resultsFocusRow = [];

          if (!myQuery.trim()) {
            resultsHeading.textContent = "Popular";
          } else if (items.length === 0) {
            resultsHeading.textContent = 'No results for "' + myQuery.trim() + '"';
          } else {
            resultsHeading.textContent = "Results (" + items.length + ")";
          }

          items.forEach(function (norm) {
            var card =
              norm.kind === "sports"
                ? makeSportsCard(norm)
                : makeMediaCard(norm, "tv-card-wide", true);
            resultsTrack.appendChild(card.el);
            resultsFocusRow.push(card);
          });

          var nextRow = typeof targetRow === "number" ? targetRow : focusRow;
          var nextCol = typeof targetCol === "number" ? targetCol : focusCol;
          var maxRowIndex = 1 + kbFocusRows.length + (resultsFocusRow.length > 0 ? 0 : -1);
          if (nextRow > maxRowIndex) {
            nextRow = kbFocusRows.length;
            nextCol = 0;
          }
          rebuildSearchRows(nextRow, nextCol);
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
        var keyBtn = el("button", "tv-key" + (isWide ? " tv-key-wide" : ""), k);
        keyBtn.type = "button";
        rowEl.appendChild(keyBtn);
        fRow.push({
          el: keyBtn,
          title: isWide ? k : "Type " + k,
          subtitle: query ? 'Query: "' + query + '"' : scopeHint,
          onActivate: function () {
            onKeyPress(k);
          },
        });
      });
      kb.appendChild(rowEl);
      kbFocusRows.push(fRow);
    });

    appEl.appendChild(kb);

    var resultsSection = el("section", "tv-section");
    resultsSection.appendChild(resultsHeading);
    resultsSection.appendChild(resultsTrack);
    appEl.appendChild(resultsSection);

    currentRoute._handleChar = function (ch) {
      onKeyPress(ch);
    };
    currentRoute._hasQuery = function () {
      return query.length > 0;
    };

    updateDisplay();
    var initialRow = typeof restoreRow === "number" && restoreRow > 0 ? restoreRow : 1;
    var initialCol = typeof restoreCol === "number" ? restoreCol : 0;
    rebuildSearchRows(initialRow, initialCol);
    runSearch(true, initialRow, initialCol);
  }

  // ---------- TV Detail / Preview Page (/tv/watch/:type/:id) ----------

  function renderDetail(kind, id, token, restoreRow, restoreCol) {
    document.body.classList.add("tv-detail-mode");
    appEl.innerHTML = "";

    var preview = cache.itemPreview[kind + ":" + id] || null;
    var isSports = kind === "sports";

    var bgHost = el("div", "");
    appEl.appendChild(bgHost);

    var header = el("header", "tv-header");
    var left = el("div", "tv-header-left");
    var btnBack = makePillButton("dark", ICONS.back, "Back");
    left.appendChild(btnBack);
    header.appendChild(left);

    var topRow = [
      { el: btnBack, title: "Back", subtitle: "Return to previous page", onActivate: goBack },
    ];

    var btnSave = null;
    if (!isSports) {
      var savedNow = isInSavedList(id);
      btnSave = makePillButton(
        "dark",
        savedNow ? ICONS.savedFilled : ICONS.saved,
        savedNow ? "In My List" : "Add to My List"
      );
      var actions = el("div", "tv-header-actions");
      actions.appendChild(btnSave);
      header.appendChild(actions);
    }

    appEl.appendChild(header);

    var bodyHost = el("div", "tv-detail-body");
    appEl.appendChild(bodyHost);

    var currentSavePayload = preview;

    function syncSaveButton() {
      if (!btnSave) return;
      var inList = isInSavedList(id);
      btnSave.innerHTML =
        (inList ? ICONS.savedFilled : ICONS.saved) +
        "<span>" + (inList ? "In My List" : "Add to My List") + "</span>";
    }

    if (btnSave) {
      topRow.push({
        el: btnSave,
        title: "My List",
        subtitle: "Add or remove this title from your Saved list",
        onActivate: function () {
          if (!currentSavePayload) return;
          var copy = Object.assign({}, currentSavePayload, { _tvKind: kind });
          toggleSavedItem(copy);
          syncSaveButton();
        },
      });
    }

    function drawDetail(payload) {
      if (token !== renderToken) return;
      bodyHost.innerHTML = "";

      var item = null;
      var episodes = [];
      var seasons = [];
      var suggestions = [];

      if (kind === "movie") {
        item = (payload && payload.movie) || preview || { id: id, title_english: "Movie" };
        // Related & popularity-ranked suggestions from /api/movies/:id (TMDB recommendations + similar)
        suggestions =
          payload && Array.isArray(payload.suggestions)
            ? payload.suggestions
                .filter(function (s) { return s && String(s.id) !== String(id); })
                .slice(0, 5)
            : [];
        if (suggestions.length < 5 && Array.isArray(cache.homeMovies)) {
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
        item = (payload && payload.show) || preview || { id: id, name: "Series" };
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
        item = (payload && payload.anime) || preview || { id: id, title: "Anime" };
        episodes = payload && Array.isArray(payload.episodes) ? payload.episodes : [];
        if (episodes.length === 0 && item.episodes_count > 0) {
          var cap = Math.min(item.episodes_count, 100);
          for (var eIdx = 1; eIdx <= cap; eIdx++) {
            episodes.push({ number: eIdx, title: "Episode " + eIdx });
          }
        }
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
          ? item.title_english || item.title || "Untitled"
          : kind === "series"
            ? item.name || "Untitled Series"
            : kind === "anime"
              ? item.title_english || item.title || "Untitled Anime"
              : item.title || (item.home + " vs " + item.away);

      var posterUrl =
        kind === "movie"
          ? toSmallPoster(item.medium_cover_image || item.large_cover_image || "")
          : kind === "series" || kind === "anime"
            ? toSmallPoster(item.poster || "")
            : "";

      // Pick a distinct landscape backdrop/screenshot so it never duplicates the poster
      var rawPosterSet = {};
      if (item.medium_cover_image) rawPosterSet[item.medium_cover_image] = true;
      if (item.large_cover_image) rawPosterSet[item.large_cover_image] = true;
      if (item.poster) rawPosterSet[item.poster] = true;
      if (posterUrl) rawPosterSet[posterUrl] = true;

      var backdropCandidates =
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

      var backdropUrl = "";
      for (var bi = 0; bi < backdropCandidates.length; bi++) {
        var candBg = backdropCandidates[bi];
        if (!candBg || rawPosterSet[candBg]) continue;
        var sizedBg = toHeroBackdrop(candBg);
        if (sizedBg && !rawPosterSet[sizedBg]) {
          backdropUrl = sizedBg;
          break;
        }
      }

      bgHost.innerHTML = "";
      if (backdropUrl) {
        var bgImg = document.createElement("img");
        bgImg.className = "tv-detail-bg";
        bgImg.src = backdropUrl;
        bgImg.alt = "";
        bgImg.onerror = function () {
          bgImg.style.display = "none";
        };
        bgHost.appendChild(bgImg);
      }
      bgHost.appendChild(el("div", "tv-detail-scrim"));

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
        if (item.rating > 0) badges.push({ text: Number(item.rating).toFixed(1), cls: "tv-badge-accent" });
        var quality =
          kind === "movie" && Array.isArray(item.torrents) && item.torrents[0] && item.torrents[0].quality
            ? item.torrents[0].quality
            : "HD";
        badges.push({ text: quality, cls: "" });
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
        badgeRow.appendChild(el("span", "tv-badge" + (b.cls ? " " + b.cls : ""), b.text));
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

      var playRowEl = el("div", "tv-detail-play-row");
      var playLabel = isSports
        ? "Watch live"
        : kind === "series" && lastWatched
          ? "Play S" + activeSeason + " E" + targetEpNum
          : kind === "anime" && lastWatched
            ? "Play Ep " + targetEpNum
            : "Play";

      var btnPlay = makePillButton("primary", ICONS.play, playLabel);
      btnPlay.classList.add("tv-btn-play-big");
      playRowEl.appendChild(btnPlay);
      infoCol.appendChild(playRowEl);

      main.appendChild(infoCol);
      bodyHost.appendChild(main);

      var playFocusRow = [
        {
          el: btnPlay,
          title: title,
          subtitle: isSports ? "Start live stream" : "Start playback",
          onActivate: function () {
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

      var stripsHost = el("div", "tv-detail-strips");
      bodyHost.appendChild(stripsHost);

      function renderStrips(selectedSeason, focusTarget) {
        stripsHost.innerHTML = "";
        var rows = [topRow, playFocusRow];

        if (kind === "series" || kind === "anime") {
          var seasonFocusRow = [];
          var epFocusRow = [];
          var epDefaultCol = 0;

          if (seasons.length > 0) {
            stripsHost.appendChild(el("div", "tv-strip-label", "Seasons"));
            var sTrack = el("div", "tv-strip-track");
            seasons.forEach(function (sNum) {
              var sBtn = el(
                "button",
                "tv-chip-btn" + (sNum === selectedSeason ? " tv-chip-btn-active" : ""),
                "Season " + sNum
              );
              sBtn.type = "button";
              sTrack.appendChild(sBtn);
              seasonFocusRow.push({
                el: sBtn,
                title: title + " — Season " + sNum,
                subtitle: "Select Season " + sNum,
                onActivate: function () {
                  activeSeason = sNum;
                  renderStrips(sNum, { row: 2, col: seasons.indexOf(sNum) });
                },
              });
            });
            stripsHost.appendChild(sTrack);
            rows.push(seasonFocusRow);
          }

          var seasonEps =
            kind === "series"
              ? episodes.filter(function (ep) { return ep.season === selectedSeason; })
              : episodes;

          if (seasonEps.length > 0) {
            stripsHost.appendChild(el("div", "tv-strip-label", "Episodes"));
            var eTrack = el("div", "tv-strip-track");
            seasonEps.forEach(function (ep, idx) {
              var epNum = ep.number || idx + 1;
              var isWatched =
                lastWatched &&
                lastWatched.episode === epNum &&
                (kind === "anime" || lastWatched.season === selectedSeason);
              if (isWatched) epDefaultCol = idx;

              var eBtn = el(
                "button",
                "tv-chip-btn" + (isWatched ? " tv-chip-btn-active" : ""),
                "Ep " + epNum
              );
              eBtn.type = "button";
              eTrack.appendChild(eBtn);
              epFocusRow.push({
                el: eBtn,
                title: title + " — " + (kind === "series" ? "S" + selectedSeason + " E" + epNum : "Ep " + epNum),
                subtitle: ep.name || ep.title || "Play episode " + epNum,
                onActivate: function () {
                  openPlayer(kind, id, selectedSeason, epNum);
                },
              });
            });
            stripsHost.appendChild(eTrack);
            rows.push(epFocusRow);
          }

          if (focusTarget) {
            registerRows(rows, focusTarget.row, focusTarget.col);
          } else if (typeof restoreRow === "number") {
            registerRows(rows, restoreRow, typeof restoreCol === "number" ? restoreCol : 0);
          } else if (lastWatched && epFocusRow.length > 0) {
            registerRows(rows, rows.length - 1, epDefaultCol);
          } else {
            registerRows(rows, 1, 0);
          }
          return;
        }

        // Movies & Sports: related & popular "More like this" cards + "See more >" button for movies
        if (suggestions.length > 0 || kind === "movie") {
          stripsHost.appendChild(el("div", "tv-strip-label", isSports ? "More matches" : "More like this"));
          var mTrack = el("div", isSports ? "tv-strip-track" : "tv-more-grid");
          var moreRow = [];
          var limitCount = kind === "movie" ? 5 : 6;
          suggestions.slice(0, limitCount).forEach(function (sug) {
            var card = isSports
              ? makeSportsCard(normalizeItem("sports", sug))
              : makeMediaCard(normalizeItem("movie", sug), "tv-more-card", false);
            mTrack.appendChild(card.el);
            moreRow.push(card);
          });
          if (kind === "movie") {
            var moreBtn = el("button", "tv-more-seemore", "See more >");
            moreBtn.type = "button";
            mTrack.appendChild(moreBtn);
            moreRow.push({
              el: moreBtn,
              title: "See more Movies",
              subtitle: "Browse all movies",
              onActivate: function () {
                navigate({ path: "/tv/movies", page: 1, scope: "", query: "", genre: "All" });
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
            bodyHost.appendChild(el("div", "tv-status", "Unable to load details right now."));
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
            bodyHost.appendChild(el("div", "tv-status", "Unable to load details right now."));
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

    var stage = el("div", "tv-player-stage");
    var mediaSlot = el("div", "");
    var statusBox = el("div", "tv-player-status", "Finding fastest working server...");
    stage.appendChild(mediaSlot);
    stage.appendChild(statusBox);

    var topbar = el("div", "tv-player-topbar");
    var btnBack = makePillButton("dark", ICONS.back, "Back");
    var btnServers = makePillButton("dark", ICONS.servers, "Servers");
    topbar.appendChild(btnBack);
    topbar.appendChild(btnServers);
    stage.appendChild(topbar);

    var serverMenu = el("div", "tv-server-menu");
    serverMenu.style.display = "none";
    stage.appendChild(serverMenu);

    appEl.appendChild(stage);

    var hudTimer = null;
    var hudVisible = true;
    var menuOpen = false;
    var activePlayerEl = null;
    var serversList = [];
    var currentServerIdx = 0;
    var universalId = "";

    function scheduleHudHide() {
      if (hudTimer) clearTimeout(hudTimer);
      if (menuOpen) return;
      hudTimer = setTimeout(function () {
        if (menuOpen || token !== renderToken) return;
        hudVisible = false;
        topbar.classList.add("tv-player-topbar-hidden");
        if (activePlayerEl && typeof activePlayerEl.focus === "function") {
          try {
            activePlayerEl.focus();
          } catch (e) {
            // Ignore
          }
        }
      }, PLAYER_HUD_HIDE_MS);
    }

    function showHud(focusTopbar) {
      hudVisible = true;
      topbar.classList.remove("tv-player-topbar-hidden");
      if (focusTopbar && !menuOpen) {
        applyFocus(false);
      }
      scheduleHudHide();
    }

    function closeServerMenu() {
      if (!menuOpen) return false;
      menuOpen = false;
      serverMenu.style.display = "none";
      registerRows([topbarFocusRow], 0, 1);
      scheduleHudHide();
      return true;
    }

    function openServerMenu() {
      if (serversList.length === 0) return;
      menuOpen = true;
      if (hudTimer) clearTimeout(hudTimer);
      topbar.classList.remove("tv-player-topbar-hidden");
      serverMenu.innerHTML = "";
      serverMenu.appendChild(el("div", "tv-server-menu-title", "Select Server"));

      var menuRows = [];
      serversList.forEach(function (srv, idx) {
        var btn = el(
          "button",
          "tv-server-item" + (idx === currentServerIdx ? " tv-server-item-active" : ""),
          (idx + 1) + ". " + srv.label
        );
        btn.type = "button";
        serverMenu.appendChild(btn);
        menuRows.push([
          {
            el: btn,
            title: srv.label,
            subtitle: "Switch server",
            onActivate: function () {
              closeServerMenu();
              loadServer(idx, true);
            },
          },
        ]);
      });

      serverMenu.style.display = "flex";
      registerRows(menuRows, clamp(currentServerIdx, 0, menuRows.length - 1), 0);
    }

    var topbarFocusRow = [
      { el: btnBack, title: "Back", subtitle: "Return to details", onActivate: goBack },
      { el: btnServers, title: "Servers", subtitle: "Switch playback server", onActivate: openServerMenu },
    ];

    registerRows([topbarFocusRow], 0, 0);

    currentRoute._onBack = function () {
      if (menuOpen) {
        return closeServerMenu();
      }
      return false;
    };

    currentRoute._onAnyKey = function () {
      if (!hudVisible) {
        showHud(false);
      } else if (!menuOpen) {
        scheduleHudHide();
      }
    };

    var onPointerMove = function () {
      showHud(false);
    };
    window.addEventListener("mousemove", onPointerMove);

    activeCleanup = function () {
      if (hudTimer) clearTimeout(hudTimer);
      window.removeEventListener("mousemove", onPointerMove);
    };

    function mountEmbed(url, onFail) {
      mediaSlot.innerHTML = "";
      statusBox.style.display = "none";

      var isDirectVideo = /\.(mp4|m3u8)(\?|$)/i.test(url);
      if (isDirectVideo) {
        var video = document.createElement("video");
        video.className = "tv-player-video";
        video.src = url;
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        video.setAttribute("tabindex", "0");
        video.onerror = function () {
          if (onFail) onFail();
        };
        mediaSlot.appendChild(video);
        activePlayerEl = video;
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
      iframe.setAttribute(
        "sandbox",
        "allow-scripts allow-same-origin allow-forms allow-presentation allow-fullscreen"
      );
      iframe.setAttribute("scrolling", "no");
      iframe.setAttribute("tabindex", "0");
      iframe.onerror = function () {
        if (onFail) onFail();
      };
      iframe.onload = function () {
        if (!menuOpen) {
          try {
            iframe.focus();
          } catch (e) {
            // Ignore
          }
        }
      };
      mediaSlot.appendChild(iframe);
      activePlayerEl = iframe;
      scheduleHudHide();
    }

    function loadServer(idx, manual) {
      if (token !== renderToken) return;
      if (idx < 0 || idx >= serversList.length) {
        statusBox.style.display = "block";
        statusBox.textContent = "No working server found. Press Back to return.";
        showHud(true);
        return;
      }

      currentServerIdx = idx;
      var srv = serversList[idx];
      statusBox.style.display = "block";
      statusBox.textContent = "Connecting to " + srv.label + "...";

      if (kind === "sports") {
        mountEmbed(srv.url, function () {
          if (!manual && idx + 1 < serversList.length) {
            loadServer(idx + 1, false);
          } else {
            statusBox.style.display = "block";
            statusBox.textContent = srv.label + " failed. Try another server.";
            showHud(true);
          }
        });
        return;
      }

      var params = new URLSearchParams({
        id: universalId,
        type: kind === "series" ? "tv" : kind,
      });
      if (kind === "series") {
        params.set("season", String(season || 1));
        params.set("episode", String(episode || 1));
      } else if (kind === "anime") {
        params.set("episode", String(episode || 1));
      }
      if (manual) {
        params.set("server", String(idx));
      }

      fetch("/api/universal?" + params.toString())
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (token !== renderToken) return;
          if (data && data.success && data.url) {
            if (typeof data.serverIndex === "number") {
              currentServerIdx = data.serverIndex;
            }
            mountEmbed(data.url, function () {
              if (currentServerIdx + 1 < serversList.length) {
                loadServer(currentServerIdx + 1, true);
              }
            });
            return;
          }
          var nextIdx = (typeof data.serverIndex === "number" ? data.serverIndex : idx) + 1;
          if (nextIdx < serversList.length) {
            loadServer(nextIdx, true);
          } else {
            statusBox.style.display = "block";
            statusBox.textContent = (data && data.error) || "All servers failed. Press Back to return.";
            showHud(true);
          }
        })
        .catch(function () {
          if (token !== renderToken) return;
          if (idx + 1 < serversList.length) {
            loadServer(idx + 1, true);
          } else {
            statusBox.style.display = "block";
            statusBox.textContent = "Network error loading stream. Press Back to return.";
            showHud(true);
          }
        });
    }

    fetchDetailPayload(kind, id)
      .then(function (payload) {
        if (token !== renderToken) return;

        if (kind === "sports") {
          var mirrors = [];
          if (payload && Array.isArray(payload.streams)) mirrors = mirrors.concat(payload.streams);
          if (payload && Array.isArray(payload.mirrors)) mirrors = mirrors.concat(payload.mirrors);
          var seenUrl = {};
          serversList = [];
          mirrors.forEach(function (m, i) {
            if (m && m.url && !seenUrl[m.url]) {
              seenUrl[m.url] = true;
              serversList.push({
                label: m.label || m.name || ("Stream " + (i + 1)),
                url: m.url,
              });
            }
          });
          if (serversList.length === 0) {
            statusBox.textContent = "No live stream available yet. Press Back to return.";
            showHud(true);
            return;
          }
          loadServer(0, false);
          return;
        }

        if (kind === "movie") {
          var mv = (payload && payload.movie) || cache.itemPreview[kind + ":" + id] || {};
          universalId = mv.imdb_code || String(mv.id || id);
          serversList = MOVIE_TV_SERVERS.map(function (name) { return { label: name }; });
        } else if (kind === "series") {
          var sh = (payload && payload.show) || cache.itemPreview[kind + ":" + id] || {};
          universalId = sh.imdb_id || String(sh.id || id);
          serversList = MOVIE_TV_SERVERS.map(function (name) { return { label: name }; });
        } else {
          universalId = String(id);
          serversList = ANIME_SERVERS.map(function (name) { return { label: name }; });
        }

        loadServer(0, false);
      })
      .catch(function () {
        if (token !== renderToken) return;
        statusBox.textContent = "Could not load stream details. Press Back to return.";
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
    document.body.classList.remove("tv-player-mode");

    var r = currentRoute;
    if (!r || r.path === "/tv") {
      renderHome(token, restoreRow, restoreCol);
    } else if (r.path === "/tv/movies") {
      renderCategory("movies", r.page, r.genre, token, restoreRow, restoreCol, keepPagerId);
    } else if (r.path === "/tv/series") {
      renderCategory("series", r.page, r.genre, token, restoreRow, restoreCol, keepPagerId);
    } else if (r.path === "/tv/anime") {
      renderCategory("anime", r.page, r.genre, token, restoreRow, restoreCol, keepPagerId);
    } else if (r.path === "/tv/sports") {
      renderCategory("sports", r.page, r.genre, token, restoreRow, restoreCol, keepPagerId);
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
    if (currentRoute && currentRoute._onAnyKey) {
      currentRoute._onAnyKey();
    }

    var action = classifyRemoteKey(event);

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

  window.addEventListener("popstate", function () {
    goBack();
  });

  // ---------- Boot ----------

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
})(typeof globalThis !== "undefined" ? globalThis : this);

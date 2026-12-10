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

test("toSmallPoster downscales TMDB URLs to w185 and leaves other URLs intact", () => {
  assert.equal(
    tv.toSmallPoster("https://image.tmdb.org/t/p/w500/abc.jpg"),
    "https://image.tmdb.org/t/p/w185/abc.jpg"
  );
  assert.equal(
    tv.toSmallPoster("https://image.tmdb.org/t/p/original/xyz.jpg"),
    "https://image.tmdb.org/t/p/w185/xyz.jpg"
  );
  assert.equal(
    tv.toSmallPoster("https://yts.mx/assets/images/medium-cover.jpg"),
    "https://yts.mx/assets/images/medium-cover.jpg"
  );
  assert.equal(tv.toSmallPoster(""), "");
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

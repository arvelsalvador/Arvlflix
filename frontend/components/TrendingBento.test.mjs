import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement, useRef } from "react";
import { JSDOM } from "jsdom";
import userEvent from "@testing-library/user-event";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost",
});

Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  MutationObserver: dom.window.MutationObserver,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
});

const rects = new WeakMap();
const defaultRect = createRect(1000);
Object.defineProperties(dom.window.HTMLElement.prototype, {
  getBoundingClientRect: {
    configurable: true,
    value() {
      return rects.get(this) ?? defaultRect;
    },
  },
  getClientRects: {
    configurable: true,
    value() {
      return [this.getBoundingClientRect()];
    },
  },
});

const { createRoot } = await import("react-dom/client");
const { default: TvRemoteNavigation } = await import(
  "./TvRemoteNavigation.tsx"
);
const { default: TrendingBento } = await import(
  process.env.TRENDING_BENTO_MODULE ?? "./TrendingBento.tsx"
);

function createRect(left, top = 40) {
  return {
    left,
    top,
    right: left + 40,
    bottom: top + 40,
    width: 40,
    height: 40,
    x: left,
    y: top,
    toJSON() {
      return this;
    },
  };
}

function createMovie(id) {
  return {
    id,
    title_english: `Movie ${id}`,
    year: 2020 + id,
    runtime: 100,
    genres: ["Drama"],
    rating: 0,
    imdb_code: `tt000000${id}`,
    torrents: [],
    background_image_original: "https://example.test/background.jpg",
    background_image: "https://example.test/background.jpg",
    large_cover_image: "https://example.test/poster.jpg",
    medium_cover_image: "https://example.test/poster.jpg",
    summary: "",
  };
}

async function renderTrending() {
  const movies = Array.from({ length: 6 }, (_, index) =>
    createMovie(index + 1),
  );
  const movie = movies[1];
  const playCalls = [];
  const myListCalls = [];
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);

  function Home() {
    const rootRef = useRef(null);
    return createElement(
      "div",
      { ref: rootRef },
      createElement(TvRemoteNavigation, { rootRef }),
      createElement(TrendingBento, {
        movies,
        loading: false,
        playingMovieId: null,
        streamLoading: false,
        isInMyList: () => false,
        onPlay: (selectedMovie) => playCalls.push(selectedMovie),
        onToggleMyList: (selectedMovie) => myListCalls.push(selectedMovie),
      }),
    );
  }

  await act(async () => {
    root.render(createElement(Home));
  });

  const card = Array.from(host.querySelectorAll("article")).find(
    (article) =>
      article.querySelector("h3")?.textContent.trim() === movie.title_english,
  );
  assert.ok(card, "expected the playable supporting movie card to render");

  const playButton = card.querySelector(
    `button[aria-label="Play ${movie.title_english}"]`,
  );
  const myListButton = card.querySelector(
    'button[aria-label="Add to My List"]',
  );
  assert.ok(myListButton, "expected the card's My List button to render");

  for (const [index, button] of Array.from(
    host.querySelectorAll("button"),
  ).entries()) {
    rects.set(button, createRect(1000 + index * 50));
  }
  rects.set(myListButton, createRect(300));
  if (playButton) rects.set(playButton, createRect(100));

  return {
    movie,
    playButton,
    myListButton,
    playCalls,
    myListCalls,
    user: userEvent.setup({ document }),
    async unmount() {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    },
  };
}

test("D-pad focus and Enter play only the selected trending card", async () => {
  const ui = await renderTrending();

  try {
    ui.myListButton.focus();
    await act(async () => {
      await ui.user.keyboard("{ArrowLeft}");
    });
    const focusedAfterDpad = document.activeElement;
    await act(async () => {
      await ui.user.keyboard("{Enter}");
    });

    assert.deepEqual(ui.playCalls, [ui.movie]);
    assert.deepEqual(ui.myListCalls, []);
    assert.equal(focusedAfterDpad, ui.playButton);
  } finally {
    await ui.unmount();
  }
});

test("Enter on My List toggles only the selected trending card", async () => {
  const ui = await renderTrending();

  try {
    ui.myListButton.focus();
    await act(async () => {
      await ui.user.keyboard("{Enter}");
    });

    assert.deepEqual(ui.playCalls, []);
    assert.deepEqual(ui.myListCalls, [ui.movie]);
  } finally {
    await ui.unmount();
  }
});

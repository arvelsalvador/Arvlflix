import test from "node:test";
import assert from "node:assert/strict";
import { pushUrlHistory, replaceUrlHistory } from "./historyNavigation.ts";

function installMockWindow(initialUrl, initialState = { __NA: true }) {
  const stack = [{ url: initialUrl, state: initialState }];
  let index = 0;

  const parseRelative = (url) => {
    const u = new URL(url, "https://arvlflix.test");
    return {
      pathname: u.pathname,
      search: u.search,
      href: u.href,
    };
  };

  const loc = parseRelative(initialUrl);

  const mockWindow = {
    location: loc,
    history: {
      get state() {
        return stack[index].state;
      },
      get length() {
        return stack.length;
      },
      pushState(state, _title, url) {
        const next = parseRelative(String(url));
        stack.splice(index + 1);
        stack.push({ url: `${next.pathname}${next.search}`, state });
        index = stack.length - 1;
        mockWindow.location = next;
      },
      replaceState(state, _title, url) {
        const next = parseRelative(String(url));
        stack[index] = { url: `${next.pathname}${next.search}`, state };
        mockWindow.location = next;
      },
    },
  };

  globalThis.window = mockWindow;
  return { stack, getIndex: () => index };
}

test("pushUrlHistory pushes new URL while preserving existing history state and skips duplicates", () => {
  const originalWindow = globalThis.window;
  try {
    const { stack } = installMockWindow("/mobile/movies", { __NA: true, tree: "movies" });

    assert.equal(pushUrlHistory("/mobile/movies"), false);
    assert.equal(stack.length, 1);

    assert.equal(pushUrlHistory("/mobile/movies?page=2"), true);
    assert.equal(stack.length, 2);
    assert.equal(stack[1].url, "/mobile/movies?page=2");
    assert.deepEqual(stack[1].state, { __NA: true, tree: "movies" });

    assert.equal(pushUrlHistory("/mobile/movies?page=2"), false);
    assert.equal(stack.length, 2);
  } finally {
    globalThis.window = originalWindow;
  }
});

test("replaceUrlHistory updates current URL in place while preserving state", () => {
  const originalWindow = globalThis.window;
  try {
    const { stack } = installMockWindow("/mobile/search", { __NA: true });

    assert.equal(replaceUrlHistory("/mobile/search?q=batman"), true);
    assert.equal(stack.length, 1);
    assert.equal(stack[0].url, "/mobile/search?q=batman");
    assert.deepEqual(stack[0].state, { __NA: true });

    assert.equal(replaceUrlHistory("/mobile/search?q=batman"), false);
  } finally {
    globalThis.window = originalWindow;
  }
});

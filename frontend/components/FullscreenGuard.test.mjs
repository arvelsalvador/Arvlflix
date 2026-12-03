import assert from "node:assert/strict";
import { test } from "node:test";
import { syncFullscreenState } from "./FullscreenGuard.ts";

test("syncFullscreenState sets data-fullscreen and locks landscape on touch devices", () => {
  const locked = [];
  let unlocked = 0;

  const doc = {
    fullscreenElement: {},
    documentElement: { dataset: {} },
  };
  const win = {
    matchMedia: () => ({ matches: true }),
    screen: {
      orientation: {
        lock: (mode) => {
          locked.push(mode);
          return Promise.resolve();
        },
        unlock: () => {
          unlocked += 1;
        },
      },
    },
  };

  assert.equal(syncFullscreenState(doc, win), true);
  assert.equal(doc.documentElement.dataset.fullscreen, "true");
  assert.deepEqual(locked, ["landscape"]);

  doc.fullscreenElement = null;
  assert.equal(syncFullscreenState(doc, win), false);
  assert.equal(doc.documentElement.dataset.fullscreen, undefined);
  assert.equal(unlocked, 1);
});

test("syncFullscreenState skips orientation lock on desktop pointers", () => {
  let lockCalled = false;
  const doc = {
    fullscreenElement: null,
    webkitFullscreenElement: {},
    documentElement: { dataset: {} },
  };
  const win = {
    matchMedia: () => ({ matches: false }),
    screen: {
      orientation: {
        lock: () => {
          lockCalled = true;
          return Promise.resolve();
        },
        unlock: () => {},
      },
    },
  };

  assert.equal(syncFullscreenState(doc, win), true);
  assert.equal(doc.documentElement.dataset.fullscreen, "true");
  assert.equal(lockCalled, false);
});

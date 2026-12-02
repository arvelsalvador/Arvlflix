import assert from "node:assert/strict";
import { test } from "node:test";

let navigation;
try {
  navigation = await import("./tvNavigation.ts");
} catch (error) {
  if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
  navigation = {};
}

const current = { left: 40, top: 40, right: 60, bottom: 60 };
const directionalCandidates = [
  { left: 40, top: 0, right: 60, bottom: 20 },
  { left: 80, top: 40, right: 100, bottom: 60 },
  { left: 40, top: 80, right: 60, bottom: 100 },
  { left: 0, top: 40, right: 20, bottom: 60 },
];

function findNext(currentRect, candidates, direction) {
  assert.equal(typeof navigation.findNextTvFocusTarget, "function");
  return navigation.findNextTvFocusTarget(currentRect, candidates, direction);
}

function shouldIgnoreKey(overrides = {}) {
  assert.equal(typeof navigation.shouldIgnoreTvArrowKey, "function");
  return navigation.shouldIgnoreTvArrowKey({
    key: "ArrowRight",
    defaultPrevented: false,
    isComposing: false,
    targetTagName: "BUTTON",
    targetIsContentEditable: false,
    targetDisabled: false,
    targetIsNativeMediaControl: false,
    ...overrides,
  });
}

function shouldActivateCard(key, enabled) {
  assert.equal(typeof navigation.shouldActivateTvCard, "function");
  return navigation.shouldActivateTvCard(key, enabled);
}

function shouldHandleKey(rootVisible, targetInRoot, modalVisible) {
  assert.equal(typeof navigation.shouldHandleTvRemoteKey, "function");
  return navigation.shouldHandleTvRemoteKey(
    rootVisible,
    targetInRoot,
    modalVisible,
  );
}

test("finds the next candidate in each cardinal direction", () => {
  assert.equal(findNext(current, directionalCandidates, "up"), 0);
  assert.equal(findNext(current, directionalCandidates, "right"), 1);
  assert.equal(findNext(current, directionalCandidates, "down"), 2);
  assert.equal(findNext(current, directionalCandidates, "left"), 3);
});

test("returns null when no candidate is in the requested direction", () => {
  assert.equal(
    findNext(current, [directionalCandidates[0]], "right"),
    null,
  );
});

test("returns null for an empty candidate list", () => {
  assert.equal(findNext(current, [], "down"), null);
});

test("chooses the nearest candidate in the requested direction", () => {
  const candidates = [
    { left: 70, top: 40, right: 90, bottom: 60 },
    { left: 140, top: 40, right: 160, bottom: 60 },
  ];

  assert.equal(findNext(current, candidates, "right"), 0);
});

test("does not capture text-entry, media, disabled, or composing arrow keys", () => {
  assert.equal(shouldIgnoreKey({ targetTagName: "INPUT" }), true);
  assert.equal(shouldIgnoreKey({ targetTagName: "TEXTAREA" }), true);
  assert.equal(shouldIgnoreKey({ targetTagName: "SELECT" }), true);
  assert.equal(shouldIgnoreKey({ targetIsContentEditable: true }), true);
  assert.equal(shouldIgnoreKey({ targetIsNativeMediaControl: true }), true);
  assert.equal(shouldIgnoreKey({ targetDisabled: true }), true);
  assert.equal(shouldIgnoreKey({ isComposing: true }), true);
  assert.equal(shouldIgnoreKey({ defaultPrevented: true }), true);
});

test("ignores non-arrow keys and permits ordinary enabled controls", () => {
  assert.equal(shouldIgnoreKey({ key: "Enter" }), true);
  assert.equal(shouldIgnoreKey(), false);
});

test("activates TV cards with Enter or Space only while enabled", () => {
  assert.equal(shouldActivateCard("Enter", true), true);
  assert.equal(shouldActivateCard(" ", true), true);
  assert.equal(shouldActivateCard("ArrowRight", true), false);
  assert.equal(shouldActivateCard("Enter", false), false);
});

test("ignores hidden navigation roots even while another dialog is open", () => {
  assert.equal(shouldHandleKey(false, false, true), false);
  assert.equal(shouldHandleKey(true, false, false), false);
  assert.equal(shouldHandleKey(true, true, false), true);
  assert.equal(shouldHandleKey(true, false, true), true);
});

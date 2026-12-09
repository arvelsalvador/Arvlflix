import test from "node:test";
import assert from "node:assert/strict";
import { detectEmbedEndedEvent } from "./useEmbedAutoNext.ts";

test("detects standard PLAYER_EVENT ended messages", () => {
  assert.equal(
    detectEmbedEndedEvent({
      type: "PLAYER_EVENT",
      data: { event: "ended", currentTime: 1420, duration: 1420 },
    }),
    true
  );
  assert.equal(
    detectEmbedEndedEvent(
      JSON.stringify({ type: "PLAYER_EVENT", data: { event: "ended" } })
    ),
    true
  );
});

test("detects near-completion timeupdate payloads", () => {
  assert.equal(
    detectEmbedEndedEvent({
      type: "PLAYER_EVENT",
      data: { event: "timeupdate", currentTime: 1439, duration: 1440 },
    }),
    true
  );
  assert.equal(
    detectEmbedEndedEvent({
      type: "PLAYER_EVENT",
      data: { event: "timeupdate", currentTime: 600, duration: 1440 },
    }),
    false
  );
});

test("ignores non-ended and unrelated messages", () => {
  assert.equal(detectEmbedEndedEvent({ type: "PLAYER_EVENT", data: { event: "play" } }), false);
  assert.equal(detectEmbedEndedEvent("hello"), false);
  assert.equal(detectEmbedEndedEvent(null), false);
});

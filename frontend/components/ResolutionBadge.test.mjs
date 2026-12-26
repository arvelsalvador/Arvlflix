import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement } from "react";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost",
});

Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
});

const { createRoot } = await import("react-dom/client");
const { default: ResolutionBadge } = await import("./ResolutionBadge.tsx");

async function renderBadge(props) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(createElement(ResolutionBadge, props));
  });
  const span = host.querySelector("span");
  const result = {
    text: span?.textContent ?? null,
    title: span?.getAttribute("title") ?? null,
    ariaLabel: span?.getAttribute("aria-label") ?? null,
  };
  await act(async () => {
    root.unmount();
  });
  host.remove();
  return result;
}

test("ResolutionBadge displays dual Torrent/Embedded resolutions when sources differ", async () => {
  const hd4k = await renderBadge({ torrentQuality: "1080p", embeddedQuality: "2160p" });
  assert.equal(hd4k.text, "HD/4K");
  assert.equal(hd4k.title, "Torrent: HD / Embedded: 4K");

  const camHd = await renderBadge({ torrentQuality: "HDCAM", embeddedQuality: "HD" });
  assert.equal(camHd.text, "CAM/HD");
  assert.equal(camHd.title, "Torrent: CAM / Embedded: HD");

  const fromLabel = await renderBadge({ quality: "HD/4K" });
  assert.equal(fromLabel.text, "HD/4K");
  assert.equal(fromLabel.title, "Torrent: HD / Embedded: 4K");
});

test("ResolutionBadge deduplicates matching Torrent/Embedded resolutions", async () => {
  const hd = await renderBadge({ torrentQuality: "1080p", embeddedQuality: "HD" });
  assert.equal(hd.text, "HD");
  assert.equal(hd.title, "HD quality (Torrent & Embedded)");

  const fourK = await renderBadge({ torrentQuality: "2160p", embeddedQuality: "4K" });
  assert.equal(fourK.text, "4K");
  assert.equal(fourK.title, "4K quality (Torrent & Embedded)");

  const dedupedLabel = await renderBadge({ quality: "HD/HD" });
  assert.equal(dedupedLabel.text, "HD");

  const deduped4kLabel = await renderBadge({ quality: "4K/4K" });
  assert.equal(deduped4kLabel.text, "4K");
});

test("ResolutionBadge falls back to single available source and omits unverified badges", async () => {
  const torrentOnly = await renderBadge({ torrentQuality: "1080p", embeddedQuality: null });
  assert.equal(torrentOnly.text, "HD");
  assert.equal(torrentOnly.title, "HD quality (Torrent)");

  const embedOnly = await renderBadge({ torrentQuality: null, embeddedQuality: "4K" });
  assert.equal(embedOnly.text, "4K");
  assert.equal(embedOnly.title, "4K quality (Embedded)");

  const neither = await renderBadge({ torrentQuality: null, embeddedQuality: null });
  assert.equal(neither.text, null);

  const empty = await renderBadge({ quality: null });
  assert.equal(empty.text, null);
});

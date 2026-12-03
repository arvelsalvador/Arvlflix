// Minimal ArvlFlix PWA service worker enabling native install prompts.
// Network-first passthrough so streaming, API responses, and updates stay fresh.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Let the browser handle all network requests normally.
});

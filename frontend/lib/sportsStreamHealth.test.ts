import assert from "node:assert/strict";
import test from "node:test";
import {
  clearProbeCache,
  isFramingBlocked,
  probeStreamUrl,
  rewriteM3u8Playlist,
  validatePublicStreamUrl,
} from "./sportsStreamHealth";

test("validatePublicStreamUrl allows public http/https and blocks local/private hosts", () => {
  assert.ok(validatePublicStreamUrl("https://cdn.example.com/live/index.m3u8"));
  assert.ok(validatePublicStreamUrl("http://stream.example.org/embed/123"));

  for (const blocked of [
    "",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "http://localhost:3000/test.m3u8",
    "http://127.0.0.1/test.m3u8",
    "http://10.0.0.1/test.m3u8",
    "http://172.16.0.5/test.m3u8",
    "http://192.168.1.10/test.m3u8",
    "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/test.m3u8",
    "http://service.internal/live.m3u8",
  ]) {
    assert.strictEqual(
      validatePublicStreamUrl(blocked),
      null,
      `Expected ${blocked} to be rejected`
    );
  }
});

test("rewriteM3u8Playlist rewrites relative, absolute, and tag URI links through proxy", () => {
  const input = [
    "#EXTM3U",
    '#EXT-X-KEY:METHOD=AES-128,URI="keys/enc.key"',
    '#EXT-X-MAP:URI="init.mp4"',
    "#EXTINF:4.0,",
    "seg001.ts",
    "#EXTINF:4.0,",
    "https://other.example.com/hls/seg002.ts?token=abc",
  ].join("\n");

  const out = rewriteM3u8Playlist(
    input,
    "https://cdn.example.com/live/channel1/index.m3u8"
  );

  assert.match(
    out,
    /URI="\/api\/sports\/hls\?url=https%3A%2F%2Fcdn\.example\.com%2Flive%2Fchannel1%2Fkeys%2Fenc\.key"/
  );
  assert.match(
    out,
    /URI="\/api\/sports\/hls\?url=https%3A%2F%2Fcdn\.example\.com%2Flive%2Fchannel1%2Finit\.mp4"/
  );
  assert.match(
    out,
    /\n\/api\/sports\/hls\?url=https%3A%2F%2Fcdn\.example\.com%2Flive%2Fchannel1%2Fseg001\.ts\n/
  );
  assert.match(
    out,
    /\n\/api\/sports\/hls\?url=https%3A%2F%2Fother\.example\.com%2Fhls%2Fseg002\.ts%3Ftoken%3Dabc$/
  );
});

test("isFramingBlocked detects X-Frame-Options and restrictive CSP frame-ancestors", () => {
  assert.ok(isFramingBlocked(new Headers({ "x-frame-options": "DENY" })));
  assert.ok(isFramingBlocked(new Headers({ "x-frame-options": "SAMEORIGIN" })));
  assert.ok(
    isFramingBlocked(
      new Headers({ "content-security-policy": "default-src 'self'; frame-ancestors 'none'" })
    )
  );
  assert.strictEqual(
    isFramingBlocked(
      new Headers({ "content-security-policy": "frame-ancestors *" })
    ),
    null
  );
  assert.strictEqual(isFramingBlocked(new Headers()), null);
});

test("probeStreamUrl validates HLS #EXTM3U playlists and rejects error pages or blocked embeds", async () => {
  clearProbeCache();

  const hlsOk = await probeStreamUrl(
    "https://cdn.example.com/live.m3u8",
    "hls",
    2000,
    async () => new Response("#EXTM3U\n#EXT-X-VERSION:3\n", { status: 200 })
  );
  assert.strictEqual(hlsOk.ok, true);

  const hlsHtml = await probeStreamUrl(
    "https://cdn.example.com/dead.m3u8",
    "hls",
    2000,
    async () => new Response("<html>403 Geo-blocked</html>", { status: 200 })
  );
  assert.strictEqual(hlsHtml.ok, false);
  assert.match(hlsHtml.reason ?? "", /not a valid HLS/i);

  const embedBlocked = await probeStreamUrl(
    "https://embed.example.com/player/1",
    "embed",
    2000,
    async () =>
      new Response("", {
        status: 200,
        headers: { "x-frame-options": "DENY" },
      })
  );
  assert.strictEqual(embedBlocked.ok, false);
  assert.match(embedBlocked.reason ?? "", /X-Frame-Options/i);

  const embedFallbackGet = await probeStreamUrl(
    "https://embed.example.com/player/2",
    "embed",
    2000,
    async (_input, init) => {
      if (init?.method === "HEAD") return new Response(null, { status: 405 });
      return new Response("<html>ok</html>", { status: 200 });
    }
  );
  assert.strictEqual(embedFallbackGet.ok, true);
});

# Web and streaming deployment

The Next.js web app and the Express/WebTorrent backend are separate services.
Cloudflare Workers hosts the web app; it does not host the long-running
streaming backend.

## Cloudflare adapter

The existing Next.js 16.4.6 app uses the OpenNext Cloudflare adapter
(`@opennextjs/cloudflare` 1.20.19), whose peer range includes Next 16.4.6.
The app uses the App Router, route handlers, dynamic routes, React Server
Components, and Turbopack. Cache Components and partial prefetching are
disabled in `frontend/next.config.ts` because Cache Components caused rendered
pages to hang in the local Workers preview. The app does not use `next/image`;
if that changes, configure and validate Cloudflare Images before relying on
Next image optimization.

Set the origins below in the build environment (or in an untracked
`frontend/.env.local`) before building. All three are required for production
builds and must use public HTTPS URLs:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public URL of this Cloudflare-hosted web app. |
| `BACKEND_URL` | Server-side Next.js rewrite destination for backend APIs. |
| `NEXT_PUBLIC_BACKEND_URL` | Browser-visible backend origin for stream, subtitle, and live playback requests. |

Set `BACKEND_URL` and `NEXT_PUBLIC_BACKEND_URL` to the same backend service.
The production Next.js config rejects missing, non-HTTPS, and localhost
origins. `NEXT_PUBLIC_*` values are embedded at build time; rebuild after
changing them. Do not commit `.env.local`.

The Worker config is `frontend/wrangler.jsonc`. From `frontend/`, run
`npm run cf:preview` to build and preview in the Workers runtime. This is a
local preview only; validate routes and backend connectivity before choosing
and configuring a production hostname. `npm run cf:deploy` builds and deploys
to Cloudflare and must not be run until the frontend and backend origins,
account, and deployment host are selected and validated.

### Cloudflare preview compatibility

A controlled local Workers preview reproduced 500 responses and canceled
requests for rendered pages with Cache Components enabled, including when
`partialPrefetching` was disabled. With both Cache Components and partial
prefetching disabled, `/` and `/movies` returned 200. Static assets also
returned 200 in the controlled run. Keep both options disabled unless a later
Next.js/OpenNext version is verified with the complete route checks. This is
local-preview evidence only: OpenNext warns that Windows support is not
guaranteed, and the placeholder backend origin did not resolve, so backend
connectivity and video byte ranges remain unverified. Do not deploy until the
complete route and backend range checks pass in a supported environment.

`NEXT_PUBLIC_BACKEND_URL` is used directly by browser playback, so the backend
must allow the deployed frontend origin with HTTPS CORS and support video byte
ranges (`206 Partial Content`, `Content-Range`, and stable ranged responses).
The local Cloudflare preview cannot validate a real backend byte-range request
without a selected backend host.

## Separate Node.js streaming backend

Run the existing Express/WebTorrent service on a Node.js host, not in the
Cloudflare Worker. Choose a host that supports the backend's required Node
runtime, outbound peer/tracker networking, any FFmpeg/media dependencies, and
long-lived HTTP responses for video playback. Confirm that the provider does
not buffer or time out sustained stream responses.

The backend must be publicly reachable over HTTPS from both the Worker and
users' browsers. Its video endpoint must honor `Range` requests and return
valid `206` responses; its CORS policy must allow the frontend origin and
playback requests. Verify this against the selected host, including an actual
byte-range request, before deployment.

WebTorrent temporary files need writable temporary storage with enough space
for the selected torrent workload. Check storage lifetime, capacity, and
cleanup behavior on the chosen host. Validate WebTorrent peer connectivity,
FFmpeg availability, and sustained playback on that host; none of these
provider-specific capabilities are assumed here.

No production Worker or streaming backend was deployed as part of this setup.

## TV browser validation

The local Next.js development preview was checked at 1920×1080. The TV
stylesheet increased the root font size and navigation-bar height; keyboard
testing confirmed directional focus movement, normal left-arrow editing in the
home search field, focus returning to the active quick-search dialog, Enter
navigation, Escape dismissal, and browser back navigation. The home, catalog,
watch, and sports routes returned HTTP 200 in the local preview.

This is not a deployed-preview or physical-TV certification. Video playback
and byte-range behavior still require a configured backend, and a representative
TV browser was not available. The `/sports` development route also showed a
pre-existing server/client locale-format mismatch for event times (`8:00` vs
`8:00 a.m.`); that unrelated issue remains unresolved. Complete the Cloudflare
preview checks above and repeat the keyboard checks on a representative TV
browser before claiming device compatibility.

# ArvlFlix

A 100% TypeScript movie search and torrent streaming app.

## Project Structure

- `frontend/` — Next.js + React + Tailwind CSS web app (port `3000`)
  - `app/` — Route entry points, layouts, and API route handlers
  - `features/` — User-facing features organized by domain, with controller/model/view modules and shared feature modules
  - `components/` — Shared UI components used across features
  - `types/` — Shared TypeScript contracts
  - `lib/` — Shared browser and streaming utilities
- `backend/` — Node.js + Express + WebTorrent streaming server (port `3001`)
  - `src/server.ts` — Streaming API (`/api/stream`, `/api/video/:infoHash`, `/api/status/:infoHash`, `/api/health`)
  - `src/types/` — WebTorrent TypeScript definitions
- `start-app.bat` — One-click Windows launcher for both servers

## Running Locally

Double-click `start-app.bat`, or run in two terminals:

```bash
# Terminal 1 (Backend)
cd backend
npm run dev

# Terminal 2 (Frontend)
cd frontend
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

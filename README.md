# ArvlFlix

A 100% TypeScript movie search and torrent streaming app.

## Project Structure

- `frontend/` — Next.js + React + Tailwind CSS web app (port `3000`)
  - `app/` — Pages, layout, and `/api/search` route
  - `types/` — Shared TypeScript types
  - `lib/` — Torrent helper functions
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

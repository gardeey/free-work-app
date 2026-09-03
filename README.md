# PPL Workout Tracker

A mobile-first workout tracker for a 5-day Push/Pull/Legs/Upper/Lower split, now a
self-hosted **PWA**: a React + TypeScript frontend (Vite, Tailwind, Recharts) backed by
FastAPI + MariaDB, served over HTTPS through Tailscale and installable to the iPhone
home screen.

```
iPhone PWA (frontend/ → built into web/)
   │  https://<machine>.<tailnet>.ts.net   (tailscale serve → 127.0.0.1:8100)
   ▼
FastAPI (server/, uv + PyMySQL raw SQL)      systemd: workout-tracker.service
   ▼
MariaDB `workout` db                          daily dumps: workout-db-backup.timer
```

The frontend keeps localStorage as an offline cache and syncs its whole state document
to the server (`GET/PUT /api/state` with an optimistic `rev`; `POST /api/import`
accepts legacy JSON backups). The server decomposes the document into relational
tables (`sets`, `exercise_logs`, `workout_days`, …) so history is queryable SQL.

## Features

- **12-week program built in**: 3 phases × 4 weeks, exercises rotate each phase, every
  exercise has two swap alternatives
- **One-tap set logging** with last-session numbers and double-progression load suggestions
- **Pull-up progression from zero**: assisted work + negatives with milestone tracking
- **Rest timer** — auto-starts on set completion, wall-clock anchored
- **Estimated 1RM charts** (Epley), PRs, weekly consistency streak
- **Gym-floor QoL**: per-exercise notes, short-session mode, keep-awake, warm-up calculator
- **Backup/restore** via JSON export/import (also the migration path into the server)

## Development

- Frontend: `cd frontend && npm install && npm run dev` (Vite on :5173, proxies `/api`
  to :8100; set `API_ORIGIN` to point elsewhere). `npm run build` writes the app to
  `web/`, which the server serves. Hashed assets + the generated service worker mean
  installed PWAs pick up new builds automatically — no manual cache bump.
- Backend: `cd server && uv run uvicorn app.main:app --port 8100` (needs `server/.env`,
  see `.env.example`). Schema changes go in `migrations/` and apply via
  `migrations/migrate.sh`.
- Host setup (Arch, systemd, Tailscale): `deploy/SETUP.md`, or one-shot
  `sudo bash deploy/host-setup.sh`.

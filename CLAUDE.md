# Workout Tracker — Project Conventions

## Learning mode

This project is Omar's vehicle for learning databases, backend development, and GitHub.
**Default rule: do not build milestone work for him** — he writes the code, SQL, and git
commands; Claude explains, sets goals, gives tiered hints, and reviews.

**Exception (2026-08-15): Omar explicitly suspended learning mode for the PWA/backend
infrastructure build** — Claude built the FastAPI server, DB schema, PWA conversion, and
host setup end-to-end at his request. Future feature work reverts to learning mode unless
he says otherwise.

## Git / GitHub

- **Never `git commit` or `git push` without asking Omar first.** He pushes, opens PRs,
  and merges himself — that practice is part of the learning. Local commits with his
  go-ahead are fine.
- Workflow: feature branches → PRs → review → merge. No direct commits to `main`.
- The repo is public. Never commit the Nippard `.xlsx` (copyrighted paid program,
  gitignored), `server/.env`, or DB dumps.

## Stack & architecture

- **Frontend**: `frontend/` — React 19 + TypeScript + Vite, Tailwind v4, Recharts,
  zustand + immer store, `vite-plugin-pwa` service worker. `npm run build` emits the
  installable PWA into `web/` (gitignored build output; the server serves it as-is).
  Program definition (`src/lib/program.ts`) stays in code; a user-customized program
  rides inside the state document (`program`, `customEx` keys). localStorage is a
  cache; the server is the source of truth (document-style sync: `GET/PUT /api/state`
  with optimistic `rev`, `POST /api/import` for legacy backups).
- **Backend**: `server/` — uv project, FastAPI + PyMySQL, **MariaDB with raw SQL**
  (no ORM — deliberate learning choice). `server/app/state.py` converts the client's
  JSON document ⇄ relational tables. Binds 127.0.0.1:8100 only.
- **Schema**: `migrations/*.sql`, applied by `migrations/migrate.sh` (tracked in
  `schema_migrations`). Program definition (PHASES) stays in frontend code, not the DB.
- **Production**: THIS Arch laptop, native pacman + systemd (no containers).
  Services: `workout-tracker.service` (app), `mariadb`, `tailscaled`,
  `workout-db-backup.timer` (daily dump to `~/backups`). Runbook: `deploy/SETUP.md`;
  one-shot root setup: `deploy/host-setup.sh`.
- **Access/HTTPS**: `tailscale serve --bg 8100` → `https://<machine>.<tailnet>.ts.net`;
  tailnet membership is the auth (no app-level login). iPhone needs the Tailscale app on.
- **Deploy** = run from this repo checkout: `git pull && (cd frontend && npm ci &&
  npm run build) && sudo systemctl restart workout-tracker`. Frontend-only changes
  need just the build (assets are content-hashed; installed PWAs auto-update).
- The old claude.ai Artifact copy is legacy/demo only — its CSP blocks calls to this API.

## Verification conventions

- Frontend: `npm run typecheck`, then a Playwright/headless-Chromium pass at 390px
  width against a **mock API** (never the live DB) — see the session notes in
  `frontend/README.md`.
- Backend: `curl /api/health`; import→GET round-trip against the dev DB; after pacman
  MariaDB major bumps run `sudo mariadb-upgrade`, then re-check health.

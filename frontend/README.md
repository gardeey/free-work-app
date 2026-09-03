# Exertify frontend

React 19 + TypeScript, Vite 7, Tailwind v4, Recharts, zustand/immer. Builds to `../web/`.

```bash
npm install
npm run dev        # http://localhost:5173, /api proxied to 127.0.0.1:8100 (override: API_ORIGIN=http://127.0.0.1:8199 npm run dev)
npm run typecheck
npm run build      # tsc + vite → ../web (served by the FastAPI app)
```

## Layout

- `src/lib/types.ts` — the v1 state document (what `GET/PUT /api/state` carries)
- `src/lib/program.ts` — exercise catalog, default 3-phase PPL program, custom-program sanitising
- `src/lib/progression.ts` — load suggestions, history, PRs, e1RM, weekly volume
- `src/lib/store.ts` — zustand store; every edit goes through `update(draft => …)`
- `src/lib/sync.ts` — cache → server sync (debounced PUT, persisted dirty flag + rev, keepalive flush on hide, refetch on foreground)
- `src/lib/merge.ts` — three-way merge used on a 409 so two devices' edits combine
- `src/views/*` — Today (swipe pager / list), Progress (charts), Program (browser + editor), Settings

## Testing without touching the real database

Run an in-memory stand-in for the API that serves the built `web/` and speaks the same
contract (`GET/PUT /api/state` with 409 on stale rev, `POST /api/import`), seeded from a
read-only `curl /api/state` of the live server, then drive it with Playwright at 390px.
The scripts used for this live outside the repo (scratch); the contract they exercise is:
log a set → PUT lands; edit program → `program`/`customEx` keys round-trip; simulate a
second device → 409 → merge; go offline, edit, reload, reconnect → edit is pushed.

## iOS notes

- Every control has `touch-action: manipulation` (no double-tap zoom) and inputs are ≥16px (no focus zoom).
- The rest timer is wall-clock anchored and stored in the document, so it survives locking the phone.
  A background *notification* when it ends is not possible without Web Push (needs a server), so it chimes only if the app is open.
- Haptics: `navigator.vibrate` on Android; on iOS the `switch`-checkbox trick (17.4+).

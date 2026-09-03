/** Server sync. localStorage is a cache; the server (MariaDB) is the source of truth.
 *
 *  Every store.update() caches locally at once and debounces a whole-document PUT.
 *  `rev` is optimistic concurrency: on 409 (another device wrote) we adopt the server's
 *  document. Fixes over v1:
 *   - a "dirty" flag is persisted, so edits made offline survive a reload instead of
 *     being overwritten by the server copy on boot;
 *   - the app re-fetches when it comes back to the foreground, so a second device
 *     shows fresh data without first having to write and hit a 409.
 */
import { useStore, normalize, CACHE_KEY, DIRTY_KEY, REV_KEY, freshDoc } from "./store";
import type { Doc } from "./types";
import { merge3 } from "./merge";

const DEBOUNCE_MS = 1500;
const RETRY_MS = 4000;

let dirty = false;
let saving = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastPushed: Doc | null = null;

function readCache(): Doc | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && s.v === 1 ? normalize(s) : null;
  } catch { return null; }
}
function writeCache(doc: Doc) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(doc)); } catch { /* quota */ } }
function writeRev(rev: number) { try { localStorage.setItem(REV_KEY, String(rev)); } catch { /* ignore */ } }
function readRev(): number { try { return Number(localStorage.getItem(REV_KEY)) || 0; } catch { return 0; } }
function setDirty(v: boolean) {
  dirty = v;
  try { v ? localStorage.setItem(DIRTY_KEY, "1") : localStorage.removeItem(DIRTY_KEY); } catch { /* ignore */ }
}

function schedule(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(push, ms);
}

export async function push(): Promise<void> {
  const st = useStore.getState();
  if (saving || !dirty) return;
  saving = true; setDirty(false);
  st.setStatus("saving");
  const body = JSON.stringify({ rev: st.rev, state: st.doc });
  try {
    const r = await fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" }, body });
    if (r.ok) {
      const d = await r.json();
      useStore.getState().setRev(d.rev); writeRev(d.rev);
      lastPushed = st.doc;
      useStore.getState().setStatus("synced");
    } else if (r.status === 409) {
      await resolveConflict();
    } else {
      setDirty(true); useStore.getState().setStatus("error");
    }
  } catch {
    setDirty(true); useStore.getState().setStatus("offline");
  }
  saving = false;
  if (dirty) schedule(RETRY_MS);
}

/** Another device wrote first. Three-way merge: keep everything we changed since our
 *  last successful push, take the server's version of everything else, and push again
 *  under the server's revision. Falls back to adopting the server copy after 3 rounds. */
async function resolveConflict(): Promise<void> {
  const st = useStore.getState();
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch("/api/state", { cache: "no-store" });
    if (!r.ok) throw new Error("GET /api/state " + r.status);
    const d = await r.json();
    const server = normalize(d.state);
    const local = useStore.getState().doc;
    const merged = lastPushed ? merge3(lastPushed, local, server) : server;
    const put = await fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ rev: d.rev, state: merged }) });
    if (put.ok) {
      const res = await put.json();
      lastPushed = merged;
      st.replace(merged, res.rev); writeCache(merged); writeRev(res.rev);
      st.setStatus("synced");
      st.toast(JSON.stringify(merged) === JSON.stringify(local) ? "Synced" : "Merged with changes from another device");
      return;
    }
    if (put.status !== 409) { setDirty(true); st.setStatus("error"); return; }
  }
  await adoptServer();
  st.toast("Updated from another device");
}

export async function adoptServer(): Promise<void> {
  const r = await fetch("/api/state", { cache: "no-store" });
  if (!r.ok) throw new Error("GET /api/state " + r.status);
  const d = await r.json();
  const doc = normalize(d.state);
  const st = useStore.getState();
  lastPushed = doc;           // set before replace(): the subscriber runs synchronously
  st.replace(doc, d.rev);
  st.setHydrated(true);
  st.setStatus("synced");
  writeCache(doc); writeRev(d.rev);
}

/** Flush with keepalive — last chance before iOS freezes the PWA. The dirty flag stays
 *  set until the server confirms: if the page dies mid-request, the next boot re-pushes
 *  (a duplicate lands as a 409 and merges cleanly). v1 cleared the flag first and could
 *  lose the edit when the request never completed. */
function flushOnHide() {
  const st = useStore.getState();
  if (document.visibilityState !== "hidden" || !dirty || saving) return;
  saving = true;
  const doc = st.doc;
  fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ rev: st.rev, state: doc }), keepalive: true })
    .then(r => r.ok ? r.json().then(d => {
      if (useStore.getState().doc === doc) setDirty(false);
      useStore.getState().setRev(d.rev); writeRev(d.rev); lastPushed = doc;
    }) : undefined)
    .catch(() => undefined)
    .finally(() => { saving = false; if (dirty) schedule(RETRY_MS); });
}

async function onForeground() {
  if (document.visibilityState !== "visible") return;
  if (dirty) { push(); return; }
  try { await adoptServer(); } catch { /* offline; keep what we have */ }
}

export function startSync() {
  const st = useStore.getState();

  // 1. Show the cache instantly.
  const cached = readCache();
  let persistedDirty = false;
  try { persistedDirty = localStorage.getItem(DIRTY_KEY) === "1"; } catch { /* ignore */ }
  if (cached) { st.replace(cached, readRev()); st.setHydrated(true); lastPushed = cached; }

  // 2. Observe edits: any change to `doc` that didn't come from the server is dirty.
  useStore.subscribe((s, prev) => {
    if (s.doc === prev.doc) return;
    if (s.doc === lastPushed) return; // adoption/replace from server, not a user edit
    writeCache(s.doc);
    setDirty(true);
    schedule(DEBOUNCE_MS);
  });

  // 3. Reconcile with the server.
  (async () => {
    try {
      if (cached && persistedDirty) { setDirty(true); await push(); }
      else await adoptServer();
    } catch {
      st.setStatus("offline");
      if (!cached) { st.replace(freshDoc(), 0); st.setHydrated(true); }
      st.toast("Offline — showing cached data");
    }
  })();

  window.addEventListener("online", () => { if (dirty) push(); else onForeground(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushOnHide(); else onForeground();
  });
}

/** Import a legacy backup document through the server. Falls back to local restore offline. */
export async function importBackup(doc: Doc): Promise<"server" | "local"> {
  const st = useStore.getState();
  try {
    const r = await fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(doc) });
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    const nd = normalize(d.state);
    lastPushed = nd;
    st.replace(nd, d.rev);
    writeCache(nd); writeRev(d.rev); setDirty(false);
    return "server";
  } catch {
    st.replace(normalize(doc), st.rev); // subscriber marks it dirty and schedules a push
    return "local";
  }
}

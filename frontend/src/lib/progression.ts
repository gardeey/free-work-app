import type { Doc, SetEntry, Slot, Track } from "./types";

export interface HistoryEntry { key: string; ts: number; sets: SetEntry[] }

/** Per-exercise history across all logged days, oldest → newest. */
export function exHistory(doc: Doc, id: string): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  for (const k in doc.logs) {
    const el = doc.logs[k]?.[id];
    if (el && el.sets && el.sets.some(Boolean))
      out.push({ key: k, ts: el.ts || 0, sets: el.sets.filter((s): s is SetEntry => !!s) });
  }
  out.sort((a, b) => a.ts - b.ts);
  return out;
}

export function epley(w: number, r: number) { return r > 1 ? Math.round(w * (1 + r / 30)) : w; }

export interface Suggestion { w: number; note: string }

export function suggest(ex: Slot, doc: Doc): Suggestion {
  const h = exHistory(doc, ex.id);
  if (!h.length) {
    if (ex.t === "bw") return { w: ex.start, note: ex.start ? "starting suggestion" : "" };
    if (ex.t === "ng") return { w: ex.start, note: ex.start + "-second lowers" };
    return { w: ex.start, note: "starting point — adjust so 1–2 reps are left in the tank" };
  }
  const last = h[h.length - 1];
  const top = Math.max(...last.sets.map(s => s.w || 0));
  const hitAll = last.sets.length >= ex.s && last.sets.every(s => s.r >= ex.r[1]);
  if (ex.t === "as") {
    if (hitAll) {
      const nw = Math.max(0, top - (ex.inc || 10));
      return { w: nw, note: nw === 0 ? "assistance at zero — go try a real rep!" : `−${ex.inc || 10} lb assistance. You earned it.` };
    }
    return { w: top, note: "same assistance — beat last time's reps" };
  }
  if (ex.t === "ng") return { w: top, note: hitAll ? "try +1 second per lower" : "same target, fight for slower" };
  if (ex.t === "bw") {
    if (top > 0) return { w: hitAll ? top + ex.inc : top, note: hitAll ? `+${ex.inc} lb added weight` : "same +lb, beat your reps" };
    if (hitAll && ex.inc) return { w: ex.inc, note: `you topped the range — add ${ex.inc} lb this time` };
    return { w: 0, note: "beat last time's reps" };
  }
  if (hitAll) return { w: top + ex.inc, note: `+${ex.inc} lb — you topped the range last time` };
  return { w: top, note: "same weight — beat last time's reps" };
}

export function unitFor(t: Track): string {
  return t === "ng" ? "sec" : t === "as" ? "assist lb" : t === "bw" ? "+lb" : "lb";
}

export function fmtSet(s: SetEntry, t: Track): string {
  if (t === "ng") return `${s.w}s×${s.r}`;
  if (t === "bw") return s.w ? `+${s.w}×${s.r}` : `${s.r}`;
  return `${s.w}×${s.r}`;
}

export function lastTimeStr(ex: Slot, doc: Doc): string {
  const h = exHistory(doc, ex.id);
  if (!h.length) return "First time — log it and it shows here next session.";
  return "Last time: " + h[h.length - 1].sets.map(s => fmtSet(s, ex.t)).join("  ");
}

/** "Better" comparison for a track. Assisted: less help wins. Everything else: more weight, then more reps. */
export function betterSet(a: SetEntry, b: SetEntry, t: Track): boolean {
  if (t === "as") return a.w < b.w || (a.w === b.w && a.r > b.r);
  if (t === "w") return epley(a.w, a.r) > epley(b.w, b.r);
  return a.w > b.w || (a.w === b.w && a.r > b.r);
}

export function bestSet(doc: Doc, id: string, t: Track, excludeKey?: string): (SetEntry & { ts: number }) | null {
  let best: (SetEntry & { ts: number }) | null = null;
  for (const h of exHistory(doc, id)) {
    if (h.key === excludeKey) continue;
    for (const s of h.sets) if (!best || betterSet(s, best, t)) best = { ...s, ts: h.ts };
  }
  return best;
}

/** True if `s` beats every set logged on any other day (a personal record). */
export function isPR(doc: Doc, id: string, t: Track, s: SetEntry, todayKey: string): boolean {
  if (t === "as" && s.r < 1) return false;
  const prev = bestSet(doc, id, t, todayKey);
  if (!prev) return false; // first session isn't a PR, it's a baseline
  return betterSet(s, prev, t);
}

export function warmupSteps(kind: "bar" | "machine", w: number): string[] {
  const r5 = (x: number) => Math.max(45, Math.round(x / 5) * 5);
  const steps = [kind === "bar" ? "Empty bar × 10" : "Light weight × 10"];
  if (w >= 95) steps.push(r5(w * 0.6) + " lb × 5");
  if (w >= 135) steps.push(r5(w * 0.8) + " lb × 2–3");
  return steps;
}

export function fmtDate(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function isoWeek(ts: number): string {
  const d = new Date(ts); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return d.getFullYear() + "-" + String(1 + Math.round(((d.getTime() - w1.getTime()) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7)).padStart(2, "0");
}

/** Total lifted volume (weight × reps, weighted tracks only) per ISO week. */
export function weeklyVolume(doc: Doc, trackOf: (id: string) => Track | null): { week: string; volume: number; sessions: number }[] {
  const vol: Record<string, number> = {};
  for (const k in doc.logs) {
    const day = doc.logs[k];
    if (!day) continue;
    for (const id in day) {
      if (id === "cardio") continue;
      const el = day[id];
      if (!el || !el.ts || trackOf(id) !== "w") continue;
      const wk = isoWeek(el.ts);
      vol[wk] = (vol[wk] || 0) + el.sets.reduce((a, s) => a + (s ? s.w * s.r : 0), 0);
    }
  }
  const sess: Record<string, number> = {};
  for (const k in doc.done) { const wk = isoWeek(doc.done[k]); sess[wk] = (sess[wk] || 0) + 1; }
  const weeks = Array.from(new Set([...Object.keys(vol), ...Object.keys(sess)])).sort();
  return weeks.map(week => ({ week, volume: Math.round(vol[week] || 0), sessions: sess[week] || 0 }));
}

export function fmtRest(sec: number) {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

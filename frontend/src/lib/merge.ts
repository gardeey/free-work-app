import type { Doc } from "./types";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Three-way merge of state documents. `base` is the last document we successfully
 *  pushed, `local` our current copy, `server` what another device wrote since.
 *  Rule: wherever local differs from base, local wins; everywhere else server wins.
 *  Collections are merged per key so two devices logging different days both survive. */
export function merge3(base: Doc, local: Doc, server: Doc): Doc {
  const out: Doc = { ...server };

  // logs: per day, per exercise
  out.logs = { ...server.logs };
  for (const k of new Set([...Object.keys(local.logs), ...Object.keys(base.logs)])) {
    const l = local.logs[k] ?? {}, b = base.logs[k] ?? {}, s = server.logs[k] ?? {};
    const day: Doc["logs"][string] = { ...s };
    for (const id of new Set([...Object.keys(l), ...Object.keys(b)])) {
      if (!same(l[id as keyof typeof l], b[id as keyof typeof b])) {
        if (l[id as keyof typeof l] === undefined) delete day[id]; else (day as Record<string, unknown>)[id] = l[id as keyof typeof l];
      }
    }
    if (Object.keys(day).length) out.logs[k] = day; else delete out.logs[k];
  }

  // done / notes: per key
  out.done = { ...server.done };
  for (const k of new Set([...Object.keys(local.done), ...Object.keys(base.done)]))
    if (local.done[k] !== base.done[k]) { if (local.done[k] === undefined) delete out.done[k]; else out.done[k] = local.done[k]; }
  out.notes = { ...server.notes };
  for (const k of new Set([...Object.keys(local.notes), ...Object.keys(base.notes)]))
    if (local.notes[k] !== base.notes[k]) { if (local.notes[k] === undefined) delete out.notes[k]; else out.notes[k] = local.notes[k]; }

  // bodyweight: union by timestamp (local wins on the same ts)
  const bw = new Map<number, number>();
  for (const e of server.bw) bw.set(e.ts, e.lb);
  const baseTs = new Set(base.bw.map(e => e.ts));
  for (const e of local.bw) if (!baseTs.has(e.ts) || bw.has(e.ts)) bw.set(e.ts, e.lb);
  for (const e of base.bw) if (!local.bw.some(x => x.ts === e.ts)) bw.delete(e.ts); // deleted locally
  out.bw = [...bw.entries()].map(([ts, lb]) => ({ ts, lb })).sort((a, b) => a.ts - b.ts);

  // everything else (ptr, flags, timerEnd, program, customEx, …): local wins only if changed
  const skip = new Set(["logs", "done", "notes", "bw"]);
  const L = local as unknown as Record<string, unknown>, B = base as unknown as Record<string, unknown>, O = out as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(local), ...Object.keys(base), ...Object.keys(server)])) {
    if (skip.has(k)) continue;
    if (!same(L[k], B[k])) {
      if (L[k] === undefined) delete O[k]; else O[k] = L[k];
    }
  }
  out.v = 1;
  return out;
}

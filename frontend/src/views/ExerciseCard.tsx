import { useMemo, useState } from "react";
import type { Doc, Slot } from "@/lib/types";
import { WARMUP, exDef } from "@/lib/program";
import { useStore, useUpdate } from "@/lib/store";
import { bestSet, epley, fmtRest, isPR, lastTimeStr, suggest, unitFor, warmupSteps } from "@/lib/progression";
import { haptic } from "@/lib/haptics";
import { Badge, Card, Stepper } from "@/components/ui";

function ensureLog(d: Doc, key: string, id: string) {
  if (!d.logs[key]) d.logs[key] = {};
  const day = d.logs[key];
  if (!day[id]) day[id] = { sets: [], swap: 0, ts: 0 };
  return day[id]!;
}

export default function ExerciseCard({ ex, dayKey: key, index, total }: { ex: Slot; dayKey: string; index: number; total: number }) {
  const doc = useStore(s => s.doc);
  const update = useUpdate();
  const toast = useStore(s => s.toast);
  const log = doc.logs[key]?.[ex.id] ?? { sets: [], swap: 0, ts: 0 };
  const def = exDef(ex.id, doc.customEx);
  const names = [def.n, ...def.subs];
  const sug = useMemo(() => suggest(ex, doc), [ex, doc]);
  const unit = unitFor(ex.t);
  const isNeg = ex.t === "ng", isBw = ex.t === "bw", isAs = ex.t === "as";
  const trackBadge = isAs || ex.id === "pullupNeg" || ex.id === "pullupTry" ? "pull-up track" : ex.id.startsWith("dip") ? "dip track" : null;
  const repsTxt = ex.id === "pushup" ? "max reps" : ex.id === "pullupTry" ? "single attempts" : ex.r[0] === ex.r[1] ? `${ex.r[0]} reps` : `${ex.r[0]}–${ex.r[1]} reps`;
  const nSets = Math.max(ex.s, log.sets.length);
  const doneCount = log.sets.filter(Boolean).length;
  const best = useMemo(() => bestSet(doc, ex.id, ex.t, key), [doc, ex.id, ex.t, key]);

  // Pending (un-logged) values per row. Reset when the exercise/day changes via the parent's key.
  const [pending, setPending] = useState<{ w: number; r: number }[]>(() =>
    Array.from({ length: nSets }, (_, i) => {
      const saved = log.sets[i];
      return saved ? { w: saved.w, r: saved.r } : { w: sug.w, r: ex.id === "pushup" ? 10 : ex.id === "pullupTry" ? 1 : ex.r[0] };
    }));
  const rowVal = (i: number) => pending[i] ?? { w: sug.w, r: ex.r[0] };
  const setRow = (i: number, v: { w: number; r: number }) => setPending(p => { const n = [...p]; n[i] = v; return n; });

  const check = (i: number) => {
    const saved = log.sets[i];
    if (saved) {
      update(d => { ensureLog(d, key, ex.id).sets[i] = null; });
      haptic(); return;
    }
    const v = rowVal(i);
    const pr = isPR(doc, ex.id, ex.t, v, key);
    update(d => {
      const l = ensureLog(d, key, ex.id);
      while (l.sets.length < i) l.sets.push(null);
      l.sets[i] = { w: v.w, r: v.r };
      if (!l.ts) l.ts = Date.now();
      if (ex.id === "pullupTry" && v.r >= 1 && !d.firstPullup) d.firstPullup = Date.now();
      d.timerEnd = Date.now() + ex.rest * 1000;
    });
    haptic(pr ? [30, 40, 30] : 18);
    if (ex.id === "pullupTry" && v.r >= 1 && !doc.firstPullup) toast("FIRST PULL-UP. Huge. 🎉", "pr");
    else if (pr) toast(`New PR · ${def.n} ${ex.t === "w" ? `est. ${epley(v.w, v.r)} lb` : ""}`.trim(), "pr");
    // Carry the weight forward to the next un-logged row.
    if (i + 1 < nSets && !log.sets[i + 1]) setRow(i + 1, { w: v.w, r: rowVal(i + 1).r });
  };

  return (
    <Card className="mb-0">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-[11px] font-bold text-muted tracking-[.1em] uppercase tnum">{index + 1} / {total} · {doneCount}/{ex.s} sets</div>
          <div className="font-bold text-[18px] leading-[1.2] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{names[log.swap] ?? names[0]}</span>
            {trackBadge && <Badge tone="accent">{trackBadge}</Badge>}
            {ex.o && <Badge>optional</Badge>}
          </div>
        </div>
        <button aria-label={`start ${fmtRest(ex.rest)} rest timer`} onClick={() => { haptic(); update(d => { d.timerEnd = Date.now() + ex.rest * 1000; }); }}
          className="press flex-none px-2.5 min-h-[36px] rounded-lg bg-surface-2 border border-line text-accent text-[12.5px] font-bold tnum">⏱ {fmtRest(ex.rest)}</button>
        {def.subs.length > 0 && (
          <button aria-label="swap exercise" onClick={() => { haptic(); update(d => { const l = ensureLog(d, key, ex.id); l.swap = (l.swap + 1) % names.length; }); }}
            className="press flex-none px-2.5 min-h-[36px] rounded-lg bg-surface-2 border border-line text-ink-2 text-[12.5px] font-semibold">{log.swap === 0 ? "⇄ swap" : `sub ${log.swap} ⇄`}</button>
        )}
      </div>

      <div className="text-[13.5px] text-ink-2 mt-1.5">
        <b className="text-ink tnum">{ex.s} sets × {repsTxt}</b>
        {(sug.w || !isBw) && <> · <span className="text-accent font-semibold tnum">{sug.w} {unit}</span></>}
        {sug.note && <span className="text-muted"> · {sug.note}</span>}
        <span className="text-muted"> · rest {fmtRest(ex.rest)}</span>
      </div>
      <div className="text-[12.5px] text-muted mt-0.5 tnum">{lastTimeStr(ex, doc)}{best && ex.t === "w" ? ` · best ${best.w}×${best.r}` : ""}</div>

      {WARMUP[ex.id] && log.swap === 0 && (
        <details className="mini mt-1.5">
          <summary className="text-[12.5px] font-semibold text-ink-2 py-1">Warm-up</summary>
          <div className="text-[13.5px] pl-4 pb-1 tnum">{warmupSteps(WARMUP[ex.id], sug.w).join("  ·  ")}  →  working sets</div>
        </details>
      )}

      <div className="mt-2.5 flex flex-col gap-2">
        {Array.from({ length: nSets }, (_, i) => {
          const saved = log.sets[i];
          const v = saved ? { w: saved.w, r: saved.r } : rowVal(i);
          const pr = saved ? isPR(doc, ex.id, ex.t, saved, key) : false;
          return (
            <div key={i} className="grid grid-cols-[24px_1fr_1fr_52px] gap-2 items-center">
              <div className="text-[12px] font-bold text-muted text-center tnum">{pr ? <span className="text-accent" title="personal record">PR</span> : i + 1}</div>
              <Stepper label="weight" unit={unit} value={v.w} step={isNeg ? 1 : 5} locked={!!saved} onChange={w => setRow(i, { ...v, w })} />
              <Stepper label="reps" unit="reps" value={v.r} step={1} locked={!!saved} onChange={r => setRow(i, { ...v, r })} />
              <button aria-label={saved ? `unlog set ${i + 1}` : `log set ${i + 1}`} aria-pressed={!!saved} onClick={() => check(i)}
                className={`press h-[46px] rounded-xl border text-[18px] font-extrabold ${saved ? "bg-good border-good text-good-ink" : "bg-surface-2 border-line text-muted"}`}
                style={saved ? { animation: "pop .2s ease" } : undefined}>✓</button>
            </div>
          );
        })}
        <button onClick={() => { haptic(); setPending(p => [...p, { w: rowVal(nSets - 1).w, r: rowVal(nSets - 1).r }]); update(d => { const l = ensureLog(d, key, ex.id); while (l.sets.length < nSets + 1) l.sets.push(null); }); }}
          className="text-[12.5px] font-semibold text-muted py-1 self-start">+ extra set</button>
      </div>

      {def.cue && <div className="text-[13px] text-ink-2 mt-2 pt-2 border-t border-dashed border-line">{def.cue}</div>}

      <details className="mini mt-1.5">
        <summary className="text-[12.5px] font-semibold text-ink-2 py-1">Notes{doc.notes[ex.id] ? <span className="text-accent font-medium"> · {doc.notes[ex.id].length > 34 ? doc.notes[ex.id].slice(0, 34) + "…" : doc.notes[ex.id]}</span> : null}</summary>
        <textarea value={doc.notes[ex.id] ?? ""} placeholder="Machine settings, seat height, reminders…" aria-label={`notes for ${def.n}`} rows={3}
          onChange={e => { const val = e.target.value; update(d => { if (val.trim()) d.notes[ex.id] = val; else delete d.notes[ex.id]; }); }}
          className="w-full px-2.5 py-2 mt-1 text-[15px]" />
      </details>
    </Card>
  );
}

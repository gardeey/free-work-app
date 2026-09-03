import { useMemo, useState } from "react";
import { useStore, useUpdate } from "@/lib/store";
import { CARDIO_DAYS, DAY_COLORS, DAY_NAMES, DEFAULT_PHASES, EX, WEEKS_PER_PHASE, exDef, newCustomId, phasesOf } from "@/lib/program";
import type { Doc, ExDef, Slot, Track } from "@/lib/types";
import { fmtRest } from "@/lib/progression";
import { haptic } from "@/lib/haptics";
import { Badge, Button, Field, Sheet, inputCls } from "@/components/ui";

/** Copy the default program into the document the first time the user edits it. */
function ensureCustom(d: Doc) {
  if (!d.program) d.program = JSON.parse(JSON.stringify(DEFAULT_PHASES));
  return d.program!;
}

export default function Program() {
  const doc = useStore(s => s.doc);
  const update = useUpdate();
  const setTab = useStore(s => s.setTab);
  const toast = useStore(s => s.toast);
  const phases = phasesOf(doc);
  const [pi, setPi] = useState(0);
  const phase = phases[Math.min(pi, phases.length - 1)];
  const [editing, setEditing] = useState(false);
  const [editSlot, setEditSlot] = useState<{ d: number; i: number } | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const customized = !!doc.program;

  const move = (d: number, i: number, dir: -1 | 1) => update(s => {
    const day = ensureCustom(s)[pi].days[d]; const j = i + dir;
    if (j < 0 || j >= day.length) return;
    [day[i], day[j]] = [day[j], day[i]];
  });
  const remove = (d: number, i: number) => update(s => { ensureCustom(s)[pi].days[d].splice(i, 1); });

  return (
    <div className="px-3.5">
      <div className="flex gap-2 mb-3">
        {phases.map((ph, i) => (
          <button key={i} onClick={() => { haptic(); setPi(i); }} className={`press flex-1 min-h-[44px] px-1 rounded-xl border font-bold text-[13.5px] ${i === pi ? "bg-accent text-accent-ink border-accent" : "bg-surface border-line text-ink-2"}`}>
            {editing ? <input value={ph.name} aria-label={`phase ${i + 1} name`} onClick={e => e.stopPropagation()} onChange={e => { const v = e.target.value; update(s => { ensureCustom(s)[i].name = v; }); }} className="w-full bg-transparent border-0 text-center font-bold p-0 text-inherit" style={{ color: "inherit" }} /> : `Phase ${i + 1} · ${ph.name}`}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between mb-3 px-0.5">
        <div className="text-[13px] text-ink-2 pr-3">Each phase runs {WEEKS_PER_PHASE} weeks with the same 5 sessions — progress by adding weight or reps, then the exercises rotate.</div>
        <button onClick={() => { haptic(); setEditing(e => !e); }} className={`press flex-none min-h-[40px] px-3.5 rounded-xl border font-bold text-[13px] ${editing ? "bg-accent text-accent-ink border-accent" : "bg-surface border-line text-accent"}`}>{editing ? "Done" : "Customize"}</button>
      </div>

      {phase.days.map((day, d) => (
        <details key={d} className="bg-surface border border-line rounded-xl mb-2.5" open={editing || undefined}>
          <summary className="list-none flex items-center gap-2.5 px-3.5 py-3 font-bold cursor-pointer [&::-webkit-details-marker]:hidden">
            <span className="w-3 h-3 rounded-[3px] flex-none" style={{ background: DAY_COLORS[d] }} />{DAY_NAMES[d]}
            <span className="ml-auto text-muted text-[12px] font-semibold tnum">{day.length} exercises</span>
          </summary>
          <div className="px-3.5 pb-3">
            {day.map((ex, i) => {
              const def = exDef(ex.id, doc.customEx);
              const repsTxt = ex.id === "pushup" ? "AMRAP" : ex.id === "pullupTry" ? "singles" : ex.r[0] === ex.r[1] ? ex.r[0] : `${ex.r[0]}–${ex.r[1]}`;
              return (
                <div key={ex.id + i} className="py-2 border-t border-dashed border-line flex items-center gap-2">
                  <button disabled={!editing} onClick={() => { if (!editing) return; haptic(); setEditSlot({ d, i }); }} className={`flex-1 min-w-0 text-left ${editing ? "press" : "cursor-default"}`} style={{ opacity: 1 }}>
                    <div className="font-semibold text-[14px] flex items-center gap-2 flex-wrap">{def.n}{ex.o && <Badge>optional</Badge>}{doc.customEx?.[ex.id] && <Badge tone="accent">custom</Badge>}</div>
                    <div className="text-muted text-[12.5px] tnum">{ex.s} sets × {repsTxt} · rest {fmtRest(ex.rest)} · {trackLabel(ex.t)}{ex.start ? ` · start ${ex.start}` : ""}{ex.inc ? ` · +${ex.inc}` : ""}</div>
                    {!editing && def.subs.length > 0 && <div className="text-ink-2 text-[12.5px] mt-0.5">Swap: {def.subs.join(" · ")}</div>}
                  </button>
                  {editing && (
                    <div className="flex gap-1 flex-none">
                      <IconBtn label="move up" onClick={() => move(d, i, -1)} disabled={i === 0}>↑</IconBtn>
                      <IconBtn label="move down" onClick={() => move(d, i, 1)} disabled={i === day.length - 1}>↓</IconBtn>
                      <IconBtn label="remove" onClick={() => remove(d, i)} danger>×</IconBtn>
                    </div>
                  )}
                </div>
              );
            })}
            {CARDIO_DAYS.includes(d) && <div className="py-2 border-t border-dashed border-line"><div className="font-semibold text-[14px]">Incline Walk</div><div className="text-muted text-[12.5px]">20–25 min easy cardio</div></div>}
            {editing ? (
              <Button className="mt-2" onClick={() => setAdding(d)}>+ Add exercise</Button>
            ) : (
              <Button className="mt-2" onClick={() => {
                update(s => { s.ptr = { p: pi, w: s.ptr.p === pi ? s.ptr.w : 0, d }; });
                setTab("today"); window.scrollTo(0, 0); toast(`Jumped to ${DAY_NAMES[d]} day`);
              }}>Start this session</Button>
            )}
          </div>
        </details>
      ))}

      {customized && (
        <Button kind="danger" className="mt-3" onClick={() => {
          if (confirm("Reset the program to the built-in PPL template? Your logged workouts are kept.")) {
            update(s => { delete s.program; }); setEditing(false); toast("Program reset to default");
          }
        }}>Reset program to default</Button>
      )}
      <div className="text-[12px] text-muted mt-3 px-0.5">Program changes sync to the server like everything else. Logged history is keyed by exercise, so it survives edits.</div>

      {editSlot && <SlotEditor slot={phases[pi].days[editSlot.d][editSlot.i]} customEx={doc.customEx}
        onClose={() => setEditSlot(null)}
        onSave={sl => { update(s => { ensureCustom(s)[pi].days[editSlot.d][editSlot.i] = sl; }); setEditSlot(null); }} />}
      {adding !== null && <ExercisePicker doc={doc} onClose={() => setAdding(null)}
        onPick={(id, def) => {
          update(s => {
            if (def) { if (!s.customEx) s.customEx = {}; s.customEx[id] = def; }
            ensureCustom(s)[pi].days[adding].push({ id, s: 3, r: [8, 12], rest: 90, inc: 5, start: 0, t: "w", o: false });
          });
          setAdding(null);
          setEditSlot({ d: adding, i: phases[pi].days[adding].length });
        }} />}
    </div>
  );
}

function trackLabel(t: Track) { return t === "w" ? "weight" : t === "bw" ? "bodyweight" : t === "as" ? "assisted" : "negatives"; }

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return <button aria-label={label} disabled={disabled} onClick={() => { haptic(); onClick(); }} className={`press w-[38px] h-[38px] rounded-lg bg-surface-2 border border-line text-[16px] font-bold ${danger ? "text-bad" : "text-ink-2"}`}>{children}</button>;
}

function SlotEditor({ slot, customEx, onClose, onSave }: { slot: Slot; customEx?: Record<string, ExDef>; onClose: () => void; onSave: (s: Slot) => void }) {
  const [s, setS] = useState<Slot>({ ...slot, r: [slot.r[0], slot.r[1]] });
  const def = exDef(slot.id, customEx);
  const num = (v: string, fallback: number) => { const n = parseFloat(v); return Number.isFinite(n) ? n : fallback; };
  return (
    <Sheet open onClose={onClose} title={<span className="truncate pr-2">{def.n}</span>}>
      <div className="grid grid-cols-2 gap-x-3">
        <Field label="Sets"><input inputMode="numeric" value={s.s} onChange={e => setS({ ...s, s: Math.max(1, Math.round(num(e.target.value, s.s))) })} className={inputCls} /></Field>
        <Field label="Rest (sec)"><input inputMode="numeric" value={s.rest} onChange={e => setS({ ...s, rest: Math.max(0, Math.round(num(e.target.value, s.rest))) })} className={inputCls} /></Field>
        <Field label="Reps from"><input inputMode="numeric" value={s.r[0]} onChange={e => setS({ ...s, r: [Math.max(0, Math.round(num(e.target.value, s.r[0]))), s.r[1]] })} className={inputCls} /></Field>
        <Field label="Reps to"><input inputMode="numeric" value={s.r[1]} onChange={e => setS({ ...s, r: [s.r[0], Math.max(0, Math.round(num(e.target.value, s.r[1])))] })} className={inputCls} /></Field>
        <Field label="Starting weight"><input inputMode="decimal" value={s.start} onChange={e => setS({ ...s, start: Math.max(0, num(e.target.value, s.start)) })} className={inputCls} /></Field>
        <Field label="Increment"><input inputMode="decimal" value={s.inc} onChange={e => setS({ ...s, inc: Math.max(0, num(e.target.value, s.inc)) })} className={inputCls} /></Field>
      </div>
      <Field label="Tracked as">
        <select value={s.t} onChange={e => setS({ ...s, t: e.target.value as Track })} className={inputCls}>
          <option value="w">Weight lifted (lb + reps)</option>
          <option value="bw">Bodyweight (reps, +lb added)</option>
          <option value="as">Assisted (lb of help, less = stronger)</option>
          <option value="ng">Negatives (seconds per lower)</option>
        </select>
      </Field>
      <label className="flex items-center gap-3 mb-4 min-h-[44px]"><input type="checkbox" checked={s.o} onChange={e => setS({ ...s, o: e.target.checked })} className="w-5 h-5" /><span className="font-semibold text-[14px]">Optional (hidden in Short session)</span></label>
      <Button kind="primary" onClick={() => onSave({ ...s, r: [Math.min(s.r[0], s.r[1]), Math.max(s.r[0], s.r[1])] })}>Save</Button>
    </Sheet>
  );
}

function ExercisePicker({ doc, onClose, onPick }: { doc: Doc; onClose: () => void; onPick: (id: string, def?: ExDef) => void }) {
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState(""); const [subs, setSubs] = useState(""); const [cue, setCue] = useState("");
  const all = useMemo(() => [...Object.entries(doc.customEx ?? {}), ...Object.entries(EX)].map(([id, d]) => ({ id, ...d })), [doc.customEx]);
  const list = all.filter(x => x.n.toLowerCase().includes(q.toLowerCase()));
  return (
    <Sheet open onClose={onClose} title="Add exercise">
      {creating ? (
        <>
          <Field label="Name"><input value={name} onChange={e => setName(e.target.value)} className={inputCls} placeholder="e.g. Cable Pull-Through" autoFocus /></Field>
          <Field label="Swap options (comma-separated, optional)"><input value={subs} onChange={e => setSubs(e.target.value)} className={inputCls} placeholder="Kettlebell Swing, Hip Thrust" /></Field>
          <Field label="Cue (optional)"><input value={cue} onChange={e => setCue(e.target.value)} className={inputCls} placeholder="Hinge, squeeze glutes at the top" /></Field>
          <Button kind="primary" disabled={!name.trim()} onClick={() => onPick(newCustomId(), { n: name.trim(), subs: subs.split(",").map(s => s.trim()).filter(Boolean), cue: cue.trim() })}>Create & add</Button>
          <Button className="mt-2" onClick={() => setCreating(false)}>Back to list</Button>
        </>
      ) : (
        <>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search exercises…" aria-label="search exercises" className={`${inputCls} mb-2`} />
          <Button className="mb-2" onClick={() => setCreating(true)}>+ Create a custom exercise</Button>
          <div className="flex flex-col">
            {list.map(x => (
              <button key={x.id} onClick={() => { haptic(); onPick(x.id); }} className="press text-left py-2.5 border-t border-dashed border-line min-h-[44px]">
                <div className="font-semibold text-[14px]">{x.n}{doc.customEx?.[x.id] && <span className="ml-2 text-[10.5px] text-accent font-bold uppercase">custom</span>}</div>
                {x.subs.length > 0 && <div className="text-[12px] text-muted">Swap: {x.subs.join(" · ")}</div>}
              </button>
            ))}
            {!list.length && <div className="text-muted text-[14px] py-3">No match — create it above.</div>}
          </div>
        </>
      )}
    </Sheet>
  );
}

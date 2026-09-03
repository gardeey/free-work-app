import { useEffect, useRef, useState } from "react";
import { useStore, useUpdate } from "@/lib/store";
import { CARDIO_DAYS, DAY_NAMES, WEEKS_PER_PHASE, dayKey, exDef, phasesOf } from "@/lib/program";
import { fmtDate } from "@/lib/progression";
import { haptic } from "@/lib/haptics";
import { Button, Card, Stepper } from "@/components/ui";
import ExerciseCard from "./ExerciseCard";

type Layout = "swipe" | "list";
const LAYOUT_KEY = "exertify-layout";
function loadLayout(): Layout { try { return localStorage.getItem(LAYOUT_KEY) === "list" ? "list" : "swipe"; } catch { return "swipe"; } }

export default function Today() {
  const doc = useStore(s => s.doc);
  const update = useUpdate();
  const toast = useStore(s => s.toast);
  const phases = phasesOf(doc);
  const p = Math.min(doc.ptr.p, phases.length - 1), w = doc.ptr.w, d = doc.ptr.d;
  const key = dayKey(p, w, d);
  const doneTs = doc.done[key];
  const dayEx = phases[p].days[d] ?? [];
  const visible = dayEx.filter(ex => !(doc.shortMode && ex.o));
  const hidden = dayEx.length - visible.length;
  const [layout, setLayoutState] = useState<Layout>(loadLayout);
  const setLayout = (l: Layout) => { setLayoutState(l); try { localStorage.setItem(LAYOUT_KEY, l); } catch { /* ignore */ } };
  const [page, setPage] = useState(0);
  const pager = useRef<HTMLDivElement>(null);
  const pages = visible.length + 1; // + wrap-up

  // Track which page is in view; scroll to a page on chip tap.
  useEffect(() => {
    const el = pager.current; if (!el) return;
    let raf = 0;
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setPage(Math.round(el.scrollLeft / el.clientWidth))); };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { el.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [layout, key]);
  const goTo = (i: number) => {
    const el = pager.current; if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
    setPage(i);
  };
  const jumpToFirstOpen = () => {
    const i = visible.findIndex(ex => (doc.logs[key]?.[ex.id]?.sets.filter(Boolean).length ?? 0) < ex.s);
    goTo(i < 0 ? visible.length : i);
  };

  const advance = () => update(s => {
    const pt = s.ptr; pt.d++;
    if (pt.d > 4) { pt.d = 0; pt.w++; }
    if (pt.w >= WEEKS_PER_PHASE) { pt.w = 0; pt.p++; }
    if (pt.p >= phases.length) pt.p = 0;
  });
  const finish = () => {
    haptic([40, 60, 40]);
    const cycleDone = d === 4 && w === WEEKS_PER_PHASE - 1 && p === phases.length - 1;
    update(s => { s.done[key] = Date.now(); s.timerEnd = null; });
    advance();
    toast(cycleDone ? "Full cycle complete. Restarting at Phase 1 — heavier this time." : "Session logged 💪");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const wrapUp = (
    <Card className="mb-0">
      <div className="font-bold text-[18px]">Wrap up</div>
      <div className="text-[13.5px] text-ink-2 mt-1">{visible.reduce((a, ex) => a + (doc.logs[key]?.[ex.id]?.sets.filter(Boolean).length ?? 0), 0)} sets logged across {visible.length} exercises.</div>
      {CARDIO_DAYS.includes(d) && <CardioRow dayKey={key} />}
      {!doneTs
        ? <Button kind="primary" className="mt-4" onClick={finish}>Finish workout</Button>
        : <Button className="mt-4" onClick={() => { haptic(); advance(); }}>Go to next session →</Button>}
    </Card>
  );

  return (
    <div>
      {doneTs && (
        <div className="mx-3.5 mb-3 text-center px-4 py-7 border border-line rounded-2xl bg-surface">
          <div className="text-[24px] font-extrabold tracking-tight">Session logged ✓</div>
          <p className="text-ink-2 text-[14px] mt-2 mb-0">{DAY_NAMES[d]} day, finished {fmtDate(doneTs)}. Showing up is the whole game.</p>
          <Button className="mt-3.5" onClick={() => { haptic(); advance(); }}>Go to next session →</Button>
        </div>
      )}

      <div className="flex gap-2 px-3.5 mb-3">
        <Pill on={doc.shortMode} onClick={() => update(s => { s.shortMode = !s.shortMode; })}>⏳ Short session</Pill>
        {"wakeLock" in navigator && <Pill on={doc.keepAwake} onClick={() => update(s => { s.keepAwake = !s.keepAwake; })}>☀ Screen on</Pill>}
        <button aria-label={layout === "swipe" ? "switch to list layout" : "switch to swipe layout"} onClick={() => { haptic(); setLayout(layout === "swipe" ? "list" : "swipe"); }}
          className="press min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-line text-ink-2 text-[16px]">{layout === "swipe" ? "☰" : "⇆"}</button>
      </div>

      {layout === "swipe" ? (
        <>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-3.5 pb-2.5" role="tablist" aria-label="Exercises">
            {visible.map((ex, i) => {
              const n = doc.logs[key]?.[ex.id]?.sets.filter(Boolean).length ?? 0;
              const full = n >= ex.s;
              return (
                <button key={ex.id + i} role="tab" aria-selected={page === i} onClick={() => { haptic(); goTo(i); }}
                  className={`press flex-none px-3 min-h-[36px] rounded-full text-[12.5px] font-bold border whitespace-nowrap tnum
                    ${page === i ? "border-accent text-accent bg-accent-soft" : full ? "border-line text-good bg-surface" : "border-line text-ink-2 bg-surface"}`}>
                  {full ? "✓ " : ""}{shortName(exDef(ex.id, doc.customEx).n)} <span className="text-muted font-semibold">{n}/{ex.s}</span>
                </button>
              );
            })}
            <button role="tab" aria-selected={page === visible.length} onClick={() => { haptic(); goTo(visible.length); }}
              className={`press flex-none px-3 min-h-[36px] rounded-full text-[12.5px] font-bold border whitespace-nowrap ${page === visible.length ? "border-accent text-accent bg-accent-soft" : "border-line text-ink-2 bg-surface"}`}>Wrap up</button>
          </div>
          <div ref={pager} className="pager" key={key}>
            {visible.map((ex, i) => <div key={ex.id + ":" + key}><ExerciseCard ex={ex} dayKey={key} index={i} total={visible.length} /></div>)}
            <div>{wrapUp}</div>
          </div>
          <div className="flex justify-center gap-1.5 mt-3" aria-hidden="true">
            {Array.from({ length: pages }, (_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === page ? "w-5 bg-accent" : "w-1.5 bg-line"}`} />)}
          </div>
          {page === 0 && visible.some(ex => doc.logs[key]?.[ex.id]?.sets.some(Boolean)) && (
            <button onClick={jumpToFirstOpen} className="block mx-auto mt-2 text-[12.5px] font-semibold text-muted">Jump to next open exercise →</button>
          )}
        </>
      ) : (
        <div className="px-3.5 flex flex-col gap-3">
          {visible.map((ex, i) => <ExerciseCard key={ex.id + ":" + key} ex={ex} dayKey={key} index={i} total={visible.length} />)}
          {wrapUp}
        </div>
      )}
      {hidden > 0 && <div className="text-[12.5px] text-muted text-center mt-3 px-4">{hidden} optional exercise{hidden > 1 ? "s" : ""} hidden — turn off Short session to see {hidden > 1 ? "them" : "it"}.</div>}
    </div>
  );
}

function shortName(n: string) {
  return n.replace(/\s*\(.*?\)/, "").replace("Barbell ", "BB ").replace("Dumbbell ", "DB ").replace("Chest-Supported ", "").replace("Machine ", "").replace(" — Single Attempts", " singles").replace("Assisted ", "Asst. ");
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button aria-pressed={on} onClick={() => { haptic(); onClick(); }}
    className={`press flex-1 min-h-[44px] px-2 rounded-xl bg-surface border font-bold text-[13px] ${on ? "border-accent text-accent" : "border-line text-ink-2"}`}>{children}</button>;
}

function CardioRow({ dayKey: key }: { dayKey: string }) {
  const doc = useStore(s => s.doc);
  const update = useUpdate();
  const c = doc.logs[key]?.cardio ?? { done: false, min: 22 };
  return (
    <div className="mt-4 pt-3 border-t border-dashed border-line">
      <div className="font-bold">Incline Walk <span className="text-[10.5px] font-bold tracking-[.08em] uppercase px-1.5 py-0.5 rounded-md bg-surface-2 text-accent ml-1">cardio</span></div>
      <div className="text-[13px] text-ink-2 mt-0.5"><b className="text-ink">20–25 min</b> · treadmill at an incline, easy pace — you should be able to hold a conversation.</div>
      <div className="flex items-center gap-3 mt-2.5">
        <button aria-label="mark cardio done" aria-pressed={c.done} onClick={() => { haptic(); update(s => { if (!s.logs[key]) s.logs[key] = {}; s.logs[key].cardio = { ...c, done: !c.done }; }); }}
          className={`press w-[46px] h-[46px] rounded-xl border text-[20px] font-extrabold flex-none ${c.done ? "bg-good border-good text-good-ink" : "bg-surface-2 border-line text-muted"}`}>✓</button>
        <div className="flex-1"><Stepper label="cardio minutes" unit="min" value={c.min} step={1} onChange={min => update(s => { if (!s.logs[key]) s.logs[key] = {}; s.logs[key].cardio = { ...c, min }; })} /></div>
      </div>
    </div>
  );
}

import { Suspense, lazy, useEffect, useState } from "react";
import { useStore, useUpdate } from "@/lib/store";
import { DAY_COLORS, DAY_NAMES, WEEKS_PER_PHASE, dayKey, phasesOf } from "@/lib/program";
import { chime } from "@/lib/audio";
import { haptic } from "@/lib/haptics";
import { applyTheme, getThemePref, watchSystemTheme } from "@/lib/theme";
import { fmtRest } from "@/lib/progression";
import { Skeleton } from "@/components/ui";
import Today from "@/views/Today";
import Program from "@/views/Program";
import Settings from "@/views/Settings";

// Charts (recharts) are ~450 KB; load them only when the Progress tab opens.
const Progress = lazy(() => import("@/views/Progress"));

const TABS = [
  ["today", "Today", <><path d="M12 3v3M12 18v3M3 12h3M18 12h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" fill="none" /></>],
  ["progress", "Progress", <path d="M4 19V10M10 19V4M16 19v-9M21 19H3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />],
  ["program", "Program", <><rect x="4" y="4" width="16" height="16" rx="2.5" stroke="currentColor" strokeWidth="2" fill="none" /><path d="M8 9h8M8 13h8M8 17h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>],
  ["settings", "Settings", <><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" fill="none" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>],
] as const;

export default function App() {
  const tab = useStore(s => s.tab);
  const hydrated = useStore(s => s.hydrated);
  useWakeLock();
  useEffect(() => watchSystemTheme(() => applyTheme(getThemePref())), []);

  return (
    <div className="max-w-[560px] mx-auto min-h-[100dvh] flex flex-col">
      <Header />
      <main className="flex-1 pb-[190px]" style={{ paddingBottom: "calc(150px + env(safe-area-inset-bottom))" }}>
        {!hydrated ? (
          <div className="px-3.5 pt-2"><Skeleton h={48} /><Skeleton h={220} /><Skeleton h={220} /></div>
        ) : tab === "today" ? <Today /> : tab === "progress" ? <Suspense fallback={<div className="px-3.5 pt-2"><Skeleton h={200} /><Skeleton h={120} /></div>}><Progress /></Suspense> : tab === "program" ? <Program /> : <Settings />}
      </main>
      <div className="fixed left-0 right-0 bottom-0 z-40 max-w-[560px] mx-auto flex flex-col">
        <RestTimer />
        <Tabs />
      </div>
      <Toasts />
    </div>
  );
}

function SyncPill() {
  const status = useStore(s => s.status);
  const map: Record<string, [string, string]> = {
    booting: ["…", "text-muted"], synced: ["synced", "text-good"], saving: ["saving", "text-accent"],
    offline: ["offline", "text-bad"], conflict: ["conflict", "text-bad"], error: ["retrying", "text-bad"],
  };
  const [label, cls] = map[status] ?? map.booting;
  return <span className={`text-[10.5px] font-bold uppercase tracking-[.1em] ${cls}`} aria-live="polite">● {label}</span>;
}

function Header() {
  const tab = useStore(s => s.tab);
  const doc = useStore(s => s.doc);
  const hydrated = useStore(s => s.hydrated);
  const titles: Record<string, string> = { progress: "Progress", program: "Program", settings: "Settings" };
  if (tab !== "today" || !hydrated) {
    return (
      <header className="px-4 pt-5 pb-3 safe-t flex items-end justify-between">
        <div>
          <div className="text-[11px] font-bold tracking-[.18em] uppercase text-muted">Exertify</div>
          <h1 className="m-0 text-[30px] font-extrabold tracking-tight leading-[1.1]">{titles[tab] ?? "Today"}</h1>
        </div>
        <SyncPill />
      </header>
    );
  }
  const phases = phasesOf(doc);
  const p = Math.min(doc.ptr.p, phases.length - 1), w = doc.ptr.w, d = doc.ptr.d;
  const doneThisWeek = [0, 1, 2, 3, 4].filter(i => doc.done[dayKey(p, w, i)]).length;
  return (
    <header className="px-4 pt-5 pb-3 safe-t">
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-bold tracking-[.18em] uppercase text-muted">Exertify · 5-day split</div>
        <SyncPill />
      </div>
      <h1 className="m-0 mt-0.5 text-[30px] font-extrabold tracking-tight leading-[1.1] flex items-center gap-2.5" style={{ textWrap: "balance" }}>
        <span className="w-3 h-3 rounded-[3px] flex-none" style={{ background: DAY_COLORS[d] }} />
        {DAY_NAMES[d]} Day
      </h1>
      <div className="text-ink-2 text-[13.5px]">Phase {p + 1} — {phases[p].name} · Week {w + 1} of {WEEKS_PER_PHASE} · Session {d + 1}/5</div>
      <div className="flex gap-1.5 mt-2.5" aria-label={`${doneThisWeek} of 5 sessions done this week`}>
        {[0, 1, 2, 3, 4].map(i => (
          <span key={i} className={`w-[26px] h-1.5 rounded-[3px] ${doc.done[dayKey(p, w, i)] ? "bg-good" : "bg-surface-2"} ${i === d ? "outline outline-[1.5px] outline-accent outline-offset-1" : ""}`} />
        ))}
      </div>
    </header>
  );
}

function Tabs() {
  const tab = useStore(s => s.tab);
  const setTab = useStore(s => s.setTab);
  return (
    <nav className="flex bg-surface border-t border-line safe-b" aria-label="Sections">
      {TABS.map(([id, label, icon]) => (
        <button key={id} onClick={() => { haptic(); setTab(id); window.scrollTo(0, 0); }} aria-current={tab === id ? "page" : undefined}
          className={`flex-1 pt-2.5 pb-3 text-[10px] font-bold tracking-[.03em] uppercase flex flex-col items-center gap-[3px] ${tab === id ? "text-accent" : "text-muted"}`}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="w-[22px] h-[22px]">{icon}</svg>
          {label}
        </button>
      ))}
    </nav>
  );
}

/** Rest timer: anchored to the wall clock and stored in the document, so locking the
 *  phone or switching apps never loses it — on return it shows true remaining time. */
function RestTimer() {
  const timerEnd = useStore(s => s.doc.timerEnd);
  const update = useUpdate();
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!timerEnd) return;
    const tick = () => {
      const ms = timerEnd - Date.now();
      if (ms <= 0) {
        update(d => { d.timerEnd = null; });
        // Only chime if it expired while we were actually running (not stale from a frozen tab).
        if (!document.hidden && ms > -2500) { chime(); haptic([200, 100, 200]); }
        return;
      }
      setLeft(Math.ceil(ms / 1000));
    };
    tick();
    const i = setInterval(tick, 250);
    return () => clearInterval(i);
  }, [timerEnd, update]);
  if (!timerEnd) return null;
  return (
    <div role="timer" className="bg-surface-2 border-t-2 border-accent px-4 py-3 flex items-center gap-3.5">
      <div>
        <div className="text-[11px] text-muted uppercase tracking-[.12em] font-bold">Rest</div>
        <div className="text-[34px] font-extrabold tnum tracking-tight text-accent leading-none min-w-[96px]">{fmtRest(Math.max(0, left))}</div>
      </div>
      <div className="flex-1" />
      <button onClick={() => { haptic(); update(d => { if (d.timerEnd) d.timerEnd += 30000; }); }} className="press px-3.5 py-2.5 rounded-lg bg-surface border border-line font-bold text-[14px] min-h-[44px]">+30s</button>
      <button onClick={() => { haptic(); update(d => { d.timerEnd = null; }); }} className="press px-3.5 py-2.5 rounded-lg bg-surface border border-line font-bold text-[14px] min-h-[44px]">Done</button>
    </div>
  );
}

function Toasts() {
  const toasts = useStore(s => s.toasts);
  return (
    <div className="fixed left-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: "calc(150px + env(safe-area-inset-bottom))", transform: "translateX(-50%)" }} aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={`rounded-full px-4.5 py-2.5 font-bold text-[14px] whitespace-nowrap ${t.kind === "pr" ? "bg-accent text-accent-ink" : "bg-ink text-bg"}`}
          style={{ animation: "toast-in .2s ease", transform: "none", boxShadow: "var(--shadow)" }}>{t.msg}</div>
      ))}
    </div>
  );
}

function useWakeLock() {
  const keepAwake = useStore(s => s.doc.keepAwake);
  const update = useUpdate();
  const toast = useStore(s => s.toast);
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const apply = async () => {
      if (keepAwake && !document.hidden) {
        try { lock = await navigator.wakeLock.request("screen"); }
        catch { update(d => { d.keepAwake = false; }); toast("Couldn't keep the screen on"); }
      } else if (lock) { try { await lock.release(); } catch { /* ignore */ } lock = null; }
    };
    apply();
    const onVis = () => { if (!document.hidden) apply(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); if (lock) lock.release().catch(() => {}); };
  }, [keepAwake, update, toast]);
}

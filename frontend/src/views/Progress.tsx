import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "@/lib/store";
import { exDef, findSlot, phasesOf } from "@/lib/program";
import { bestSet, epley, exHistory, fmtDate, fmtSet, isoWeek, weeklyVolume } from "@/lib/progression";
import type { Track } from "@/lib/types";
import { Card, SectionTitle } from "@/components/ui";

const tooltipStyle = { background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 8, color: "var(--ink)", fontSize: 12.5, padding: "6px 9px" };

export default function Progress() {
  const doc = useStore(s => s.doc);
  const phases = phasesOf(doc);
  const trackOf = (id: string): Track | null => findSlot(phases, id)?.t ?? null;

  /* consistency + volume */
  const weeks = useMemo(() => weeklyVolume(doc, trackOf).slice(-10), [doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const thisWk = doc.done ? Object.values(doc.done).filter(ts => isoWeek(ts) === isoWeek(Date.now())).length : 0;

  /* PRs */
  const loggedIds = useMemo(() => Object.keys({ ...Object.fromEntries(Object.keys(doc.customEx ?? {}).map(k => [k, 1])), ...Object.fromEntries(Object.entries(doc.logs).flatMap(([, day]) => Object.keys(day).map(k => [k, 1]))) })
    .filter(id => id !== "cardio" && exHistory(doc, id).length), [doc]);
  const keyLifts = ["bench", "inclineBB", "squat", "deadlift", "trapDL", "hack", "dips", "dipsW", "asPullup"];
  const prIds = [...keyLifts.filter(id => loggedIds.includes(id)), ...loggedIds.filter(id => !keyLifts.includes(id))];

  /* exercise history */
  const [selRaw, setSel] = useState<string>("");
  const sel = loggedIds.includes(selRaw) ? selRaw : prIds[0] ?? "";
  const selSlot = sel ? findSlot(phases, sel) : null;
  const selTrack: Track = selSlot?.t ?? "w";
  const hist = sel ? exHistory(doc, sel) : [];
  const pts = hist.map(h => ({ ts: h.ts, date: fmtDate(h.ts), v: selTrack === "bw" ? Math.max(...h.sets.map(x => x.r)) : selTrack === "w" ? Math.max(...h.sets.map(x => epley(x.w, x.r))) : selTrack === "as" ? Math.min(...h.sets.map(x => x.w)) : Math.max(...h.sets.map(x => x.w)), sets: h.sets.map(s => fmtSet(s, selTrack)).join("  ") }));
  const unit = selTrack === "ng" ? "sec" : selTrack === "as" ? "lb assist" : selTrack === "bw" ? "reps" : "lb e1RM";
  const bestIdx = pts.length ? pts.reduce((bi, p, i) => (selTrack === "as" ? p.v < pts[bi].v : p.v > pts[bi].v) ? i : bi, 0) : -1;

  /* pull-up journey */
  const asH = exHistory(doc, "asPullup");
  const firstAssist = asH.length ? Math.max(...asH[0].sets.map(s => s.w)) : null;
  const nowAssist = asH.length ? Math.min(...asH[asH.length - 1].sets.map(s => s.w)) : null;
  const negH = exHistory(doc, "pullupNeg");
  const bestNeg = negH.length ? Math.max(...negH.flatMap(h => h.sets.map(s => s.w))) : 0;

  return (
    <div className="px-3.5">
      <SectionTitle>Consistency</SectionTitle>
      <Card>
        {!weeks.length ? <div className="text-ink-2 text-[14px]">Finish your first workout and your weekly streak shows up here.</div> : (
          <>
            <div className="flex items-baseline gap-2"><span className="text-[26px] font-extrabold tnum">{thisWk} / 5</span><span className="text-[12px] text-muted font-semibold uppercase tracking-[.04em]">sessions this week</span></div>
            <div className="h-[110px] mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeks} margin={{ top: 6, right: 4, left: -28, bottom: 0 }} barCategoryGap="30%">
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                  <XAxis dataKey="week" tickFormatter={w => "W" + w.slice(-2)} tick={{ fontSize: 10, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 5]} ticks={[0, 5]} tick={{ fontSize: 10, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "var(--accent-soft)" }} contentStyle={tooltipStyle} formatter={(v) => [`${v} sessions`, ""]} labelFormatter={l => "Week " + String(l).slice(-2)} />
                  <Bar dataKey="sessions" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="text-[11px] text-muted mt-1">Sessions per week, last {weeks.length} weeks · target 5</div>
            {weeks.some(w => w.volume > 0) && (
              <>
                <div className="h-[110px] mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weeks} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                      <XAxis dataKey="week" tickFormatter={w => "W" + w.slice(-2)} tick={{ fontSize: 10, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={v => v >= 1000 ? Math.round(v / 1000) + "k" : String(v)} tick={{ fontSize: 10, fill: "var(--muted)" }} axisLine={false} tickLine={false} width={40} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${Number(v).toLocaleString()} lb`, "volume"]} labelFormatter={l => "Week " + String(l).slice(-2)} />
                      <Line type="monotone" dataKey="volume" stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 3, fill: "var(--chart-1)", strokeWidth: 0 }} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="text-[11px] text-muted mt-1">Weekly volume · weight × reps on weighted lifts</div>
              </>
            )}
          </>
        )}
      </Card>

      <SectionTitle>Personal Records</SectionTitle>
      {!prIds.length ? <Card><div className="text-ink-2 text-[14px]">PRs appear after your first logged sessions.</div></Card> : (
        <div className="grid grid-cols-2 gap-2.5">
          {prIds.slice(0, 8).map(id => {
            const t = trackOf(id) ?? "w";
            const b = bestSet(doc, id, t); if (!b) return null;
            const recent = Date.now() - b.ts < 8 * 86400000;
            let val: string, d: string;
            if (t === "as") { val = `${b.w} lb`; d = "lightest assistance"; }
            else if (t === "bw") { val = b.r + (b.w ? ` × +${b.w} lb` : " reps"); d = "best set"; }
            else if (t === "ng") { val = `${b.w}s`; d = "slowest lower"; }
            else { val = `${b.w} lb`; d = `× ${b.r} · est 1RM ${epley(b.w, b.r)} lb`; }
            return (
              <div key={id} className="bg-surface border border-line rounded-xl p-3 relative">
                {recent && <span className="absolute top-2 right-2 text-[9.5px] font-extrabold uppercase tracking-[.08em] bg-accent text-accent-ink px-1.5 py-0.5 rounded">new</span>}
                <div className="text-[11.5px] text-muted font-semibold uppercase tracking-[.04em] pr-8 leading-tight line-clamp-2">{exDef(id, doc.customEx).n}</div>
                <div className="text-[22px] font-extrabold tnum tracking-tight mt-0.5">{val}</div>
                <div className="text-[12px] text-ink-2 tnum">{d} · {fmtDate(b.ts)}</div>
              </div>
            );
          })}
        </div>
      )}

      <SectionTitle>Exercise History</SectionTitle>
      <Card>
        {!loggedIds.length ? <div className="text-ink-2 text-[14px]">Charts appear once an exercise has logged sessions.</div> : (
          <>
            <select aria-label="choose exercise" value={sel} onChange={e => setSel(e.target.value)} className="w-full px-3 py-3 font-semibold">
              {prIds.map(id => <option key={id} value={id}>{exDef(id, doc.customEx).n}</option>)}
            </select>
            <div className="h-[200px] mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={pts} margin={{ top: 16, right: 16, left: -14, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--muted)" }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--muted)" }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v, _n, item) => [`${v} ${unit}`, (item?.payload as { sets?: string })?.sets ?? ""]} />
                  <Line type="monotone" dataKey="v" stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 4, fill: "var(--surface)", stroke: "var(--chart-1)", strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />
                  {bestIdx >= 0 && pts.length > 1 && <ReferenceDot x={pts[bestIdx].date} y={pts[bestIdx].v} r={6} fill="var(--accent)" stroke="none" label={{ value: "PR", position: "top", fontSize: 10, fill: "var(--accent)", fontWeight: 700 }} />}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="text-[11px] text-muted mt-1 mb-2.5">
              {selTrack === "bw" ? "Best-set reps" : selTrack === "as" ? "Assistance weight (lower is stronger)" : selTrack === "ng" ? "Slowest lower, seconds" : "Estimated 1RM per session — weight × (1 + reps/30), so progress compares across rep ranges"} · tap a point for the sets
            </div>
            <table className="w-full border-collapse text-[13px] tnum">
              <thead><tr><th className="text-left text-muted text-[11px] uppercase tracking-[.06em] py-1.5 px-1 border-b border-line">Date</th><th className="text-left text-muted text-[11px] uppercase tracking-[.06em] py-1.5 px-1 border-b border-line">Sets</th></tr></thead>
              <tbody>{pts.slice(-8).reverse().map((p, i) => <tr key={i}><td className="py-1.5 px-1 border-b border-line">{p.date}</td><td className="py-1.5 px-1 border-b border-line text-ink-2">{p.sets}</td></tr>)}</tbody>
            </table>
          </>
        )}
      </Card>

      <SectionTitle>Pull-Up Journey</SectionTitle>
      <Card>
        <Milestone hit={asH.length > 0}>{"Assisted pull-ups started" + (firstAssist != null ? ` — began at ${firstAssist} lb assist` : "")}</Milestone>
        <Milestone hit={nowAssist != null && firstAssist != null && nowAssist < firstAssist}>{nowAssist != null && firstAssist != null && nowAssist < firstAssist ? `Assistance down to ${nowAssist} lb (from ${firstAssist})` : "Drop assistance 10 lb at a time"}</Milestone>
        <Milestone hit={bestNeg >= 8}>{bestNeg ? `Slowest negative: ${bestNeg}s (goal: 8s+)` : "Build negatives to 8-second lowers"}</Milestone>
        <Milestone hit={nowAssist != null && nowAssist <= 20}>Assistance under 20 lb — almost there</Milestone>
        <Milestone hit={!!doc.firstPullup}>{doc.firstPullup ? `FIRST STRICT PULL-UP — ${fmtDate(doc.firstPullup)} 🎉` : "First strict pull-up"}</Milestone>
      </Card>

      {doc.bw.length > 1 && (
        <>
          <SectionTitle>Bodyweight</SectionTitle>
          <Card>
            <div className="h-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={doc.bw.map(b => ({ date: fmtDate(b.ts), lb: b.lb }))} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--muted)" }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--muted)" }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} lb`, ""]} />
                  <Line type="monotone" dataKey="lb" stroke="var(--chart-2)" strokeWidth={2} dot={{ r: 3, fill: "var(--chart-2)", strokeWidth: 0 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function Milestone({ hit, children }: { hit: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex items-center gap-2.5 py-2 border-b border-dashed border-line last:border-0 text-[14px] ${hit ? "text-ink" : "text-ink-2"}`}>
      <span className={`w-2.5 h-2.5 rounded-full flex-none border-[1.5px] ${hit ? "bg-good border-good" : "bg-surface-2 border-muted"}`} />{children}
    </div>
  );
}

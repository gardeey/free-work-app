import { useEffect, useRef, useState, type ReactNode } from "react";
import { haptic } from "@/lib/haptics";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-surface border border-line rounded-2xl p-4 ${className}`}>{children}</div>;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-end justify-between mt-6 mb-2.5 px-0.5">
      <h2 className="text-[12px] font-bold tracking-[.16em] uppercase text-muted m-0">{children}</h2>
      {right}
    </div>
  );
}

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "accent" | "good" }) {
  const c = tone === "accent" ? "text-accent" : tone === "good" ? "text-good" : "text-ink-2";
  return <span className={`text-[10.5px] font-bold tracking-[.08em] uppercase px-1.5 py-0.5 rounded-md bg-surface-2 ${c} whitespace-nowrap`}>{children}</span>;
}

export function Button({ children, onClick, kind = "ghost", className = "", disabled, ariaLabel, type = "button" }:
  { children: ReactNode; onClick?: () => void; kind?: "primary" | "ghost" | "danger" | "chip"; className?: string; disabled?: boolean; ariaLabel?: string; type?: "button" | "submit" }) {
  const base = "press rounded-xl font-bold min-h-[44px] px-4";
  const k = kind === "primary" ? "bg-accent text-accent-ink text-[16px] py-3.5 w-full"
    : kind === "danger" ? "bg-surface border border-line text-bad w-full py-3"
    : kind === "chip" ? "bg-surface-2 border border-line text-ink-2 text-[13px] min-h-[36px] px-3"
    : "bg-surface border border-line text-ink-2 w-full py-3";
  return <button type={type} aria-label={ariaLabel} disabled={disabled} onClick={() => { haptic(); onClick?.(); }} className={`${base} ${k} ${className}`}>{children}</button>;
}

/** Numeric stepper with tap-to-type. Big targets, 16px input so iOS never zooms. */
export function Stepper({ value, onChange, step, unit, min = 0, locked, label }:
  { value: number; onChange: (v: number) => void; step: number; unit: string; min?: number; locked?: boolean; label: string }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (editing) { ref.current?.focus(); ref.current?.select(); } }, [editing]);
  const commit = () => {
    const n = parseFloat(text.replace(",", "."));
    if (Number.isFinite(n)) onChange(Math.max(min, Math.round(n * 4) / 4));
    setEditing(false);
  };
  const bump = (d: number) => { if (locked) return; haptic(); onChange(Math.max(min, Math.round((value + d) * 4) / 4)); };
  return (
    <div className={`grid grid-cols-[40px_1fr_40px] items-stretch bg-surface-2 border border-line rounded-xl overflow-hidden ${locked ? "opacity-55 pointer-events-none" : ""}`}>
      <button type="button" aria-label={`decrease ${label}`} onClick={() => bump(-step)} className="text-[22px] text-ink-2 active:bg-line min-h-[46px] leading-none">−</button>
      {editing ? (
        <input ref={ref} inputMode="decimal" enterKeyHint="done" value={text} aria-label={label}
          onChange={e => setText(e.target.value)} onBlur={commit}
          onKeyDown={e => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false); }}
          className="text-center font-bold text-[16px] tnum bg-transparent border-0 rounded-none p-0 min-w-0 w-full" />
      ) : (
        <button type="button" onClick={() => { if (locked) return; setText(String(value)); setEditing(true); }}
          aria-label={`${label}: ${value} ${unit}, tap to type`}
          className="text-center font-bold text-[17px] tnum leading-tight self-center flex flex-col items-center min-w-0">
          <span>{value}</span>
          <span className="text-[10px] font-semibold text-muted tracking-[.05em] leading-none">{unit}</span>
        </button>
      )}
      <button type="button" aria-label={`increase ${label}`} onClick={() => bump(step)} className="text-[22px] text-ink-2 active:bg-line min-h-[46px] leading-none">+</button>
    </div>
  );
}

/** Bottom sheet. Closes on backdrop tap or Escape; body scroll locked while open. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/55" style={{ animation: "fade .18s ease" }} onClick={onClose} />
      <div className="absolute left-0 right-0 bottom-0 mx-auto max-w-[560px] bg-surface border-t border-line rounded-t-3xl max-h-[88dvh] flex flex-col"
        style={{ animation: "sheet-up .22s cubic-bezier(.2,.8,.2,1)", boxShadow: "var(--shadow)" }}>
        <div className="w-10 h-1.5 rounded-full bg-line mx-auto mt-2.5" />
        {title && <div className="px-5 pt-3 pb-1 text-[17px] font-extrabold tracking-tight flex items-center justify-between">{title}
          <button onClick={onClose} aria-label="close" className="text-muted text-[22px] leading-none px-2 py-1">×</button></div>}
        <div className="overflow-y-auto px-5 pb-5 safe-b" style={{ overscrollBehavior: "contain" }}>{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block mb-3"><span className="block text-[12px] font-bold text-muted uppercase tracking-[.08em] mb-1">{label}</span>{children}</label>;
}

export const inputCls = "w-full px-3 py-2.5 rounded-xl";

export function Skeleton({ h = 90 }: { h?: number }) {
  return <div className="skeleton mb-3" style={{ height: h }} />;
}

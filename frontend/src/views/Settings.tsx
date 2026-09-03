import { useEffect, useState } from "react";
import { useStore, useUpdate, freshDoc, normalize } from "@/lib/store";
import { adoptServer, importBackup } from "@/lib/sync";
import { fmtDate } from "@/lib/progression";
import { getThemePref, setThemePref, type ThemePref } from "@/lib/theme";
import { haptic } from "@/lib/haptics";
import { Button, Card, SectionTitle, inputCls } from "@/components/ui";

interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void> }
let deferredInstall: BeforeInstallPromptEvent | null = null;
if (typeof window !== "undefined") window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e as BeforeInstallPromptEvent; });

export default function Settings() {
  const doc = useStore(s => s.doc);
  const rev = useStore(s => s.rev);
  const status = useStore(s => s.status);
  const update = useUpdate();
  const toast = useStore(s => s.toast);
  const [theme, setTheme] = useState<ThemePref>(getThemePref);
  const [bwText, setBwText] = useState("");
  const [io, setIo] = useState("");
  const [busy, setBusy] = useState(false);
  const last = doc.bw[doc.bw.length - 1];
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const [canInstall, setCanInstall] = useState(!!deferredInstall);
  useEffect(() => { const h = () => setCanInstall(true); window.addEventListener("beforeinstallprompt", h); return () => window.removeEventListener("beforeinstallprompt", h); }, []);

  const exportBackup = async () => {
    const data = JSON.stringify(doc);
    setIo(data);
    const fname = `exertify-backup-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      const file = new File([data], fname, { type: "application/json" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "Exertify backup" }); toast("Backup shared"); return; }
    } catch { /* user cancelled or unsupported → fall through */ }
    try { await navigator.clipboard.writeText(data); toast("Backup copied to clipboard"); }
    catch {
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" })); a.download = fname;
      document.body.append(a); a.click(); a.remove(); toast("Backup downloaded");
    }
  };
  const restore = async () => {
    let s: unknown;
    try { s = JSON.parse(io); } catch { toast("That doesn't look like a valid backup"); return; }
    const o = s as { v?: number; ptr?: unknown; logs?: unknown };
    if (!o || o.v !== 1 || !o.ptr || !o.logs) { toast("That doesn't look like a valid backup"); return; }
    if (!confirm("Replace everything on the server with this backup?")) return;
    setBusy(true);
    const where = await importBackup(normalize(s));
    setBusy(false);
    toast(where === "server" ? "Backup imported to server" : "Restored locally — will sync when online");
  };

  return (
    <div className="px-3.5">
      <SectionTitle>Appearance</SectionTitle>
      <Card>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="theme">
          {(["system", "light", "dark"] as ThemePref[]).map(t => (
            <button key={t} role="radio" aria-checked={theme === t} onClick={() => { haptic(); setTheme(t); setThemePref(t); }}
              className={`press min-h-[44px] rounded-xl border font-bold text-[13.5px] capitalize ${theme === t ? "bg-accent text-accent-ink border-accent" : "bg-surface-2 border-line text-ink-2"}`}>{t}</button>
          ))}
        </div>
      </Card>

      <SectionTitle>Bodyweight</SectionTitle>
      <Card>
        <div className="text-[11.5px] text-muted font-semibold uppercase tracking-[.04em]">Current</div>
        <div className="text-[22px] font-extrabold tnum">{last ? `${last.lb} lb` : "—"}</div>
        {last && <div className="text-[12px] text-ink-2">logged {fmtDate(last.ts)}</div>}
        <form className="flex gap-2 mt-2" onSubmit={e => {
          e.preventDefault();
          const n = parseFloat(bwText);
          if (!n) { toast("Enter a weight first"); return; }
          haptic(); update(d => { d.bw.push({ ts: Date.now(), lb: n }); }); setBwText(""); toast("Bodyweight logged");
        }}>
          <input inputMode="decimal" placeholder="lb" aria-label="bodyweight in lb" value={bwText} onChange={e => setBwText(e.target.value)} className={`${inputCls} flex-1`} />
          <button type="submit" className="press px-5 rounded-xl bg-accent text-accent-ink font-bold min-h-[44px]">Log</button>
        </form>
        {doc.bw.length > 1 && <div className="text-[12.5px] text-ink-2 mt-2.5 tnum">{doc.bw.slice(-6).reverse().map(b => `${fmtDate(b.ts)} · ${b.lb} lb`).join("   ")}</div>}
      </Card>

      <SectionTitle>Sync</SectionTitle>
      <Card>
        <div className="text-[13.5px] text-ink-2">Your data lives on the home server (MariaDB) and is cached in this browser. Status: <b className="text-ink">{status}</b> · server revision <b className="text-ink tnum">{rev}</b>.</div>
        <Button className="mt-3" onClick={async () => { try { await adoptServer(); toast("Refreshed from server"); } catch { toast("Server unreachable"); } }}>Refresh from server</Button>
      </Card>

      {!standalone && (
        <>
          <SectionTitle>Install</SectionTitle>
          <Card>
            {canInstall ? <Button kind="primary" onClick={async () => { await deferredInstall?.prompt(); }}>Install app</Button>
              : <div className="text-[13.5px] text-ink-2">{isIOS ? <>In Safari tap <b className="text-ink">Share</b> → <b className="text-ink">Add to Home Screen</b> for full-screen, offline-capable access.</> : "Use your browser's Install / Add to Home Screen option for full-screen access."}</div>}
          </Card>
        </>
      )}

      <SectionTitle>Backup</SectionTitle>
      <Card>
        <div className="text-[13.5px] text-ink-2">The nightly server dump is the real backup. This is a manual second copy — restoring imports into the server.</div>
        <Button className="mt-3" onClick={exportBackup}>Export backup</Button>
        <textarea value={io} onChange={e => setIo(e.target.value)} placeholder="Paste a backup here to restore…" aria-label="backup data" className="w-full h-[110px] px-2.5 py-2 text-[12px] mt-2 font-mono" />
        <Button className="mt-2" disabled={busy} onClick={restore}>Restore from pasted backup</Button>
      </Card>

      <SectionTitle>Danger Zone</SectionTitle>
      <Card>
        <Button kind="danger" onClick={() => {
          if (confirm("Erase ALL logged workouts and history? This cannot be undone.")) {
            const fresh = freshDoc();
            useStore.getState().replace(fresh, rev);
            toast("Fresh start");
          }
        }}>Reset everything</Button>
      </Card>
      <div className="text-[11px] text-muted mt-4 text-center">Exertify v2 · {new Date(doc.created).getFullYear()}</div>
    </div>
  );
}

import { create } from "zustand";
import { produce } from "immer";
import type { Doc } from "./types";

export type Tab = "today" | "progress" | "program" | "settings";
export type SyncStatus = "booting" | "synced" | "saving" | "offline" | "conflict" | "error";

export const CACHE_KEY = "ppl-tracker-v1";   // same key the v1 app used, so its cache carries over
export const DIRTY_KEY = "ppl-tracker-dirty";
export const REV_KEY = "ppl-tracker-rev";

export function freshDoc(): Doc {
  return { v: 1, ptr: { p: 0, w: 0, d: 0 }, logs: {}, done: {}, bw: [], notes: {},
           firstPullup: null, created: Date.now(), shortMode: false, keepAwake: false, timerEnd: null };
}

/** Coerce whatever came from the server or cache into a well-formed v1 document. */
export function normalize(raw: unknown): Doc {
  const s = (raw && typeof raw === "object" ? raw : {}) as Partial<Doc>;
  const d = freshDoc();
  return {
    ...d,
    ...s,
    v: 1,
    ptr: s.ptr && typeof s.ptr === "object" ? { p: s.ptr.p | 0, w: s.ptr.w | 0, d: s.ptr.d | 0 } : d.ptr,
    logs: s.logs && typeof s.logs === "object" ? s.logs : {},
    done: s.done && typeof s.done === "object" ? s.done : {},
    bw: Array.isArray(s.bw) ? s.bw : [],
    notes: s.notes && typeof s.notes === "object" ? s.notes : {},
    firstPullup: s.firstPullup ?? null,
    created: s.created ?? d.created,
    shortMode: !!s.shortMode,
    keepAwake: !!s.keepAwake,
    timerEnd: typeof s.timerEnd === "number" ? s.timerEnd : null,
  };
}

export interface Toast { id: number; msg: string; kind?: "info" | "pr" }

interface Store {
  doc: Doc;
  rev: number;
  hydrated: boolean;        // we have *some* document to show (cache or server)
  status: SyncStatus;
  tab: Tab;
  toasts: Toast[];
  /** Mutate the document. Every user edit goes through here; sync.ts observes it. */
  update: (fn: (d: Doc) => void) => void;
  /** Replace the document wholesale (server adoption, import, reset). */
  replace: (doc: Doc, rev: number) => void;
  setRev: (rev: number) => void;
  setStatus: (s: SyncStatus) => void;
  setHydrated: (h: boolean) => void;
  setTab: (t: Tab) => void;
  toast: (msg: string, kind?: Toast["kind"]) => void;
  dismissToast: (id: number) => void;
}

let toastSeq = 0;

export const useStore = create<Store>((set) => ({
  doc: freshDoc(),
  rev: 0,
  hydrated: false,
  status: "booting",
  tab: "today",
  toasts: [],
  update: (fn) => set((s) => ({ doc: produce(s.doc, fn) })),
  replace: (doc, rev) => set({ doc, rev }),
  setRev: (rev) => set({ rev }),
  setStatus: (status) => set({ status }),
  setHydrated: (hydrated) => set({ hydrated }),
  setTab: (tab) => set({ tab }),
  toast: (msg, kind) => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, msg, kind }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter(t => t.id !== id) })), kind === "pr" ? 3500 : 2200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter(t => t.id !== id) })),
}));

/** Convenience selectors */
export const useDoc = () => useStore(s => s.doc);
export const useUpdate = () => useStore(s => s.update);
export const useToast = () => useStore(s => s.toast);

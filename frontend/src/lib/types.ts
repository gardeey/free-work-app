/** Track type: how a set's `w` value is interpreted.
 *  w  = weight lifted (lb)        bw = bodyweight reps, w is added lb
 *  as = assisted, w is lb of help ng = negatives, w is seconds per lower */
export type Track = "w" | "bw" | "as" | "ng";

/** Exercise slot inside a program day. Mirrors the legacy e() struct. */
export interface Slot {
  id: string;
  s: number;            // sets
  r: [number, number];  // rep range lo..hi
  rest: number;         // seconds
  inc: number;          // suggested jump when the top of the range is hit on all sets
  start: number;        // first-session suggestion
  t: Track;
  o: boolean;           // optional (hidden in Short session mode)
}

export interface Phase { name: string; days: Slot[][] }

export interface ExDef { n: string; subs: string[]; cue: string }

export interface SetEntry { w: number; r: number }

export interface ExLog { sets: (SetEntry | null | undefined)[]; swap: number; ts: number }

export interface Cardio { done: boolean; min: number }

/** One logged day: exercise id → log, plus an optional cardio entry. */
export type DayLog = { [exId: string]: ExLog | undefined } & { cardio?: Cardio };

export interface Ptr { p: number; w: number; d: number }

/** The v1 state document. This is exactly what GET/PUT /api/state carries;
 *  the server decomposes logs/done/bw/notes into tables and round-trips every
 *  other key through its app_state key/value table untouched. */
export interface Doc {
  v: 1;
  ptr: Ptr;
  logs: { [dayKey: string]: DayLog };
  done: { [dayKey: string]: number };
  bw: { ts: number; lb: number }[];
  notes: { [exId: string]: string };
  firstPullup: number | null;
  created: number;
  shortMode: boolean;
  keepAwake: boolean;
  timerEnd: number | null;
  /** Custom program (v2 frontend). Absent = built-in default. */
  program?: Phase[];
  /** User-created exercises (v2 frontend). */
  customEx?: { [exId: string]: ExDef };
}

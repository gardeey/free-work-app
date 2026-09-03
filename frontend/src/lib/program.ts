import type { ExDef, Phase, Slot, Track, Doc } from "./types";

export const DAY_NAMES = ["Push", "Pull", "Legs", "Upper", "Lower"] as const;
export const DAY_COLORS = ["var(--push)", "var(--pull)", "var(--legs)", "var(--upper)", "var(--lower)"];
export const CARDIO_DAYS = [2, 3]; // Legs + Upper
export const WEEKS_PER_PHASE = 4;

export const EX: Record<string, ExDef> = {
  bench:       { n: "Barbell Bench Press", subs: ["Dumbbell Bench Press", "Machine Chest Press"], cue: "Bar to chest, press smooth. Keep 1–2 reps in the tank." },
  inclineBB:   { n: "Incline Barbell Press", subs: ["Incline Dumbbell Press", "Incline Machine Press"], cue: "~30–45° incline, grip just outside shoulders." },
  inclineDB:   { n: "Incline Dumbbell Press", subs: ["Incline Barbell Press", "Incline Machine Press"], cue: "Elbows ~45° from your sides, full stretch at the bottom." },
  machChest:   { n: "Machine Chest Press", subs: ["Dumbbell Bench Press", "Barbell Bench Press"], cue: "Set the seat so handles line up with mid-chest." },
  dbShoulder:  { n: "Seated Dumbbell Shoulder Press", subs: ["Machine Shoulder Press", "Standing Barbell Press"], cue: "Press up and slightly back; don't flare your ribs." },
  machShoulder:{ n: "Machine Shoulder Press", subs: ["Seated Dumbbell Shoulder Press", "Standing Barbell Press"], cue: "Smooth reps, full lockout, control the way down." },
  dips:        { n: "Dips", subs: ["Assisted Dip Machine", "Bench Dips"], cue: "Slight forward lean, shoulder-depth bottom. Own every rep." },
  dipsW:       { n: "Weighted Dips", subs: ["Dips (bodyweight)", "Assisted Dip Machine"], cue: "Add lb with a belt or a dumbbell between your knees. +lb = added weight." },
  pecdeck:     { n: "Pec-Deck Flye", subs: ["Cable Flye", "Dumbbell Flye"], cue: "Big stretch at the back, squeeze arms together." },
  latRaiseDB:  { n: "Dumbbell Lateral Raise", subs: ["Cable Lateral Raise", "Machine Lateral Raise"], cue: "Lead with your elbows, stop at shoulder height." },
  latRaiseC:   { n: "Cable Lateral Raise", subs: ["Dumbbell Lateral Raise", "Machine Lateral Raise"], cue: "Cable at hip height, raise out and slightly forward." },
  pressdown:   { n: "Rope Triceps Pressdown", subs: ["Overhead Cable Triceps Extension", "Dumbbell Skullcrusher"], cue: "Elbows pinned to your sides, full lockout." },
  ohTri:       { n: "Overhead Cable Triceps Extension", subs: ["Rope Triceps Pressdown", "Dumbbell Skullcrusher"], cue: "Face away from the stack, big stretch behind your head." },
  skull:       { n: "EZ-Bar Skullcrusher", subs: ["Rope Triceps Pressdown", "Overhead Cable Triceps Extension"], cue: "Lower to just behind your head, elbows steady." },
  pushup:      { n: "Push-Up AMRAP", subs: ["Knee Push-Ups", "Hands-Elevated Push-Ups"], cue: "One all-out set, smooth tempo, full range. Log the reps." },
  asPullup:    { n: "Assisted Pull-Up (Machine)", subs: ["Band-Assisted Pull-Up", "Lat Pulldown"], cue: "Full hang at the bottom, chin over the bar. lb = assistance." },
  pullupNeg:   { n: "Pull-Up Negatives", subs: ["Machine Negatives", "Jump + Slow Lower"], cue: "Jump or step to the top, lower yourself as slowly as you can. Log seconds per lower." },
  pullupTry:   { n: "Pull-Up — Single Attempts", subs: ["Lightest-Assist Single", "8-sec Negative"], cue: "Rest fully between attempts. Log reps 1 if you got it, 0 if not yet — either way it counts." },
  pulldown:    { n: "Lat Pulldown", subs: ["Machine Pulldown", "Neutral-Grip Pulldown"], cue: "Pull to your collarbone, elbows down and back." },
  machRow:     { n: "Chest-Supported Machine Row", subs: ["Seated Cable Row", "One-Arm Dumbbell Row"], cue: "Chest stays on the pad, squeeze your shoulder blades." },
  tbarRow:     { n: "Chest-Supported T-Bar Row", subs: ["Barbell Row", "Chest-Supported Machine Row"], cue: "Drive elbows back, no bouncing off the pad." },
  bbRow:       { n: "Barbell Row", subs: ["Chest-Supported T-Bar Row", "Chest-Supported Machine Row"], cue: "Hinge to ~45°, pull to your lower ribs, flat back." },
  cableRow:    { n: "Seated Cable Row", subs: ["Chest-Supported Machine Row", "One-Arm Dumbbell Row"], cue: "Sit tall, pull to your belly button." },
  dbRow:       { n: "One-Arm Dumbbell Row", subs: ["Chest-Supported Machine Row", "Seated Cable Row"], cue: "Reps are per arm. Brace on the bench, pull to your hip." },
  facepull:    { n: "Face Pull", subs: ["Reverse Pec-Deck", "Rear-Delt Dumbbell Flye"], cue: "Pull the rope to your forehead, thumbs back." },
  ezCurl:      { n: "EZ-Bar Curl", subs: ["Dumbbell Curl", "Cable Curl"], cue: "Elbows at your sides, minimal swing." },
  dbCurl:      { n: "Dumbbell Curl", subs: ["EZ-Bar Curl", "Cable Curl"], cue: "lb = per dumbbell. Full stretch at the bottom." },
  cableCurl:   { n: "Cable Curl", subs: ["EZ-Bar Curl", "Dumbbell Curl"], cue: "Constant tension — don't rest at the bottom." },
  hammer:      { n: "Dumbbell Hammer Curl", subs: ["Rope Hammer Curl", "Dumbbell Curl"], cue: "lb = per dumbbell. Palms facing each other." },
  squat:       { n: "Barbell Back Squat", subs: ["Hack Squat", "Leg Press"], cue: "Sit back and down, upper back tight to the bar." },
  hack:        { n: "Hack Squat", subs: ["Leg Press", "Barbell Back Squat"], cue: "Feet mid-platform, control the bottom." },
  rdl:         { n: "Romanian Deadlift", subs: ["Dumbbell RDL", "Back Extension"], cue: "Push hips back, soft knees, flat back, feel the hamstrings." },
  dbRdl:       { n: "Dumbbell RDL", subs: ["Romanian Deadlift", "Back Extension"], cue: "lb = per dumbbell. Hips back, dumbbells slide down your thighs." },
  deadlift:    { n: "Deadlift", subs: ["Trap Bar Deadlift", "Barbell Hip Thrust"], cue: "Brace hard, chest tall, pull the slack out before you lift." },
  trapDL:      { n: "Trap Bar Deadlift", subs: ["Deadlift", "Barbell Hip Thrust"], cue: "Stand tall through the middle of the bar." },
  hipthrust:   { n: "Barbell Hip Thrust", subs: ["Machine Hip Thrust", "Dumbbell Hip Thrust"], cue: "Chin tucked, squeeze glutes hard at the top." },
  legpress:    { n: "Leg Press", subs: ["Hack Squat", "Goblet Squat"], cue: "Feet shoulder-width, don't let your lower back curl off the pad." },
  lunge:       { n: "Dumbbell Walking Lunge", subs: ["Bulgarian Split Squat", "Leg Press"], cue: "Reps are per leg. lb = per dumbbell. Medium strides." },
  bss:         { n: "Bulgarian Split Squat", subs: ["Dumbbell Walking Lunge", "Leg Press"], cue: "Reps are per leg. lb = per dumbbell. Rear foot on a bench." },
  legext:      { n: "Leg Extension", subs: ["Goblet Squat", "Hack Squat"], cue: "Control the lowering — don't let the stack slam." },
  legcurlS:    { n: "Seated Leg Curl", subs: ["Lying Leg Curl", "Dumbbell RDL"], cue: "Squeeze the hamstrings, full range." },
  legcurlL:    { n: "Lying Leg Curl", subs: ["Seated Leg Curl", "Dumbbell RDL"], cue: "Hips stay down on the pad." },
  calfStand:   { n: "Standing Calf Raise", subs: ["Seated Calf Raise", "Leg Press Calf Press"], cue: "Pause and stretch at the bottom, all the way up on your toes." },
  calfSeat:    { n: "Seated Calf Raise", subs: ["Standing Calf Raise", "Leg Press Calf Press"], cue: "Slow reps — no bouncing." },
  cableCrunch: { n: "Cable Crunch", subs: ["Machine Crunch", "Weighted Decline Crunch"], cue: "Kneel, crunch your ribs toward your hips." },
  declineCr:   { n: "Weighted Decline Crunch", subs: ["Cable Crunch", "Machine Crunch"], cue: "Hold a plate to your chest and crunch hard." },
  kneeRaise:   { n: "Hanging Knee Raise", subs: ["Captain's Chair Knee Raise", "Reverse Crunch"], cue: "Knees to chest, no swinging. The dead hang is bonus grip work for your pull-up." },
};

/** Big lifts that get a warm-up ramp. */
export const WARMUP: Record<string, "bar" | "machine"> = {
  bench: "bar", inclineBB: "bar", squat: "bar", deadlift: "bar", trapDL: "bar", hipthrust: "bar", hack: "machine",
};

function e(id: string, s: number, r: [number, number], rest: number, inc = 5, start = 0, t: Track = "w", o = false): Slot {
  return { id, s, r, rest, inc, start, t, o };
}

export const DEFAULT_PHASES: Phase[] = [
  { name: "Foundation", days: [
    [ e("bench",4,[6,8],180,5,185), e("dbShoulder",3,[8,10],150,5,50), e("dips",3,[8,12],150,5,0,"bw"),
      e("latRaiseDB",3,[12,15],90,5,20), e("pressdown",3,[10,12],90,5,40), e("pushup",1,[1,99],60,0,0,"bw",true) ],
    [ e("asPullup",3,[6,8],150,10,80,"as"), e("pullupNeg",2,[3,3],120,0,5,"ng"), e("machRow",3,[10,12],150,5,100),
      e("pulldown",3,[10,12],120,5,120), e("ezCurl",3,[8,12],90,5,50), e("facepull",3,[12,15],90,5,30,"w",true) ],
    [ e("squat",3,[6,8],180,10,195), e("rdl",3,[8,10],150,10,155), e("legpress",3,[10,12],120,10,270),
      e("legcurlS",3,[10,12],90,10,110), e("calfStand",4,[12,15],60,10,90), e("cableCrunch",3,[10,15],60,5,60,"w",true) ],
    [ e("inclineDB",3,[8,10],150,5,65), e("asPullup",3,[6,8],150,10,80,"as"), e("dbRow",3,[10,12],120,5,70),
      e("latRaiseC",3,[12,15],90,5,10), e("hammer",2,[10,12],75,5,30,"w",true), e("ohTri",2,[10,12],75,5,30,"w",true) ],
    [ e("deadlift",3,[4,6],210,10,225), e("lunge",2,[10,10],120,5,30), e("legext",3,[10,12],90,10,110),
      e("legcurlL",3,[10,12],90,10,90), e("calfSeat",4,[12,15],60,10,90,"w",true), e("kneeRaise",3,[10,15],75,0,0,"bw") ],
  ]},
  { name: "Build", days: [
    [ e("inclineBB",4,[6,8],180,5,135), e("machShoulder",3,[8,10],150,5,80), e("dipsW",3,[8,10],150,5,0,"bw"),
      e("pecdeck",3,[12,15],90,5,90), e("ohTri",3,[10,12],90,5,30), e("pushup",1,[1,99],60,0,0,"bw",true) ],
    [ e("pulldown",4,[8,10],150,5,130), e("asPullup",3,[5,8],150,10,60,"as"), e("pullupNeg",2,[3,3],120,0,8,"ng"),
      e("tbarRow",3,[8,10],150,5,90), e("dbCurl",3,[10,12],90,5,30), e("facepull",3,[12,15],90,5,30,"w",true) ],
    [ e("hack",4,[8,10],180,10,180), e("hipthrust",3,[8,10],150,10,185), e("dbRdl",3,[10,12],120,5,60),
      e("legcurlS",3,[10,12],90,10,110), e("calfStand",4,[12,15],60,10,90), e("declineCr",3,[12,15],60,5,25,"w",true) ],
    [ e("machChest",3,[8,10],150,5,120), e("asPullup",3,[5,8],150,10,60,"as"), e("cableRow",3,[10,12],120,5,120),
      e("latRaiseDB",3,[12,15],90,5,20), e("cableCurl",2,[12,15],75,5,40,"w",true), e("pressdown",2,[12,15],75,5,40,"w",true) ],
    [ e("trapDL",3,[5,6],210,10,245), e("bss",2,[8,10],120,5,30), e("legext",3,[12,15],90,10,110),
      e("legcurlL",3,[10,12],90,10,90), e("calfSeat",4,[12,15],60,10,90,"w",true), e("kneeRaise",3,[10,15],75,0,0,"bw") ],
  ]},
  { name: "Peak", days: [
    [ e("bench",4,[5,6],210,5,205), e("dbShoulder",3,[8,10],150,5,55), e("dipsW",3,[6,10],150,5,10,"bw"),
      e("latRaiseC",3,[12,15],90,5,10), e("skull",3,[10,12],90,5,45), e("pushup",1,[1,99],60,0,0,"bw",true) ],
    [ e("pullupTry",4,[0,1],180,0,0,"bw"), e("asPullup",3,[6,8],150,10,40,"as"), e("bbRow",3,[8,10],150,5,115),
      e("pulldown",3,[10,12],120,5,130), e("ezCurl",3,[8,12],90,5,55), e("facepull",3,[12,15],90,5,30,"w",true) ],
    [ e("squat",4,[5,6],210,10,215), e("rdl",3,[8,10],150,10,175), e("legpress",3,[12,15],120,10,290),
      e("legcurlS",3,[10,12],90,10,120), e("calfStand",4,[12,15],60,10,100), e("cableCrunch",3,[10,15],60,5,65,"w",true) ],
    [ e("inclineDB",3,[8,10],150,5,70), e("pullupTry",3,[0,1],180,0,0,"bw"), e("machRow",3,[10,12],120,5,110),
      e("latRaiseDB",3,[12,15],90,5,20), e("hammer",2,[10,12],75,5,35,"w",true), e("ohTri",2,[10,12],75,5,35,"w",true) ],
    [ e("deadlift",3,[4,6],240,10,255), e("hipthrust",3,[8,10],150,10,205), e("legext",3,[10,12],90,10,120),
      e("legcurlL",3,[10,12],90,10,100), e("calfSeat",4,[12,15],60,10,100,"w",true), e("kneeRaise",3,[10,15],75,0,0,"bw") ],
  ]},
];

/** Sanitise a stored custom program: unknown exercise ids or malformed slots are dropped
 *  so a bad document can never blank the Today screen. */
export function sanitizePhases(raw: unknown, customEx: Record<string, ExDef>): Phase[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const phases: Phase[] = [];
  for (const ph of raw as Partial<Phase>[]) {
    if (!ph || !Array.isArray(ph.days) || ph.days.length !== 5) return null;
    const days = ph.days.map(day => (Array.isArray(day) ? day : []).filter((sl): sl is Slot =>
      !!sl && typeof sl.id === "string" && (sl.id in EX || sl.id in customEx)
      && Number.isFinite(sl.s) && Array.isArray(sl.r) && sl.r.length === 2 && Number.isFinite(sl.rest)
    ).map(sl => ({ ...sl, inc: sl.inc ?? 5, start: sl.start ?? 0, t: sl.t ?? "w", o: !!sl.o })));
    phases.push({ name: typeof ph.name === "string" ? ph.name : `Phase ${phases.length + 1}`, days });
  }
  return phases;
}

/** The program in effect for a document: custom if present and valid, else the default. */
export function phasesOf(doc: Pick<Doc, "program" | "customEx">): Phase[] {
  return sanitizePhases(doc.program, doc.customEx ?? {}) ?? DEFAULT_PHASES;
}

export function exDef(id: string, customEx?: Record<string, ExDef>): ExDef {
  return EX[id] ?? customEx?.[id] ?? { n: id, subs: [], cue: "" };
}

export function findSlot(phases: Phase[], id: string): Slot | null {
  for (const ph of phases) for (const day of ph.days) for (const x of day) if (x.id === id) return x;
  return null;
}

export function dayKey(p: number, w: number, d: number) { return `${p}-${w}-${d}`; }

/** Make a short id for a user-created exercise; must fit VARCHAR(32) in the DB. */
export function newCustomId(): string {
  return "c-" + Math.random().toString(36).slice(2, 10);
}

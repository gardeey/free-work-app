/** Rest-timer chime. iOS only lets an AudioContext start inside a user gesture, so we
 *  create + unlock it on the first tap and reuse it later. */
let ctx: AudioContext | null = null;

function unlock() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
  } catch { /* ignore */ }
}
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);
}

export function chime() {
  try {
    if (!ctx) unlock();
    if (!ctx) return;
    [0, 0.25].forEach(t0 => {
      const o = ctx!.createOscillator(), g = ctx!.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx!.destination);
      g.gain.setValueAtTime(.25, ctx!.currentTime + t0);
      g.gain.exponentialRampToValueAtTime(.001, ctx!.currentTime + t0 + .2);
      o.start(ctx!.currentTime + t0); o.stop(ctx!.currentTime + t0 + .22);
    });
  } catch { /* ignore */ }
}

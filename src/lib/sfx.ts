// Tiny synthesized UI sounds (no audio files). Browser-only; safe no-ops on server.
type Kind = "tap" | "success" | "error" | "reward";
let ctx: AudioContext | null = null;
let muted = false;
export function setMuted(v: boolean) {
  muted = v;
  try { localStorage.setItem("lailatna-muted", v ? "1" : "0"); } catch { /* */ }
}
export function isMuted() {
  try { muted = localStorage.getItem("lailatna-muted") === "1"; } catch { /* */ }
  return muted;
}
const NOTES: Record<Kind, [number, number, number][]> = {
  // [frequency, start offset s, duration s]
  tap: [[660, 0, 0.05]],
  success: [[784, 0, 0.09], [1175, 0.08, 0.14]],
  error: [[240, 0, 0.12], [180, 0.1, 0.16]],
  reward: [[784, 0, 0.1], [988, 0.09, 0.1], [1319, 0.18, 0.22]],
};
export function sfx(kind: Kind) {
  if (typeof window === "undefined" || muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime;
    for (const [f, at, d] of NOTES[kind]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = kind === "error" ? "triangle" : "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(kind === "tap" ? 0.06 : 0.12, t0 + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + d);
      o.connect(g).connect(ctx.destination);
      o.start(t0 + at);
      o.stop(t0 + at + d + 0.02);
    }
  } catch { /* audio unavailable */ }
}

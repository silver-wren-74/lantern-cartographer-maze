// Tiny synthesized sound: footsteps, dead-end thud, key chime, finish fanfare.
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, a.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), a.currentTime + dur);
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
}
export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.07, 'triangle', 0.05); },
  thud() { tone(72, 0.22, 'sine', 0.22, -30); },
  chalk() { tone(900, 0.08, 'square', 0.03, 300); },
  flare() { tone(520, 0.5, 'sawtooth', 0.06, 700); },
  key() { tone(880, 0.16, 'sine', 0.14); setTimeout(() => tone(1320, 0.24, 'sine', 0.14), 110); },
  gate() { tone(140, 0.4, 'square', 0.08, 120); },
  oil() { tone(240, 0.18, 'triangle', 0.1, -90); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.42, 'triangle', 0.16), i * 140)); },
};

// Two small sounds made from noise and a falling tone: a finger going into clay, and clay coming off a finger.
// Nothing sounds until the visitor touches something, and the page has a switch, which is remembered.
const KEY = 'drawing-muted';
const muted = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
let ctx = null, on = !muted();
export const soundOn = () => on;
export const setSound = (v) => { on = v; try { localStorage.setItem(KEY, v ? '0' : '1'); } catch { /* private mode, a full quota: the choice holds until the page is left */ } };
const start = () => { if (!on) return null; ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
function burst({ from, to, time, tone, gain }) {
  const c = start(); if (!c) return;
  const t = c.currentTime, out = c.createGain(); out.connect(c.destination);
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(gain, t + 0.006); out.gain.exponentialRampToValueAtTime(0.0008, t + time);
  const noise = c.createBufferSource(), buf = c.createBuffer(1, Math.ceil(c.sampleRate * time), c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noise.buffer = buf; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time);
  noise.connect(f).connect(out); noise.start(t);
  const o = c.createOscillator(), g = c.createGain(); g.gain.value = 0.7; o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * 0.45, t + time); o.connect(g).connect(out); o.start(t); o.stop(t + time);
}
const vary = (v) => v * (0.88 + Math.random() * 0.24);
export const thup = (level = 1) => burst({ from: 900, to: 140, time: 0.13, tone: vary(150), gain: 0.32 * level });
export const plop = () => burst({ from: 300, to: 1700, time: 0.09, tone: vary(330), gain: 0.16 });

// clay being stretched: a short rising rub
export const squeak = () => burst({ from: 500, to: 1300, time: 0.16, tone: vary(240), gain: 0.12 });

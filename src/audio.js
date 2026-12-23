// 全部声音用 WebAudio 实时合成：环境低鸣、心跳、机械人声、金属撞击、原创八音盒
let ac = null, master, wet, dry, amb, muted = false, nb, heart = { bpm: 60, vol: 0, next: 0 }, ambNodes = [], box = null;
export const audio = { get ctx() { return ac; }, get muted() { return muted; } };
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp); dry = ac.createGain(); dry.connect(master);
  nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 3.2, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
  const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.55; wet.connect(cv); cv.connect(master);
  amb = ac.createGain(); amb.gain.value = 0.8; amb.connect(dry); amb.connect(wet); setInterval(tick, 60); if (audio.want) ambience(audio.want);
}
export function toggleMute() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ac.currentTime, 0.05); return muted; }
const out = (pan = 0, rv = 0.4, v = 1) => { const g = ac.createGain(); g.gain.value = v; let e = g; if (pan) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); e = p; } e.connect(dry); if (rv) { const w = ac.createGain(); w.gain.value = rv; e.connect(w); w.connect(wet); } return g; };
function tone(f, d, { type = 'sine', v = 0.2, at = 0, to = 0, a = 0.005, pan = 0, rv = 0.3, dest } = {}) {
  if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g).connect(dest || out(pan, rv)); o.start(t); o.stop(t + d + 0.05);
}
function noise(d, { f = 1000, to = 0, q = 1, type = 'bandpass', v = 0.3, at = 0, a = 0.004, pan = 0, rv = 0.3 } = {}) {
  if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0005, t + d); s.connect(b).connect(g).connect(out(pan, rv)); s.start(t, Math.random()); s.stop(t + d + 0.05);
}
const metal = (f, d, v, o = {}) => [1, 2.76, 5.4, 8.93, 1.48].forEach((r, i) => tone(f * r, d / (1 + i * 0.5), { v: v / (1 + i), ...o }));
// 机械嗓：共振峰合成的单音节
const VOW = { yi: [290, 2300, 3000], er: [520, 1350, 1750], san: [780, 1350, 2500], mu: [330, 700, 2300], tou: [470, 880, 2400], ren: [500, 1600, 2500] };
const TONE = { yi: [1, 1], er: [1.12, 0.68], san: [1.04, 1.02], mu: [1.08, 0.66], tou: [0.78, 1.1], ren: [0.76, 1.2] };
function voice(syl, d, base = 172, v = 0.5) {
  if (!ac) return; const t = ac.currentTime, F = VOW[syl], T = TONE[syl], g = ac.createGain(), dst = out(0, 0.9, 1);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.03); g.gain.setValueAtTime(v, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + d); g.connect(dst);
  for (const det of [0, 9, -1195]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; o.frequency.setValueAtTime(base * T[0], t); o.frequency.linearRampToValueAtTime(base * T[1], t + d); F.forEach((f, i) => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 9; const k = ac.createGain(); k.gain.value = [0.9, 0.55, 0.25][i]; o.connect(b).connect(k).connect(g); }); o.start(t); o.stop(t + d + 0.05); }
  if (syl === 'san') noise(0.09, { f: 6000, v: 0.09 }); if (syl === 'tou') noise(0.04, { f: 3200, v: 0.14 }); metal(base * 3, 0.3, 0.03);
}
export const sfx = {
  ui: () => { tone(620, 0.09, { type: 'triangle', v: 0.12 }); noise(0.03, { f: 4000, v: 0.06 }); }, bell: () => { metal(330, 3.4, 0.3, { rv: 1 }); metal(331.5, 3, 0.15, { rv: 1 }); }, toll: () => { metal(92, 5, 0.6, { rv: 1.2 }); noise(0.1, { f: 200, type: 'lowpass', v: 0.6 }); },
  count: () => { noise(0.05, { f: 1800, q: 6, v: 0.5 }); tone(140, 0.12, { v: 0.35 }); }, go: () => { metal(220, 1.6, 0.35); noise(0.5, { f: 300, to: 3000, v: 0.2 }); },
  voice, crank: () => { for (let i = 0; i < 4; i++) noise(0.03, { f: 1800 + i * 200, q: 8, v: 0.25, at: i * 0.05 }); }, turn: () => { noise(0.45, { f: 300, to: 900, q: 6, v: 0.5 }); tone(70, 0.5, { type: 'sawtooth', v: 0.16, to: 40 }); },
  stare: () => { tone(58, 1.4, { type: 'sawtooth', v: 0.34, to: 41, rv: 0.9 }); [622, 659, 698].forEach((f) => tone(f, 0.9, { type: 'sawtooth', v: 0.035, rv: 1 })); noise(0.25, { f: 160, type: 'lowpass', v: 0.7 }); },
  whip: (p = 0, v = 1) => { noise(0.14, { f: 600, to: 5200, v: 0.55 * v, pan: p }); noise(0.05, { f: 5200, v: 0.7 * v, at: 0.1, pan: p }); tone(110, 0.3, { v: 0.5 * v, at: 0.1, to: 38, pan: p }); },
  gulp: () => { tone(150, 0.3, { v: 0.35, to: 50 }); metal(140, 0.9, 0.22); }, out: (p = 0, v = 1) => { noise(0.5, { f: 2600, to: 300, v: 0.2 * v, pan: p }); tone(523, 1.1, { v: 0.09 * v, to: 196, pan: p, rv: 1 }); for (let i = 0; i < 5; i++) tone(2400 + Math.random() * 3800, 0.16, { v: 0.05 * v, at: 0.04 + i * 0.035, pan: p }); },
  slam: (v = 1) => { tone(70, 0.8, { v: 0.9 * v, to: 26, rv: 0.8 }); noise(0.5, { f: 260, type: 'lowpass', v: 0.9 * v }); noise(0.9, { f: 900, v: 0.2 * v, rv: 0.9 }); metal(78, 1.4, 0.22 * v); },
  screech: () => { [0, 13, -21].forEach((d) => tone(1500 + d * 9, 0.75, { type: 'sawtooth', v: 0.07, to: 780 + d * 5, rv: 1 })); noise(0.7, { f: 3400, to: 1300, q: 4, v: 0.3, rv: 1 }); }, wing: (v = 1) => noise(0.4, { f: 260, to: 110, type: 'lowpass', v: 0.5 * v }), swoop: () => noise(0.8, { f: 250, to: 2100, q: 1.4, v: 0.5 }),
  dash: () => noise(0.2, { f: 700, to: 2600, v: 0.3 }), near: () => { noise(0.35, { f: 3000, to: 200, v: 0.35 }); tone(880, 0.5, { v: 0.07, to: 1320, rv: 1 }); }, hurt: () => { tone(120, 0.35, { type: 'square', v: 0.28, to: 50 }); noise(0.25, { f: 700, type: 'lowpass', v: 0.7 }); metal(900, 0.5, 0.08); },
  jump: () => { noise(0.1, { f: 500, to: 1200, v: 0.14 }); }, land: (v = 1) => { noise(0.09, { f: 220, type: 'lowpass', v: 0.4 * v }); }, step: (v = 1) => noise(0.05, { f: 380 + Math.random() * 200, type: 'lowpass', v: 0.17 * v, rv: 0.5 }), crack: (p = 0) => { for (let i = 0; i < 4; i++) noise(0.05, { f: 1200 + Math.random() * 2400, v: 0.25, at: i * 0.045 * Math.random() * 2, pan: p }); },
  clapper: (p = 0, v = 1) => { for (const a of [0, 0.22]) { tone(540, 0.09, { type: 'triangle', v: 0.5 * v, pan: p, at: a, rv: 0.9 }); noise(0.04, { f: 1300, q: 5, v: 0.5 * v, pan: p, at: a }); } }, alert: () => { [233, 247, 311].forEach((f) => tone(f, 1.3, { type: 'sawtooth', v: 0.1, to: f * 1.05, rv: 1 })); noise(0.8, { f: 200, to: 3000, v: 0.35 }); },
  match: () => { noise(0.4, { f: 4200, v: 0.24 }); [784, 988, 1175].forEach((f, i) => tone(f, 0.6, { v: 0.1, at: i * 0.07, rv: 0.9 })); }, cover: () => noise(0.14, { f: 420, type: 'lowpass', v: 0.4 }), gasp: () => noise(0.55, { f: 900, to: 1800, q: 2, v: 0.22 }), gate: () => { noise(1.4, { f: 190, q: 5, v: 0.5, rv: 1 }); metal(110, 2, 0.24); },
  sweep: (v = 1) => noise(0.3, { f: 500, to: 240, q: 2, v: 0.3 * v }), tick: () => { noise(0.02, { f: 2600, q: 9, v: 0.5 }); metal(700, 0.12, 0.08); }, spring: () => tone(180, 0.35, { type: 'triangle', v: 0.35, to: 720 }), fire: () => noise(2, { f: 500, to: 1800, v: 0.4, a: 0.3, rv: 0.8 }), thunder: () => { noise(3, { f: 140, type: 'lowpass', v: 0.8, a: 0.05, rv: 1 }); },
  win: () => [294, 370, 440, 587, 740].forEach((f, i) => { tone(f, 1.8, { type: 'triangle', v: 0.13, at: i * 0.13, rv: 1 }); }), lose: () => { [220, 207, 174, 130].forEach((f, i) => tone(f, 1.8, { type: 'sawtooth', v: 0.08, at: i * 0.3, rv: 1 })); tone(41, 3, { v: 0.5 }); },
  chime: (i = 0) => tone([523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760][i % 10], 1, { v: 0.09, rv: 1 }),
};
export function setHeart(bpm, vol) { heart.bpm = bpm; heart.vol = vol; }
// 每关的环境底噪：和弦基频 + 风声 + 可选八音盒
const AMB = { title: { r: [55, 82.5, 110.5], wind: 0.05, box: 1 }, frog: { r: [41.2, 61.9, 87.3], wind: 0.07 }, hawk: { r: [49, 73.4, 77.8], wind: 0.16, pulse: 0.3 }, seek: { r: [36.7, 38.9, 73.6], wind: 0.025 }, clock: { r: [43.7, 65.4, 92.5], wind: 0.08, pulse: 0.5 }, sky: { r: [58.3, 87.3, 116.5, 146.8], wind: 0.1, box: 0.7 }, dawn: { r: [73.4, 110, 146.8, 185], wind: 0.05, box: 1.2 } };
export function ambience(name) {
  audio.want = name; if (!ac) return; const t = ac.currentTime;
  for (const n of ambNodes) { n.g.gain.setTargetAtTime(0, t, 0.5); n.s.stop(t + 3); } ambNodes = []; box = null; const A = AMB[name]; if (!A) return;
  A.r.forEach((f, i) => [0, 1].forEach((k) => { const o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f * (1 + k * 0.004); b.type = 'lowpass'; b.frequency.value = 170 + i * 60; b.Q.value = 2; l.frequency.value = 0.05 + i * 0.031 + k * 0.02; lg.gain.value = 70; l.connect(lg).connect(b.frequency); l.start(); g.gain.value = 0; g.gain.setTargetAtTime(0.075, t, 1.5); o.connect(b).connect(g).connect(amb); o.start(); ambNodes.push({ g, s: o }, { g: lg, s: l }); }));
  if (A.wind) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.frequency.value = 420; b.Q.value = 1.6; l.frequency.value = 0.11; lg.gain.value = 230; l.connect(lg).connect(b.frequency); l.start(); g.gain.value = 0; g.gain.setTargetAtTime(A.wind, t, 2); s.connect(b).connect(g).connect(amb); s.start(); ambNodes.push({ g, s }, { g: lg, s: l }); }
  box = { v: A.box || 0, pulse: A.pulse || 0, step: 0, next: t + 1.2 };
}
// 原创旋律（D 小调，按级数随机变奏）
const SC = [293.7, 329.6, 349.2, 440, 466.2, 587.3, 659.3, 698.5, 880], MOT = [[4, 3, 1, 0], [5, 3, 4, 1], [7, 5, 4, 3], [2, 1, 0, 0], [8, 7, 5, 3]]; let mot = MOT[0];
function tick() {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
  if (heart.vol > 0.02) { if (heart.next < t - 1) heart.next = t; while (heart.next < t + 0.12) { const at = Math.max(0, heart.next - t); tone(58, 0.16, { v: 0.75 * heart.vol, to: 34, at, rv: 0.05 }); tone(50, 0.14, { v: 0.5 * heart.vol, to: 30, at: at + 0.17, rv: 0.05 }); heart.next += 60 / heart.bpm; } } else heart.next = t;
  if (box && (box.v || box.pulse)) while (box.next < t + 0.15) { const at = Math.max(0, box.next - t), s = box.step++;
    if (box.v) { if (s % 8 === 0) mot = MOT[Math.floor(Math.random() * MOT.length)]; const i = s % 8; if ([0, 2, 3, 6].includes(i)) { const f = SC[mot[[0, 0, 1, 2, 0, 0, 3][i]]] * 2; tone(f, 1.6, { v: 0.045 * box.v, at, rv: 1.1 }); tone(f * 3.01, 0.3, { v: 0.01 * box.v, at, rv: 0.8 }); } box.next += 0.42; }
    else { const h = Math.min(1, heart.vol + 0.3); noise(0.09, { f: 95, type: 'lowpass', v: box.pulse * 1.3 * h, at, rv: 0.1 }); if (s % 4 === 2) noise(0.04, { f: 5200, v: box.pulse * 0.13 * h, at }); if (s % 8 === 5) metal(148, 0.4, 0.035 * h, { at }); box.next += 0.3; } }
}

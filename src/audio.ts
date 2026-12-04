// All sound is synthesised with Web Audio: no audio files.
// Music: an original, bouncy marimba-and-whistle tune in G major over a soft bass.

let ctx: AudioContext | null = null;
let master: GainNode, sfxBus: GainNode, musicBus: GainNode, verb: ConvolverNode;
const KEY = 'cloudhopper';
const prefs = { music: localStorage.getItem(`${KEY}.music`) !== '0', sfx: localStorage.getItem(`${KEY}.sfx`) !== '0' };
const MUSIC_VOL = 0.32;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
  verb = ctx.createConvolver();
  const len = ctx.sampleRate * 2.5, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); }
  verb.buffer = buf;
  const wet = ctx.createGain(); wet.gain.value = 0.4; verb.connect(wet).connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = prefs.sfx ? 0.8 : 0; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = prefs.music ? MUSIC_VOL : 0; musicBus.connect(master); musicBus.connect(verb);
  return ctx;
}
export function unlock() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
  if (c && !timer) startMusic();
}
export const getPrefs = () => ({ ...prefs });
export function setMusic(on: boolean) {
  prefs.music = on; localStorage.setItem(`${KEY}.music`, on ? '1' : '0');
  if (ctx) musicBus.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ctx.currentTime, 0.1);
}
export function setSfx(on: boolean) {
  prefs.sfx = on; localStorage.setItem(`${KEY}.sfx`, on ? '1' : '0');
  if (ctx) sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05);
}

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
function tone(bus: AudioNode, t: number, f: number, vol: number, dur: number, type: OscillatorType = 'sine', f2?: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
// music-box tine: sine plus a bright, fast-decaying overtone
function tine(bus: AudioNode, t: number, f: number, vol: number) {
  tone(bus, t, f, vol, 1.4, 'sine');
  tone(bus, t, f * 4.02, vol * 0.25, 0.25, 'sine');
}
function noiseHit(t: number, vol: number, dur: number, freq: number) {
  const c = ctx!;
  const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = c.createBufferSource(); n.buffer = b;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(sfxBus); n.start(t);
}

export type Sfx = 'bounce' | 'spring' | 'puff' | 'stomp' | 'star' | 'balloon' | 'zone' | 'fall' | 'zap' | 'click' | 'best';
function marimba(bus: AudioNode, t: number, f: number, vol: number) {
  tone(bus, t, f, vol, 0.45, 'sine');
  tone(bus, t, f * 3.9, vol * 0.18, 0.08, 'sine');
}
function whistle(bus: AudioNode, t: number, f: number, vol: number, dur: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
  const vib = c.createOscillator(); vib.frequency.value = 6; const vg = c.createGain(); vg.gain.value = f * 0.008; vib.connect(vg).connect(o.frequency);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05); vib.start(t); vib.stop(t + dur + 0.05);
}
let climb = 0;
export function resetSteps() { climb = 0; }
export function sfx(kind: Sfx) {
  const c = ensure(); if (!c || !prefs.sfx) return;
  const t = c.currentTime + 0.005;
  switch (kind) {
    case 'bounce': { const sc = [67, 69, 71, 74, 76, 79, 81, 83]; const m = sc[climb++ % sc.length]; tone(sfxBus, t, mtof(m - 12), 0.09, 0.16, 'sine', mtof(m)); break; }
    case 'spring': tone(sfxBus, t, 180, 0.12, 0.45, 'triangle', 900); tone(sfxBus, t + 0.05, 360, 0.05, 0.4, 'sine', 1500); break;
    case 'puff': noiseHit(t, 0.12, 0.25, 1800); tone(sfxBus, t, mtof(72), 0.05, 0.12, 'sine', mtof(64)); break;
    case 'stomp': noiseHit(t, 0.14, 0.18, 500); [79, 86].forEach((m, i) => marimba(sfxBus, t + i * 0.07, mtof(m), 0.09)); break;
    case 'star': [88, 91].forEach((m, i) => tine(sfxBus, t + i * 0.05, mtof(m), 0.06)); break;
    case 'balloon': tone(sfxBus, t, 300, 0.07, 0.6, 'sine', 700); noiseHit(t, 0.05, 0.3, 3000); break;
    case 'zone': [67, 71, 74, 79, 83].forEach((m, i) => marimba(sfxBus, t + i * 0.08, mtof(m), 0.1)); break;
    case 'fall': tone(sfxBus, t, 700, 0.1, 0.9, 'sine', 120); break;
    case 'zap': noiseHit(t, 0.22, 0.3, 2400); tone(sfxBus, t, 900, 0.08, 0.3, 'square', 110); break;
    case 'best': [79, 83, 86, 91].forEach((m, i) => tine(sfxBus, t + i * 0.1, mtof(m), 0.08)); break;
    case 'click': marimba(sfxBus, t, mtof(79), 0.07); break;
  }
}

// ---- music: 4/4 at 108 BPM, eighth notes, G major ----
let timer = 0, step = 0, next = 0;
const E8 = 60 / 108 / 2;
// G – Em – C – D
const ROOTS = [43, 40, 36, 38];
const CHORD = [[0, 4, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7]];
const MEL = [
  [71, -1, 74, -1, 79, -1, 78, 76], [74, -1, 71, -1, 67, -1, -1, -1],
  [72, -1, 76, -1, 79, 78, 76, 74], [74, -1, 72, 71, 69, -1, -1, -1],
];
function scheduleStep(t: number, s: number) {
  const bar = Math.floor(s / 8) % 4, pos = s % 8, cycle = Math.floor(s / 32);
  const r = ROOTS[bar], ch = CHORD[bar];
  // bass on 1 and 5, bouncing marimba chord tones on the off-beats
  if (pos === 0 || pos === 4) tone(musicBus, t, mtof(r), 0.11, E8 * 3, 'triangle');
  if (pos % 2 === 1) marimba(musicBus, t, mtof(r + 24 + ch[(pos >> 1) % 3]), 0.045);
  const n = MEL[bar][pos];
  if (cycle % 2 === 1 && n > 0) {
    let len = 1; while (pos + len < 8 && MEL[bar][pos + len] === -1) len++;
    whistle(musicBus, t, mtof(n), 0.04, Math.min(len, 3) * E8);
  }
}
function startMusic() {
  const c = ctx!;
  next = c.currentTime + 0.1;
  timer = window.setInterval(() => {
    if (c.state !== 'running') return;
    while (next < c.currentTime + 0.25) { scheduleStep(next, step++); next += E8; }
  }, 40);
}
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else { ctx.resume(); next = ctx.currentTime + 0.1; }
});

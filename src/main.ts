import './style.css';
import { BUN_R, PX_PER_M, Sky, ZONES } from './engine';
import { bunIcon, draw } from './render';
import { SKINS } from './skins';
import { getPrefs, resetSteps, setMusic, setSfx, sfx, unlock } from './audio';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const store = {
  get best() { return Number(localStorage.getItem('cloudhopper.best') || 0); },
  set best(v: number) { localStorage.setItem('cloudhopper.best', String(v)); },
  get height() { return Number(localStorage.getItem('cloudhopper.height') || 0); },
  set height(v: number) { localStorage.setItem('cloudhopper.height', String(v)); },
  get skin() { return localStorage.getItem('cloudhopper.skin') || 'plain'; },
  set skin(v: string) { localStorage.setItem('cloudhopper.skin', v); },
};
const skinNow = () => SKINS.find(k => k.id === store.skin && store.height >= k.at) || SKINS[0];

const canvas = $<HTMLCanvasElement>('scene');
const ctx = canvas.getContext('2d')!;
let cw = 0, ch = 0, dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cw = window.innerWidth; ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
}
window.addEventListener('resize', resize);
resize();

let sky = new Sky(1);
let running = false, paused = false, over = false;
let startBest = 0, startHeight = 0;
let shake = 0;
let lastView = { scale: 1, ox: 0 };
interface Bit { x: number; y: number; vx: number; vy: number; life: number; col: string }
let bits: Bit[] = [];

function start() {
  sky = new Sky((Math.random() * 1e9) | 0);
  running = true; paused = false; over = false; bits = [];
  startBest = store.best; startHeight = store.height;
  resetSteps();
  hideAll();
  $('hud').hidden = false;
  $('hint').hidden = false;
  $('hint').textContent = touchy ? 'Tap to bounce · hold a side to steer' : 'Press Space to bounce · ← → to steer';
  banner(ZONES[0].name);
  hud();
}
function banner(text: string) { const b = $('banner'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function hud() {
  $('height').textContent = String(sky.meters);
  $('stars').textContent = String(sky.stars);
  $('best').textContent = `Best ${Math.max(store.best, sky.score)} pts`;
}
function burst(x: number, y: number, col: string, n: number) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 160;
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.6 + Math.random() * 0.4, col });
  }
}

function finish(how: 'fall' | 'zap') {
  over = true; running = false;
  $('hint').hidden = true;
  const sc = sky.score, m = sky.meters;
  const isBest = sc > startBest && sc > 0;
  store.best = Math.max(startBest, sc);
  store.height = Math.max(startHeight, m);
  const newBuns = SKINS.filter(k => k.at > startHeight && k.at <= m);
  $('end-title').textContent = isBest ? 'New best!' : how === 'zap' ? 'Zapped!' : 'Oops, a tumble!';
  $('end-score').innerHTML = `${sc}<small> pts</small>`;
  $('end-text').innerHTML = `${m} m high · ${sky.stars} star${sky.stars === 1 ? '' : 's'} (×10)${sky.stomps ? ` · ${sky.stomps} storm${sky.stomps === 1 ? '' : 's'} popped (×5)` : ''}<br>Best ${store.best}` +
    (newBuns.length ? `<br><b>New bun: ${newBuns.map(k => k.name).join(', ')}!</b>` : '');
  if (isBest || newBuns.length) setTimeout(() => sfx('best'), 300);
  setTimeout(() => show('end'), 900);
}

// ---------- overlays ----------
const OVERLAYS = ['menu', 'buns', 'how', 'paused', 'end'];
const anyOpen = () => OVERLAYS.some(o => !$(o).hidden);
function show(id: string) {
  for (const o of OVERLAYS) $(o).hidden = o !== id;
  $('hint').hidden = true;
  if (id === 'end' || id === 'paused') (document.activeElement as HTMLElement | null)?.blur();
  else ($(id).querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true });
  ($(id).querySelector('.panel') as HTMLElement).scrollTop = 0;
}
function hideAll() { for (const o of OVERLAYS) $(o).hidden = true; }

function syncToggles() {
  const p = getPrefs();
  $('music-btn').setAttribute('aria-pressed', String(p.music)); $('music-btn').textContent = `♪ Music: ${p.music ? 'On' : 'Off'}`;
  $('sfx-btn').setAttribute('aria-pressed', String(p.sfx)); $('sfx-btn').textContent = `🔊 Sound: ${p.sfx ? 'On' : 'Off'}`;
}
function openMenu() {
  running = false; paused = false; over = false;
  $('hud').hidden = true;
  const got = SKINS.filter(k => store.height >= k.at).length;
  $('buns-count').textContent = `${got}/${SKINS.length}`;
  $('records').textContent = store.best ? `Best score ${store.best} pts · highest ${store.height} m` : '';
  syncToggles();
  show('menu');
}
function openBuns() {
  const grid = $('bun-grid'); grid.innerHTML = '';
  for (const k of SKINS) {
    const b = document.createElement('button');
    b.className = 'level' + (skinNow().id === k.id ? ' selected' : ''); b.type = 'button';
    b.disabled = store.height < k.at;
    b.appendChild(bunIcon(k));
    const name = document.createElement('span'); name.textContent = k.name; b.appendChild(name);
    const note = document.createElement('span');
    if (b.disabled) { note.className = 'lock'; note.textContent = `🔒 Reach ${k.at} m`; b.setAttribute('aria-label', `${k.name}, locked`); }
    else { note.className = 'pick'; note.textContent = skinNow().id === k.id ? '✓ Bouncing' : 'Pick'; }
    b.appendChild(note);
    b.addEventListener('click', () => { unlock(); sfx('click'); store.skin = k.id; openBuns(); });
    grid.appendChild(b);
  }
  show('buns');
}
function pause(on: boolean) {
  if (over || (!running && on)) return;
  paused = on;
  if (on) { show('paused'); keys.clear(); pointers.clear(); sky.steer = 0; }
  else { hideAll(); $('hint').hidden = sky.started; last = performance.now(); }
}

const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { unlock(); sfx('click'); fn(); });
click('play', start);
click('buns-btn', openBuns);
click('buns-back', openMenu);
click('how-btn', () => show('how'));
click('how-close', () => { localStorage.setItem('cloudhopper.seenHow', '1'); openMenu(); });
click('resume', () => pause(false));
click('restart', start);
click('quit', openMenu);
click('pause', () => pause(true));
click('end-primary', start);
click('end-secondary', openMenu);
$('music-btn').addEventListener('click', () => { unlock(); setMusic(!getPrefs().music); syncToggles(); });
$('sfx-btn').addEventListener('click', () => { unlock(); setSfx(!getPrefs().sfx); syncToggles(); sfx('click'); });

// ---------- input ----------
const touchy = matchMedia('(pointer: coarse)').matches;
const keys = new Set<string>();
const pointers = new Map<number, number>();   // pointerId -> -1 / 1
function steer() {
  let d = 0;
  if (keys.has('l')) d -= 1;
  if (keys.has('r')) d += 1;
  if (!d && pointers.size) d = [...pointers.values()].pop()!;
  sky.steer = d;
}
function go() {
  if (!running || paused || over) return;
  if (!sky.started) { sky.start(); $('hint').hidden = true; }
}
const dirOf = (k: string) => (k === 'arrowleft' || k === 'a' ? 'l' : k === 'arrowright' || k === 'd' ? 'r' : '');
window.addEventListener('keydown', e => {
  unlock();
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') {
    if (!$('how').hidden) { localStorage.setItem('cloudhopper.seenHow', '1'); return openMenu(); }
    if (!$('buns').hidden) return openMenu();
    if (running || paused) pause(!paused);
    return;
  }
  if (anyOpen()) {
    if (k === 'enter' && document.activeElement === document.body) {
      if (!$('end').hidden) { e.preventDefault(); start(); }
      else if (!$('paused').hidden) { e.preventDefault(); pause(false); }
    }
    return;
  }
  const d = dirOf(k);
  if (d) { e.preventDefault(); keys.add(d); steer(); }
  else if (k === ' ' || k === 'arrowup' || k === 'w') { e.preventDefault(); go(); }
});
window.addEventListener('keyup', e => { const d = dirOf(e.key.toLowerCase()); if (d) { keys.delete(d); steer(); } });
canvas.addEventListener('pointerdown', e => {
  e.preventDefault(); unlock();
  if (!running || paused || over) return;
  if (!sky.started) { go(); return; }          // the first tap only bounces
  try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
  pointers.set(e.pointerId, e.clientX < cw / 2 ? -1 : 1); steer();
});
canvas.addEventListener('pointermove', e => { if (pointers.has(e.pointerId)) { pointers.set(e.pointerId, e.clientX < cw / 2 ? -1 : 1); steer(); } });
const lift = (e: PointerEvent) => { pointers.delete(e.pointerId); steer(); };
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
window.addEventListener('blur', () => { keys.clear(); pointers.clear(); if (running && !paused) pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(true); });

// ---------- loop ----------
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (running && !paused && !over) {
    const steps = Math.ceil(dt / (1 / 120));
    for (let i = 0; i < steps && running; i++) {
      sky.step(dt / steps);
      for (const ev of sky.drain()) {
        const bx = sky.x, by = sky.y + BUN_R;
        if (ev === 'bounce') sfx('bounce');
        else if (ev === 'spring') { sfx('spring'); burst(bx, by, '#7be07a', 12); }
        else if (ev === 'puff') { sfx('puff'); burst(bx, by, '#ffc6e2', 14); }
        else if (ev === 'stomp') { sfx('stomp'); burst(bx, by, '#9aa0c0', 16); shake = 0.15; }
        else if (ev === 'star') { sfx('star'); burst(bx, sky.y, '#ffd84d', 10); }
        else if (ev === 'balloon') sfx('balloon');
        else if (ev === 'zone') { sfx('zone'); banner(ZONES[sky.zone].name); }
        else if (ev === 'fall') { sfx('fall'); finish('fall'); }
        else if (ev === 'zap') { sfx('zap'); shake = 0.4; burst(bx, sky.y, '#ffe14d', 22); finish('zap'); }
      }
    }
    hud();
  } else if (!running && !over) {
    // idle sky behind the menus: the bun bobs on its cloud
    sky.squash = Math.max(sky.squash, (Math.sin(t * 3) + 1) * 0.15);
  }
  for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 300 * dt; b.life -= dt; }
  bits = bits.filter(b => b.life > 0);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  if (shake > 0) { shake -= dt; ctx.translate((Math.random() - 0.5) * 10 * shake, (Math.random() - 0.5) * 10 * shake); }
  lastView = draw(ctx, sky, skinNow(), t, cw, ch);
  const { scale, ox } = lastView;
  for (const b of bits) {
    ctx.globalAlpha = Math.min(1, b.life * 2);
    ctx.fillStyle = b.col;
    ctx.beginPath(); ctx.arc(ox + b.x * scale, (b.y - sky.camY) * scale, 3 * scale, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (!localStorage.getItem('cloudhopper.seenHow')) show('how'); else openMenu();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}

(window as unknown as Record<string, unknown>).__hop = {
  get sky() { return sky; },
  get running() { return running; },
  start,
  PX_PER_M,
};

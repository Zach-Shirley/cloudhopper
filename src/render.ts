// Drawing for Cloudhopper: a pastel sky that darkens into night as you climb, fluffy clouds and a springy bun.
import { BUN_R, PLAT_H, PX_PER_M, Sky, W, ZONES, type Plat } from './engine';
import type { Skin } from './skins';

// sky colours per zone: [top, bottom]
const SKY: [string, string][] = [
  ['#7cc8ff', '#d9f2ff'],
  ['#ff9ec7', '#ffd59e'],
  ['#7a6fd8', '#e7a6d8'],
  ['#1d2b6b', '#5b4fa8'],
  ['#0b1240', '#2b2a72'],
];
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };

/** Zone index plus a 0..1 blend toward the next zone, for smooth sky changes. */
function skyAt(m: number): [string, string, number] {
  let z = 0; for (let i = 0; i < ZONES.length; i++) if (m >= ZONES[i].at) z = i;
  if (z >= ZONES.length - 1) return [SKY[z][0], SKY[z][1], 1];
  const a = ZONES[z].at, b = ZONES[z + 1].at;
  const t = Math.max(0, Math.min(1, (m - (b - 60)) / 60));     // blend over the last 60 m of each zone
  return [mix(SKY[z][0], SKY[z + 1][0], t), mix(SKY[z][1], SKY[z + 1][1], t), z + t];
}

const bgStars = Array.from({ length: 90 }, (_, i) => ({ x: (i * 97.3) % 1, y: (i * 61.7) % 1, r: 0.6 + ((i * 13) % 10) / 10, p: i }));
const farClouds = Array.from({ length: 9 }, (_, i) => ({ x: (i * 0.37) % 1, y: (i * 0.23) % 1, s: 0.6 + (i % 3) * 0.3 }));

export function draw(c: CanvasRenderingContext2D, s: Sky, skin: Skin, t: number, cw: number, ch: number) {
  const scale = Math.min(cw / W, ch / 460);
  const ox = (cw - W * scale) / 2;
  s.view = ch / scale;
  const m = -s.camY / PX_PER_M;
  const [top, bot, zf] = skyAt(m);

  // sky
  const g = c.createLinearGradient(0, 0, 0, ch);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  c.fillStyle = g; c.fillRect(0, 0, cw, ch);
  // stars fade in at night
  const night = Math.max(0, Math.min(1, zf - 2.3));
  if (night > 0) {
    for (const st of bgStars) {
      const y = ((st.y * ch + (s.camY * -0.05)) % ch + ch) % ch;
      c.globalAlpha = night * (0.5 + 0.5 * Math.sin(t * 2 + st.p));
      c.fillStyle = '#fff'; c.beginPath(); c.arc(st.x * cw, y, st.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
  }
  if (zf >= 3.5) {   // the moon rises in the last zones
    const mx = cw * 0.8, my = ch * 0.2;
    c.fillStyle = 'rgba(255,250,220,0.12)'; c.beginPath(); c.arc(mx, my, 70, 0, 7); c.fill();
    c.fillStyle = '#fff8dc'; c.beginPath(); c.arc(mx, my, 36, 0, 7); c.fill();
    c.fillStyle = 'rgba(220,210,170,0.6)'; c.beginPath(); c.arc(mx - 10, my - 6, 7, 0, 7); c.arc(mx + 12, my + 10, 5, 0, 7); c.fill();
  }
  // far clouds drift slowly (parallax)
  c.fillStyle = `rgba(255,255,255,${0.35 - night * 0.25})`;
  for (const f of farClouds) {
    const y = ((f.y * ch * 1.4 - s.camY * 0.15) % (ch * 1.4) + ch * 1.4) % (ch * 1.4) - ch * 0.2;
    const x = ((f.x * cw + t * 6 * f.s) % (cw + 200)) - 100;
    blob(c, x, y, 60 * f.s);
  }
  // hills at the very start
  const groundY = (60 - s.camY) * scale;
  if (groundY < ch + 200) {
    c.fillStyle = '#9be08a'; c.beginPath(); c.moveTo(0, ch + 400);
    for (let x = 0; x <= cw + 20; x += 20) c.lineTo(x, groundY + 30 + Math.sin(x * 0.01) * 18);
    c.lineTo(cw, ch + 400); c.fill();
    c.fillStyle = '#7fcf73'; c.beginPath(); c.moveTo(0, ch + 400);
    for (let x = 0; x <= cw + 20; x += 20) c.lineTo(x, groundY + 70 + Math.sin(x * 0.013 + 2) * 14);
    c.lineTo(cw, ch + 400); c.fill();
  }

  // playfield edge glow (the sky wraps here)
  if (ox > 2) {
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.fillRect(ox - 3, 0, 3, ch); c.fillRect(ox + W * scale, 0, 3, ch);
  }
  c.save();
  c.beginPath(); c.rect(ox, 0, W * scale, ch); c.clip();
  c.translate(ox, -s.camY * scale); c.scale(scale, scale);
  const wrapDraw = (x: number, half: number, fn: (x: number) => void) => {
    fn(x);
    if (x - half < 0) fn(x + W);
    if (x + half > W) fn(x - W);
  };
  for (const p of s.plats) wrapDraw(p.x, p.w / 2 + 10, x => plat(c, p, x, t));
  for (const it of s.items) {
    if (it.taken) continue;
    const bob = Math.sin(t * 3 + it.id) * 4;
    wrapDraw(it.x, 20, x => (it.kind === 'star' ? star(c, x, it.y + bob, t + it.id) : balloon(c, x, it.y + bob, '#ff6fa8')));
  }
  wrapDraw(s.x, BUN_R + 4, x => bun(c, s, x, skin, t));
  c.restore();
  return { scale, ox };
}

function blob(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x - r * 1.2, y);
  c.arc(x - r * 0.6, y, r * 0.55, Math.PI, Math.PI * 1.8);
  c.arc(x, y - r * 0.2, r * 0.7, Math.PI * 1.15, Math.PI * 1.9);
  c.arc(x + r * 0.65, y, r * 0.5, Math.PI * 1.2, Math.PI * 2);
  c.lineTo(x - r * 1.2, y);
  c.fill();
}

function plat(c: CanvasRenderingContext2D, p: Plat, x: number, t: number) {
  const y = p.y, w = p.w;
  c.save();
  if (p.broken > 0) {           // puffs and stomped storms burst and fade
    const k = Math.min(1, p.broken / 0.5);
    c.globalAlpha = 1 - k;
    c.translate(x, y); c.scale(1 + k * 0.6, 1 + k * 0.6); c.translate(-x, -y);
  }
  const puffs = (fill: string, shade: string) => {
    c.fillStyle = shade;
    roundRect(c, x - w / 2, y - 2, w, PLAT_H + 2, 8); c.fill();
    c.fillStyle = fill;
    roundRect(c, x - w / 2, y - 4, w, PLAT_H, 8); c.fill();
    const n = Math.max(3, Math.round(w / 20));
    for (let i = 0; i < n; i++) {
      const px = x - w / 2 + 10 + (i * (w - 20)) / (n - 1);
      c.beginPath(); c.arc(px, y - 4, 7 + ((i * 5) % 4), 0, 7); c.fill();
    }
  };
  if (p.kind === 'cloud') puffs('#ffffff', '#cfe3f5');
  else if (p.kind === 'drift') {
    puffs('#eaf6ff', '#a9cff0');
    c.strokeStyle = 'rgba(120,170,220,0.8)'; c.lineWidth = 2; c.lineCap = 'round';
    const d = Math.sign(p.vx) || 1;
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x - d * (w / 2 + 6), y + k * 3); c.lineTo(x - d * (w / 2 + 16), y + k * 3); c.stroke(); }
  } else if (p.kind === 'puff') {
    c.globalAlpha *= 0.9;
    puffs('#ffe4f2', '#f5b9d6');
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x - w / 2 + 10 + i * (w - 20) / 3, y + 2, 1.6, 0, 7); c.fill(); }
  } else if (p.kind === 'storm') {
    puffs('#6b6f86', '#4a4d62');
    // grumpy face
    c.strokeStyle = '#1f2030'; c.lineWidth = 2.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 12, y - 8); c.lineTo(x - 5, y - 5); c.moveTo(x + 12, y - 8); c.lineTo(x + 5, y - 5); c.stroke();
    c.fillStyle = '#1f2030'; c.beginPath(); c.arc(x - 7, y - 2, 2, 0, 7); c.arc(x + 7, y - 2, 2, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x - 5, y + 5); c.quadraticCurveTo(x, y + 1, x + 5, y + 5); c.stroke();
    // flickering bolt
    if (Math.sin(t * 9 + p.id) > 0.2) {
      c.fillStyle = '#ffe14d';
      c.beginPath(); c.moveTo(x + 4, y + 10); c.lineTo(x - 3, y + 20); c.lineTo(x + 2, y + 20); c.lineTo(x - 4, y + 30); c.lineTo(x + 8, y + 17); c.lineTo(x + 3, y + 17); c.closePath(); c.fill();
    }
  }
  if (p.spring && p.broken === 0) {
    // a curled spring leaf in the middle
    c.strokeStyle = '#3f9a4a'; c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i <= 12; i++) { const a = i * 0.9; c.lineTo(x + Math.cos(a) * 6, y - 8 - i * 0.9 + Math.sin(a) * 2); }
    c.stroke();
    c.fillStyle = '#6fd36b';
    c.beginPath(); c.ellipse(x, y - 22, 12, 5, Math.sin(t * 4) * 0.15, 0, 7); c.fill();
    c.strokeStyle = '#3f9a4a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 10, y - 22); c.lineTo(x + 10, y - 22); c.stroke();
  }
  c.restore();
}

function star(c: CanvasRenderingContext2D, x: number, y: number, t: number) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2) * 0.3);
  c.fillStyle = 'rgba(255,230,120,0.3)'; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill();
  c.fillStyle = '#ffd84d'; c.strokeStyle = '#e8a91a'; c.lineWidth = 1.5;
  c.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 4.5 : 10, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.fill(); c.stroke();
  c.restore();
}

function balloon(c: CanvasRenderingContext2D, x: number, y: number, col: string) {
  c.strokeStyle = 'rgba(80,60,90,0.7)'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(x, y + 12); c.quadraticCurveTo(x + 4, y + 20, x, y + 28); c.stroke();
  c.fillStyle = col; c.beginPath(); c.ellipse(x, y, 10, 12.5, 0, 0, 7); c.fill();
  c.beginPath(); c.moveTo(x - 3, y + 14); c.lineTo(x + 3, y + 14); c.lineTo(x, y + 11); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(x - 4, y - 5, 2.5, 4, -0.4, 0, 7); c.fill();
}

function bun(c: CanvasRenderingContext2D, s: Sky, x: number, k: Skin, t: number) {
  const r = BUN_R;
  // squash on landing, stretch when moving fast
  const stretch = Math.min(0.18, Math.abs(s.vy) / 5000);
  const sx = 1 + s.squash * 0.28 - stretch, sy = 1 - s.squash * 0.25 + stretch;
  c.save();
  c.translate(x, s.y + r * (1 - sy));
  if (s.balloon > 0) { c.save(); c.scale(1, 1); balloon(c, 10, -r - 30, '#7ad0ff'); c.restore(); }
  c.rotate(s.vx / 2400);
  c.scale(sx, sy);
  // body
  c.fillStyle = k.shade;
  c.beginPath(); c.ellipse(0, 2, r * 1.08, r * 0.9, 0, 0, 7); c.fill();
  c.fillStyle = k.body;
  c.beginPath(); c.ellipse(0, 0, r * 1.05, r * 0.86, 0, 0, 7); c.fill();
  // pleated top twist
  c.fillStyle = k.top;
  c.beginPath(); c.moveTo(-6, -r * 0.7); c.quadraticCurveTo(0, -r * 1.25, 6, -r * 0.7); c.fill();
  c.strokeStyle = k.shade; c.lineWidth = 1.2;
  for (const a of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(a * 10, -r * 0.62); c.quadraticCurveTo(a * 4, -r * 0.95, 0, -r * 1.08); c.stroke(); }
  // face
  const blink = Math.sin(t * 1.3) > 0.985;
  const scared = s.vy > 900 || !s.alive;
  c.fillStyle = '#3a2a2a';
  if (blink) { c.fillRect(-7, 0, 5, 1.6); c.fillRect(2, 0, 5, 1.6); }
  else { c.beginPath(); c.arc(-4.5, 1, scared ? 2.6 : 2, 0, 7); c.arc(4.5, 1, scared ? 2.6 : 2, 0, 7); c.fill(); }
  c.fillStyle = k.cheek; c.globalAlpha = 0.7;
  c.beginPath(); c.ellipse(-9, 5, 3, 2, 0, 0, 7); c.ellipse(9, 5, 3, 2, 0, 0, 7); c.fill();
  c.globalAlpha = 1;
  c.strokeStyle = '#3a2a2a'; c.lineWidth = 1.4; c.lineCap = 'round';
  c.beginPath();
  if (scared) c.arc(0, 7.5, 2.2, 0, 7);
  else { c.moveTo(-2.5, 5.5); c.quadraticCurveTo(0, 8, 2.5, 5.5); }
  c.stroke();
  c.restore();
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

/** A small bun picture for the Buns menu. */
export function bunIcon(k: Skin) {
  const c = document.createElement('canvas'); c.width = 104; c.height = 84; c.className = 'bun-swatch';
  const x = c.getContext('2d')!;
  x.translate(52, 48); x.scale(2.2, 2.2);
  const fake = { y: 0, vy: 0, vx: 0, squash: 0, balloon: 0, alive: true } as unknown as Sky;
  bun(x, fake, 0, k, 0);
  return c;
}

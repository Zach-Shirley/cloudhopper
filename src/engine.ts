// Cloudhopper rules: a springy bun bounces on every cloud it lands on. Steer left and right
// (the sky wraps at the sides) and climb as high as you can. Fall below the screen and it's over.
// Kept apart from drawing so it can be tested headless.

export const W = 360;            // playfield width (logical px); the sides wrap
export const VIEW = 560;          // minimum visible height
export const GRAVITY = 1500;
export const BOUNCE = -820;       // normal bounce: rises ~224px
export const SPRING = -1380;      // spring leaf: rises ~635px
export const BALLOON_V = -520;
export const BALLOON_T = 2.2;
export const RUN = 300;           // top steering speed
export const BUN_R = 16;
export const PLAT_W = 64, PLAT_H = 14;
export const MAX_GAP = 190;       // a chain cloud is never further above the last than this
export const PX_PER_M = 10;

export type Kind = 'cloud' | 'drift' | 'puff' | 'storm';
export interface Plat { id: number; x: number; y: number; w: number; kind: Kind; vx: number; broken: number; spring: boolean; chain: boolean }
export interface Item { id: number; x: number; y: number; kind: 'star' | 'balloon'; taken: boolean }
export type Event = 'bounce' | 'spring' | 'puff' | 'stomp' | 'star' | 'balloon' | 'zone' | 'fall' | 'zap';

export interface Zone { name: string; at: number }
export const ZONES: Zone[] = [
  { name: 'Meadow Sky', at: 0 },
  { name: 'Sunset Drift', at: 150 },
  { name: 'Twilight Puffs', at: 350 },
  { name: 'Starlight', at: 600 },
  { name: 'Moon Garden', at: 900 },
];
export const zoneAt = (m: number) => { let z = 0; for (let i = 0; i < ZONES.length; i++) if (m >= ZONES[i].at) z = i; return z; };

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
/** Shortest horizontal distance on the wrapping playfield. */
export const wrapDx = (a: number, b: number) => { let d = (b - a) % W; if (d > W / 2) d -= W; if (d < -W / 2) d += W; return d; };
const mod = (v: number) => ((v % W) + W) % W;

export class Sky {
  // bun: y grows downward like the screen; climbing means y getting more negative
  x = W / 2; y = -40; vx = 0; vy = 0;
  steer = 0;                  // -1, 0, 1
  alive = true;
  started = false;            // nothing falls until the first bounce
  balloon = 0;                // seconds of balloon lift left
  squash = 0;                 // for drawing
  top = -40;                  // highest point reached (most negative y)
  camY = -VIEW + 80;          // y of the top of the view
  view = VIEW;
  stars = 0;
  stomps = 0;
  zone = 0;
  plats: Plat[] = [];
  items: Item[] = [];
  events: Event[] = [];
  private r: () => number;
  private nextId = 1;
  private lastLand = -1;
  private streak = 0;
  private genY = 0;           // y of the last chain cloud generated
  private lastX = W / 2;

  constructor(public seed = 1) {
    this.r = rng(seed);
    // a wide starting cloud under the bun
    this.plats.push({ id: this.nextId++, x: W / 2, y: 0, w: 120, kind: 'cloud', vx: 0, broken: 0, spring: false, chain: true });
    this.fill();
  }

  get meters() { return Math.max(0, Math.floor(-this.top / PX_PER_M)); }
  get score() { return this.meters + this.stars * 10 + this.stomps * 5; }

  /** Difficulty 0..1 by height. */
  private diff(y: number) { return Math.min(1, Math.max(0, -y / (PX_PER_M * 900))); }

  /** Generate clouds up to a little above the view. */
  fill() {
    const goal = this.camY - 600;
    while (this.genY > goal) {
      const d = this.diff(this.genY);
      const m = -this.genY / PX_PER_M;
      const lo = 55 + 70 * d, hi = 95 + 95 * d;
      const gap = Math.min(MAX_GAP, lo + this.r() * (hi - lo));
      const y = this.genY - gap;
      // next chain cloud: anywhere, but not straight above every time
      // (kept away from any storm cloud just below it)
      let x = 0;
      const storms = this.plats.filter(q => q.kind === 'storm' && q.y > y - 40 && q.y < y + 280);
      for (let t = 0; t < 10; t++) {
        x = mod(this.lastX + (this.r() < 0.5 ? -1 : 1) * (50 + this.r() * 130));
        if (storms.every(q => Math.abs(wrapDx(q.x, x)) >= 95)) break;
      }
      const w = Math.round(PLAT_W - 14 * d);
      const drift = m > 120 && this.r() < 0.15 + 0.35 * d;
      const p: Plat = { id: this.nextId++, x, y, w, kind: drift ? 'drift' : 'cloud', vx: drift ? (this.r() < 0.5 ? -1 : 1) * (50 + 70 * d) : 0, broken: 0, spring: false, chain: true };
      if (!drift && this.r() < 0.06) p.spring = true;
      this.plats.push(p);
      // extras between this chain cloud and the last
      const mid = this.genY - gap / 2;
      if (m > 250 && this.r() < 0.25 + 0.3 * d) {          // breaking puff off to the side
        this.plats.push({ id: this.nextId++, x: mod(x + 110 + this.r() * 140), y: mid + (this.r() - 0.5) * 30, w: 56, kind: 'puff', vx: 0, broken: 0, spring: false, chain: false });
      } else if (this.r() < 0.35 - 0.2 * d) {                // a friendly extra cloud early on
        this.plats.push({ id: this.nextId++, x: mod(x + 100 + this.r() * 160), y: mid, w: 56, kind: 'cloud', vx: 0, broken: 0, spring: false, chain: false });
      }
      if (m > 380 && this.r() < 0.12 + 0.18 * d) {          // storm cloud, kept clear of the path
        const sy = mid - 10;
        const near = this.plats.filter(q => q.kind !== 'storm' && q.y > sy - 60 && q.y < sy + 235);
        const sx = this.clearX([x, this.lastX, ...near.filter(q => q.chain).map(q => q.x)], 90, near.filter(q => !q.chain).map(q => q.x), 60);
        if (sx !== null) this.plats.push({ id: this.nextId++, x: sx, y: sy, w: 54, kind: 'storm', vx: 0, broken: 0, spring: false, chain: false });
      }
      if (this.r() < 0.28) this.items.push({ id: this.nextId++, x: mod(x + (this.r() - 0.5) * 30), y: y - 34 - this.r() * 50, kind: 'star', taken: false });
      if (m > 60 && this.r() < 0.025) this.items.push({ id: this.nextId++, x: mod(x + 60 + this.r() * 120), y: mid, kind: 'balloon', taken: false });
      this.lastX = x; this.genY = y;
    }
  }
  /** An x at least `gap` away (wrapped) from all of `avoid`, or null. */
  private clearX(avoid: number[], gap: number, soft: number[] = [], softGap = 0) {
    for (let t = 0; t < 30; t++) {
      const x = this.r() * W;
      if (avoid.every(a => Math.abs(wrapDx(a, x)) >= gap) && soft.every(a => Math.abs(wrapDx(a, x)) >= softGap)) return x;
    }
    return null;
  }

  step(dt: number) {
    if (!this.alive) return;
    // steering eases toward the target speed
    const target = this.steer * RUN;
    this.vx += (target - this.vx) * Math.min(1, dt * 12);
    this.x = mod(this.x + this.vx * dt);
    for (const p of this.plats) {
      if (p.kind === 'drift') { p.x += p.vx * dt; if (p.x < p.w / 2 || p.x > W - p.w / 2) { p.vx = -p.vx; p.x = Math.min(W - p.w / 2, Math.max(p.w / 2, p.x)); } }
      if (p.broken > 0) p.broken += dt;
    }
    this.squash = Math.max(0, this.squash - dt * 4);
    if (!this.started) return;

    const prevFeet = this.y + BUN_R;
    if (this.balloon > 0) { this.balloon -= dt; this.vy = BALLOON_V; }
    else this.vy += GRAVITY * dt;
    this.y += this.vy * dt;
    const feet = this.y + BUN_R;

    // landing: only while falling, feet crossing a cloud top from above
    if (this.vy > 0 && this.balloon <= 0) {
      for (const p of this.plats) {
        if (p.broken > 0) continue;
        if (prevFeet > p.y + 2 || feet < p.y) continue;
        if (Math.abs(wrapDx(p.x, this.x)) > p.w / 2 + BUN_R * 0.6) continue;
        this.land(p);
        break;
      }
    }
    // storm clouds zap on any touch that isn't a landing from above
    for (const p of this.plats) {
      if (p.kind !== 'storm' || p.broken > 0) continue;
      if (Math.abs(wrapDx(p.x, this.x)) < p.w / 2 + BUN_R * 0.4 && Math.abs(p.y - this.y) < PLAT_H / 2 + BUN_R * 0.7) {
        if (this.balloon > 0) { p.broken = 0.001; this.stomps++; this.events.push('stomp'); continue; }
        this.alive = false; this.events.push('zap'); return;
      }
    }
    for (const it of this.items) {
      if (it.taken) continue;
      if (Math.abs(wrapDx(it.x, this.x)) < BUN_R + 12 && Math.abs(it.y - this.y) < BUN_R + 14) {
        it.taken = true;
        if (it.kind === 'star') { this.stars++; this.events.push('star'); }
        else { this.balloon = BALLOON_T; this.events.push('balloon'); }
      }
    }
    if (this.y < this.top) {
      this.top = this.y;
      const z = zoneAt(this.meters);
      if (z !== this.zone) { this.zone = z; this.events.push('zone'); }
    }
    // camera: keep the bun in the upper-middle; it never scrolls back down
    const want = this.y - this.view * 0.45;
    if (want < this.camY) this.camY = want;
    if (this.y - BUN_R > this.camY + this.view) { this.alive = false; this.events.push('fall'); return; }
    // tidy up below the view, top up above it
    const floor = this.camY + this.view + 80;
    this.plats = this.plats.filter(p => p.y < floor && p.broken < 0.6);
    this.items = this.items.filter(i => i.y < floor && !i.taken);
    this.fill();
  }

  private land(p: Plat) {
    this.y = p.y - BUN_R;
    this.squash = 1;
    if (p.kind === 'storm') { p.broken = 0.001; this.stomps++; this.vy = BOUNCE; this.events.push('stomp'); return; }
    if (p.spring) { this.vy = SPRING; this.events.push('spring'); }
    else { this.vy = BOUNCE; this.events.push(p.kind === 'puff' ? 'puff' : 'bounce'); }
    if (p.kind === 'puff') p.broken = 0.001;
    // a cloud bounced on too many times in a row turns puffy, so nobody can wait in one place forever
    this.streak = p.id === this.lastLand ? this.streak + 1 : 1;
    this.lastLand = p.id;
    if (this.streak >= 5 && (p.kind === 'cloud' || p.kind === 'drift')) { p.kind = 'puff'; p.vx = 0; p.spring = false; }
  }

  /** First bounce: launches the bun from the starting cloud. */
  start() { if (this.started) return; this.started = true; this.vy = BOUNCE; this.squash = 1; this.events.push('bounce'); }
  drain() { const e = this.events; this.events = []; return e; }
}

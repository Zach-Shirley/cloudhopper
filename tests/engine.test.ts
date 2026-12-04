import { describe, expect, it } from 'vitest';
import { BOUNCE, MAX_GAP, Sky, W, wrapDx, zoneAt, type Plat } from '../src/engine';

const DT = 1 / 120;
function run(s: Sky, secs: number, each?: () => void) { for (let t = 0; t < secs; t += DT) { each?.(); s.step(DT); if (!s.alive) break; } }

/** A simple pilot: after each landing, steer toward the next chain cloud above. */
function pilot(s: Sky) {
  let base = 0;
  let target: Plat | undefined;
  const pick = () => {
    target = s.plats.filter(p => p.chain && p.y < base - 1).sort((a, b) => b.y - a.y)[0];
  };
  pick();
  return () => {
    // the most recent landing sets the base height
    if (s.vy === BOUNCE || s.squash === 1) { base = s.y + 16; pick(); }
    if (!target || !s.plats.includes(target)) pick();
    // falling past the target (after a spring or balloon): aim for the next chain cloud below instead
    // rising past the target (spring or balloon): pick the cloud just under where the bounce will peak
    if (s.vy < 0 && target && target.y > s.y + 16 && s.balloon <= 0) {
      const apex = s.y - (s.vy * s.vy) / 3000;
      const land = s.plats.filter(p => p.chain && p.y > apex + 40).sort((a, b) => a.y - b.y)[0];
      if (land) target = land;
    }
    if (s.vy > 0 && target && (target.y < s.y + 16 || target.y > s.camY + s.view - 10)) {
      const below = s.plats.filter(p => p.chain && p.y > s.y + 16 && p.y < s.camY + s.view - 10).sort((a, b) => a.y - b.y)[0];
      if (below) target = below;
    }
    if (!target) { s.steer = 0; return; }
    const dx = wrapDx(s.x, target.x);
    s.steer = Math.abs(dx) < 6 ? 0 : Math.sign(dx);
  };
}

describe('bouncing', () => {
  it('waits on the first cloud until started, then bounces', () => {
    const s = new Sky(1);
    run(s, 1);
    expect(s.alive).toBe(true);
    expect(s.y).toBe(-40);
    s.start();
    run(s, 0.3);
    expect(s.y).toBeLessThan(-150);
    run(s, 0.6);
    expect(s.drain()).toContain('bounce');
  });
  it('wraps around the sides', () => {
    const s = new Sky(2);
    s.steer = -1;
    run(s, 1.5);
    expect(s.x).toBeGreaterThanOrEqual(0);
    expect(s.x).toBeLessThan(W);
    expect(wrapDx(350, 10)).toBe(20);
    expect(wrapDx(10, 350)).toBe(-20);
  });
  it('falling past the bottom of the view ends the run', () => {
    const s = new Sky(3);
    s.start();
    s.plats = [];
    run(s, 4);
    expect(s.alive).toBe(false);
    expect(s.drain()).toContain('fall');
  });
  it('a puff breaks after one bounce and a spring launches higher', () => {
    const s = new Sky(4);
    s.start();
    s.plats = [{ id: 1, x: s.x, y: 0, w: 60, kind: 'puff', vx: 0, broken: 0, spring: false, chain: true }];
    run(s, 1.2);
    expect(s.drain()).toContain('puff');
    expect(s.plats.length === 0 || s.plats[0].broken > 0 || s.plats[0].id !== 1).toBe(true);
    const t = new Sky(5);
    t.start();
    t.plats = [{ id: 1, x: t.x, y: 0, w: 60, kind: 'cloud', vx: 0, broken: 0, spring: true, chain: true }];
    let top = 0;
    run(t, 2, () => { top = Math.min(top, t.y); });
    expect(top).toBeLessThan(-550);
  });
  it('storm clouds zap from the side or below but can be stomped from above', () => {
    const s = new Sky(6);
    s.start();
    s.plats = [{ id: 9, x: s.x, y: -120, w: 54, kind: 'storm', vx: 0, broken: 0, spring: false, chain: false }];
    run(s, 1);
    expect(s.alive).toBe(false);
    expect(s.drain()).toContain('zap');
    const t = new Sky(7);
    t.start();
    t.plats = [{ id: 9, x: t.x, y: 0, w: 54, kind: 'storm', vx: 0, broken: 0, spring: false, chain: false }];
    run(t, 1.2);
    expect(t.drain()).toContain('stomp');
    expect(t.stomps).toBe(1);
  });
  it('stars and zones add up', () => {
    expect(zoneAt(0)).toBe(0);
    expect(zoneAt(160)).toBe(1);
    expect(zoneAt(1200)).toBe(4);
    const s = new Sky(8);
    s.start();
    s.items = [{ id: 1, x: s.x, y: -150, kind: 'star', taken: false }];
    run(s, 0.4);
    expect(s.stars).toBe(1);
    expect(s.score).toBe(s.meters + 10);
  });
});

describe('fair skies', () => {
  it('chain clouds are never further apart than a bounce can reach', () => {
    const s = new Sky(11);
    s.camY = -PX(1200); s.fill();
    const chain = s.plats.filter(p => p.chain).sort((a, b) => b.y - a.y);
    for (let i = 1; i < chain.length; i++) expect(chain[i - 1].y - chain[i].y).toBeLessThanOrEqual(MAX_GAP + 0.001);
    expect(MAX_GAP).toBeLessThan((BOUNCE * BOUNCE) / (2 * 1500) - 20);
  });
  it('storm clouds keep clear of the path', () => {
    const s = new Sky(12);
    s.camY = -PX(1500); s.fill();
    const chain = s.plats.filter(p => p.chain).sort((a, b) => b.y - a.y);
    for (const st of s.plats.filter(p => p.kind === 'storm')) {
      const above = chain.find(c => c.y < st.y)!, below = [...chain].reverse().find(c => c.y > st.y)!;
      expect(Math.abs(wrapDx(st.x, above.x))).toBeGreaterThanOrEqual(90);
      expect(Math.abs(wrapDx(st.x, below.x))).toBeGreaterThanOrEqual(90);
    }
  });
  it('storm clouds do show up higher in the sky', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = new Sky(seed);
      s.camY = -PX(1000); s.fill();
      expect(s.plats.filter(p => p.kind === 'storm').length).toBeGreaterThanOrEqual(2);
    }
  });
  it('a cloud bounced on five times in a row turns puffy, so idling ends', () => {
    const s = new Sky(9);
    s.start();
    run(s, 30);
    expect(s.alive).toBe(false);
  });
  for (const seed of [21, 22, 23]) {
    it(`a simple pilot climbs past 1000 m (seed ${seed})`, () => {
      const s = new Sky(seed);
      s.start();
      const fly = pilot(s);
      run(s, 400, () => { fly(); if (s.meters > 1000) s.alive = false; });
      expect(s.meters).toBeGreaterThan(1000);
    });
  }
});

function PX(m: number) { return m * 10; }

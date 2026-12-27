/**
 * Property test of `outlinesOverlap` against dense sampling: the nearest approach of one outline's points to the
 * other's, measured as how far into it they lie. Pairs within a sampling step of touching are left out.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { boxAround, centerOf, type LoupeOutline, outlinesOverlap } from './reticle';
import { coord, runs, tally, timeoutFor } from './pbt.fixture';

const RUNS = 300;
const STEPS = 720;

const side = fc.double({ min: 10, max: 100, noNaN: true });
const outline: fc.Arbitrary<LoupeOutline> = fc.record({ x: coord(70), y: coord(70), w: side, h: side, shape: fc.constantFrom('circle' as const, 'square' as const) })
  .map(({ x, y, w, h, shape }) => ({ box: boxAround({ x, y }, w, h), shape }));

/** How far out from `o`'s center `(x, y)` lies: 1 on its rim. */
function depth(o: LoupeOutline, x: number, y: number): number {
  const c = centerOf(o.box);
  const [u, v] = [Math.abs(x - c.x) / (o.box.width / 2), Math.abs(y - c.y) / (o.box.height / 2)];
  return o.shape === 'square' ? Math.max(u, v) : Math.hypot(u, v);
}

/** The least depth in `b` of `a`'s center and points along its rim. */
function reach(a: LoupeOutline, b: LoupeOutline): number {
  const c = centerOf(a.box);
  let least = depth(b, c.x, c.y);
  for (let i = 0; i < STEPS; i++) {
    const t = (2 * Math.PI * i) / STEPS;
    const k = a.shape === 'square' ? 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))) : 1;
    least = Math.min(least, depth(b, c.x + (k * Math.cos(t) * a.box.width) / 2, c.y + (k * Math.sin(t) * a.box.height) / 2));
  }
  return least;
}

describe('outlinesOverlap', () => {
  it('agrees with points sampled along both rims, in either order', async () => {
    const seen = tally();
    await fc.assert(fc.property(outline, outline, (a, b) => {
      const least = Math.min(reach(a, b), reach(b, a));
      const got = outlinesOverlap(a, b);
      if (Math.abs(least - 1) < 0.1) { seen.count('near touching'); return; }
      expect(got).toBe(least < 1);
      expect(outlinesOverlap(b, a)).toBe(got);
      seen.count(got ? 'overlapping' : 'apart');
    }), runs(RUNS));
    seen.atLeast('overlapping', RUNS / 5);
    seen.atLeast('apart', RUNS / 10);
  }, timeoutFor(RUNS, 5));
});

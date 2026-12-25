import { describe, expect, it } from 'vitest';
import { offsetOutline } from '../composeOutline';
import { SHAPES } from './index';
import type { BaseSampler } from '../bases/types';

type Pt = { x: number; y: number };

/** The points of a path drawn only with M and L, in CSS px for a `w` by `h` box. */
function pointsOf(d: string, w: number, h: number): Pt[] {
  return [...d.matchAll(/[ML] (-?[\d.e-]+) (-?[\d.e-]+)/g)].map((m) => ({ x: (Number(m[1]) * w) / 100, y: (Number(m[2]) * h) / 100 }));
}

function distanceToSegments(p: Pt, poly: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ex = b.x - a.x, ey = b.y - a.y;
    const l2 = ex * ex + ey * ey;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / l2)) : 0;
    best = Math.min(best, Math.hypot(p.x - a.x - t * ex, p.y - a.y - t * ey));
  }
  return best;
}

function insidePoly(p: Pt, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * The least distance, in CSS px, from the focus ring round `body` to it: at the ring's own points, and
 * along the straight pieces between them.
 */
function leastGap(body: BaseSampler, w: number, h: number): { atPoints: number; between: number; inside: number; where: string } {
  const outline = pointsOf(body.bodyPath, w, h);
  const ring = pointsOf(offsetOutline(body, 2, { width: w, height: h }), w, h);
  let atPoints = Infinity;
  let between = Infinity;
  let inside = 0;
  let where = '';
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    atPoints = Math.min(atPoints, distanceToSegments(a, outline));
    for (let k = 0; k < 4; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / 4, y: a.y + ((b.y - a.y) * k) / 4 };
      const d = distanceToSegments(p, outline);
      if (d < between) [between, where] = [d, `at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`];
      if (insidePoly(p, outline)) inside++;
    }
  });
  return { atPoints, between, inside, where };
}

/** What the ring's path rounds its points to, 0.001 of the viewBox, can cost at 200 px across. */
const ROUNDING = 2e-3;
/** How much nearer the middle of a straight piece of the ring may come: offsetOutline halves any piece that comes nearer. */
const PIECE_SLACK = 5e-3;

function expectClear({ atPoints, between, inside, where }: ReturnType<typeof leastGap>, label: string) {
  expect(inside, label).toBe(0);
  expect(atPoints, label).toBeGreaterThanOrEqual(2 - ROUNDING);
  expect(between, `${label} ${where}`).toBeGreaterThanOrEqual(2 - PIECE_SLACK - ROUNDING);
}

const OWN = (Object.keys(SHAPES) as (keyof typeof SHAPES)[]).filter((name) => SHAPES[name].build && SHAPES[name].Component);

describe('the focus ring of a shape that draws its own outline', () => {
  it('is offered by every shape that draws its own outline', () => {
    expect([...OWN].sort()).toEqual(['crest', 'notched', 'receipt', 'shield', 'sparkler', 'starburst', 'urn', 'wood']);
  });

  for (const name of OWN) {
    for (const [w, h] of [[60, 24], [120, 24], [60, 32], [200, 32]] as const) {
      it(`${name} keeps a full 2 px from the body at ${w} by ${h}, concave corners too`, () => {
        const m = SHAPES[name];
        expectClear(leastGap(m.build!(m.defaults ?? {}, w, h), w, h), `${name} ${w}x${h}`);
      });
    }
  }

  it('keeps its 2 px round a rounded starburst, a spiky sparkler, and a receipt with teeth narrower than the ring', () => {
    const cases = [
      ['starburst', { erosion: 0.6 }], ['sparkler', { points: 6, innerR: 20 }], ['starburst', { points: 24 }], ['receipt', { tearDepth: 12, teeth: 20 }],
    ] as const;
    for (const [name, params] of cases) {
      for (const h of [24, 32]) {
        expectClear(leastGap(SHAPES[name].build!(params, 80, h), 80, h), `${name} ${h}`);
      }
    }
  });
});

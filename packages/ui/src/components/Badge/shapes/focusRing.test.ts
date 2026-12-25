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

/** The least distance, in CSS px, from the focus ring round `body` to it, along the whole ring. */
function leastGap(body: BaseSampler, w: number, h: number): { gap: number; inside: number } {
  const outline = pointsOf(body.bodyPath, w, h);
  const ring = pointsOf(offsetOutline(body, 2, { width: w, height: h }), w, h);
  let gap = Infinity;
  let inside = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    for (let k = 0; k < 4; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / 4, y: a.y + ((b.y - a.y) * k) / 4 };
      gap = Math.min(gap, distanceToSegments(p, outline));
      if (insidePoly(p, outline)) inside++;
    }
  });
  return { gap, inside };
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
        const { gap, inside } = leastGap(m.build!(m.defaults ?? {}, w, h), w, h);
        expect(inside).toBe(0);
        expect(gap).toBeGreaterThanOrEqual(2 - 1e-3);
      });
    }
  }

  it('keeps its 2 px round a rounded starburst and a spiky sparkler', () => {
    for (const [name, params] of [['starburst', { erosion: 0.6 }], ['sparkler', { points: 6, innerR: 20 }], ['starburst', { points: 24 }]] as const) {
      for (const h of [24, 32]) {
        const { gap, inside } = leastGap(SHAPES[name].build!(params, 80, h), 80, h);
        expect(inside, `${name} ${h}`).toBe(0);
        expect(gap, `${name} ${h}`).toBeGreaterThanOrEqual(2 - 1e-3);
      }
    }
  });
});

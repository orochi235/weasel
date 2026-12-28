import { describe, expect, it } from 'vitest';
import { evalSeg } from '../booleans/contourSegments';
import type { Point } from '../paths/cubicMath';
import { segmentCrossings } from './segmentIntersections';

type Curve = Point[];
const curve = (...c: number[]): Curve => c.flatMap((x, i) => (i % 2 ? [] : [{ x, y: c[i + 1] }]));

/** The same pair under moves and scales that should not change where they meet. */
const placements: [string, number, number][] = [
  ['where given', 1, 0], ['far from the origin', 1, 1e6], ['far the other way', 1, -123456.7],
  ['scaled up', 1000, 0], ['scaled down', 0.02, 0],
];

function meets(a: Curve, b: Curve, want: [number, number][]): void {
  for (const [where, scale, shift] of placements) {
    const place = (s: Curve): Curve => s.map((p) => ({ x: p.x * scale + shift, y: p.y * scale - shift }));
    for (const swap of [false, true]) {
      const pa = place(a), pb = place(b);
      const hits = (swap ? segmentCrossings(pb, pa).map((h) => ({ ...h, ta: h.tb, tb: h.ta })) : segmentCrossings(pa, pb))
        .sort((p, q) => p.ta - q.ta);
      const read = hits.map((h) => [h.ta, h.tb]);
      const label = `${where}${swap ? ', swapped' : ''}: ${JSON.stringify(read)}`;
      expect(hits.length, label).toBe(want.length);
      hits.forEach((h, i) => {
        expect(Math.abs(h.ta - want[i][0]), label).toBeLessThan(1e-6);
        expect(Math.abs(h.tb - want[i][1]), label).toBeLessThan(1e-6);
        const p = evalSeg(pa, h.ta), q = evalSeg(pb, h.tb);
        expect(Math.hypot(p.x - q.x, p.y - q.y), label).toBeLessThanOrEqual(1e-12 * (Math.abs(shift) + 200 * scale));
      });
    }
  }
}

describe('two curves', () => {
  it('meet once where they touch, between the places subdivision looks', () => {
    meets(curve(0, 1, 3, -2, 6, 4), curve(0, -1, 3, 2, 6, -4), [[1 / 3, 1 / 3]]);
  });

  it('do not meet where only their chords overlap', () => {
    meets(curve(0, 0, 50, 0, 100, 0), curve(25, 0, 75, 0.00008, 125, 0), [[0.25, 0]]);
  });

  it('do not meet a hair apart', () => {
    meets(curve(0, 1, 3, -2, 6, 4), curve(0, -1.0001, 3, 1.9999, 6, -4.0001), []);
  });

  it('meet twice a hair past touching', () => {
    // y = 9t² − 6t + 1 against its mirror, moved up by twice 1e-6: they cross where (3t − 1)² = 1e-6.
    meets(curve(0, 1, 3, -2, 6, 4), curve(0, -1 + 2e-6, 3, 2 + 2e-6, 6, -4 + 2e-6), [[(1 - 1e-3) / 3, (1 - 1e-3) / 3], [(1 + 1e-3) / 3, (1 + 1e-3) / 3]]);
  });

  it('meet where one ends on the other, its handle sitting on that end', () => {
    meets(curve(0, 0, 4, 8, 8, 0), curve(4, 4, 4, 4, 6, 20, 9, 30), [[0.5, 0]]);
  });

  it('meet once where one crosses the other along its tangent', () => {
    // y = x³ against y = 0 traced by a quadratic, which reaches x = 0 where t² − 5t + 2 = 0.
    meets(curve(-3, -27, -1, 27, 1, -27, 3, 27), curve(-2, 0, 0.5, 0, 2, 0), [[0.5, (5 - Math.sqrt(17)) / 2]]);
  });
});

it('keeps parallel quadratics disjoint after translation', () => {
  for (const x of [0, 1e8, -1e8]) {
    expect(segmentCrossings(curve(x, 0, x + 5, 0, x + 10, 0),
      curve(x, 5e-5, x + 5, 5e-5, x + 10, 5e-5))).toEqual([]);
  }
});

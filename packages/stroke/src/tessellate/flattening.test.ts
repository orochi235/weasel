import { describe, it, expect } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import { extractPolylines } from '@weasel-js/geom/tessellate';
import { tessellateStroke } from './stroke';
import { strokeFlattening } from './flattening';

// The reported shape: its closing curve ends in a tight bend, which a 12-wide
// stroke drew as visible facets.
const path = pathFromD(
  'M288.02124 332.57312L591.342224 515.030945C591.342224 515.030945 242.15564 630.167175 241.057632 624.643799'
  + 'C239.959641 619.120422 430.260345 579.655945 330.058868 433.518829'
  + 'C229.857391 287.381653 288.02124 332.57312 288.02124 332.57312Z',
);

const vertexCount = (width: number) =>
  tessellateStroke(path, { paint: { color: '#000' }, width, join: 'bevel' }).vertices.length / 2;

describe('stroke flattening', () => {
  it('flattens a thick stroke more finely than a thin one', () => {
    expect(vertexCount(12)).toBeGreaterThan(vertexCount(1));
  });

  it('holds the edges to the tolerance only once half the widest width passes it', () => {
    expect(strokeFlattening(0.5, 1).offset).toBeUndefined();
    expect(strokeFlattening(0.5, 1.2).offset).toBe(0.6);
    expect(strokeFlattening(0.5, 1, [1, 4]).offset).toBe(2);
  });

  /** 64 gentle bends in a row, each one curve from `(3i, 0)` to `(3i + 3, 0)`. */
  const waves = (() => {
    let d = 'M0 0';
    for (let i = 0; i < 64; i++) d += `C${i * 3 + 1} 0.3 ${i * 3 + 2} 0.3 ${i * 3 + 3} 0`;
    return d;
  })();

  it('flattens gentle bends on the fill\'s vertices even when the stroke is thick', () => {
    const closed = pathFromD(`${waves}Z`);
    expect(extractPolylines(closed, strokeFlattening(0.5, 4))).toEqual(extractPolylines(closed));
  });

  it('flattens only the curves at a thick stroke\'s open ends past the fill\'s vertices', () => {
    const open = pathFromD(waves);
    const [fill] = extractPolylines(open);
    const [stroke] = extractPolylines(open, strokeFlattening(0.5, 4));
    const xs = (points: readonly number[]) => points.filter((_, i) => i % 2 === 0);
    const added = xs(stroke!.points).filter((x) => !xs(fill!.points).includes(x));
    expect(added).toEqual([1.5, 190.5]);
    expect(stroke!.points).toHaveLength(fill!.points.length + 4);
  });

  it('flattens a thin stroke on the same vertices as its fill', () => {
    expect(extractPolylines(path, strokeFlattening(0.5, 1))).toEqual(extractPolylines(path));
  });

  describe('under a metric', () => {
    const metric = { p: 4, q: 0, r: 0.25 };
    const bend = pathFromD('M0 0 Q0.5 5 0 10');

    it('judges the edges through the metric, so the first chord leaves along the curve as the metric sees it', () => {
      const [pl] = extractPolylines(bend, strokeFlattening(1, 10, undefined, metric));
      const p = pl!.points;
      expect(p.length).toBeGreaterThan(4);
      // In the metric's space the curve leaves along P·(1, 10) ∝ (2, 1.25).
      const dx = p[2]! - p[0]!, dy = p[3]! - p[1]!;
      const mx = metric.p * dx, my = metric.r * dy;
      const cos = (mx * 2 + my * 1.25) / (Math.hypot(mx, my) * Math.hypot(2, 1.25));
      expect(Math.acos(cos) * 180 / Math.PI).toBeLessThan(20);
    });

    it('keeps the fill\'s vertices, adding only between them', () => {
      const [fill] = extractPolylines(bend, { flattenTolerance: 1 });
      const [stroke] = extractPolylines(bend, strokeFlattening(1, 10, undefined, metric));
      const pairs = (q: readonly number[]) => q.reduce<string[]>((out, v, i) => (i % 2 ? [...out, `${q[i - 1]},${v}`] : out), []);
      for (const at of pairs(fill!.points)) expect(pairs(stroke!.points)).toContain(at);
    });

    it('holds the edges only once the widest reach in world passes the tolerance', () => {
      // Half of 0.4 in the metric is at most 0.8 out in world.
      expect(strokeFlattening(1, 0.4, undefined, metric).offset).toBeUndefined();
      expect(strokeFlattening(0.5, 0.4, undefined, metric)).toMatchObject({ offset: 0.2, offsetSpace: metric });
    });

    it('flattens a stroked bend more finely than the same stroke with no metric', () => {
      const plain = tessellateStroke(bend, { paint: { color: '#000' }, width: 10 }, { flattenTolerance: 1 });
      const stretched = tessellateStroke(bend, { paint: { color: '#000' }, width: 10 }, { flattenTolerance: 1, metric });
      expect(stretched.vertices.length).toBeGreaterThan(plain.vertices.length);
    });
  });
});

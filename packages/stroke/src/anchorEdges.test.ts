import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { PathBuilder, pathContainsPoint, type Path } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { strokeEdgesAtAnchors, type AnchorNormal } from './anchorEdges';
import { strokeToPath } from './strokeToPath';
import { pathOf, polyline, runs, tally, timeoutFor } from './pbt.fixture';

const R = Math.SQRT1_2;
const stroke: Stroke = { paint: { color: '#000' }, width: 20 };
/** Right along the top, then down: the corner at (100, 0) turns toward the right edge, its outside up and right. */
const CORNER = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).build();
const AT: AnchorNormal = { at: { x: 100, y: 0 }, normal: { x: -R, y: R } };
const corner = (more: Partial<Stroke>, path: Path = CORNER) => strokeEdgesAtAnchors(path, { ...stroke, ...more }, [null, AT, null])[1]!;

describe('strokeEdgesAtAnchors', () => {
  it('reaches the outline as each join draws it, and where the inner edges meet', () => {
    expect(corner({ join: 'miter' }).left).toBeCloseTo(10 * Math.SQRT2, 5);
    expect(corner({ join: 'round' }).left).toBeCloseTo(10, 1);
    expect(corner({ join: 'bevel' }).left).toBeCloseTo(10 * R, 5);
    expect(corner({ join: 'miter', miterLimit: 1 }).left).toBeCloseTo(10 * R, 5);
    for (const join of ['miter', 'round', 'bevel'] as const) expect(corner({ join }).right).toBeCloseTo(10 * Math.SQRT2, 5);
  });

  it('bevels a mitered corner whose edges taper past the threshold, as the ribbon does', () => {
    expect(corner({ vertexWidths: [2, 20, 2] }).left).toBeCloseTo(10 * R, 5);
    expect(corner({ vertexWidths: [2, 20, 2], varyingWidthJoinThreshold: 100 }).left).toBeGreaterThan(13);
  });

  it('reads the anchor itself where a neighboring edge passes nearer it', () => {
    const line = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(20, 0).build();
    const at = (x: number): AnchorNormal => ({ at: { x, y: 0 }, normal: { x: 0, y: 1 } });
    const edges = strokeEdgesAtAnchors(line, { ...stroke, vertexWidths: [2, 40, 2] }, [at(0), at(10), at(20)]);
    expect(edges[1]!.left).toBeCloseTo(20, 5);
    expect(edges[0]).toEqual({ left: 1, right: 1 });
  });

  it('answers null for an anchor the trim leaves undrawn', () => {
    const ends: AnchorNormal[] = [0, 100].map((x) => ({ at: { x, y: 0 }, normal: { x: 0, y: 1 } }));
    const line = new PathBuilder().moveTo(0, 0).lineTo(100, 0).build();
    expect(strokeEdgesAtAnchors(line, { ...stroke, trim: { start: 0.5 } }, ends)).toEqual([null, { left: 10, right: 10 }]);
  });

  it('gives an aligned stroke the side it inks', () => {
    const square = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();
    const inner = strokeEdgesAtAnchors(square, { ...stroke, align: 'inner' }, [null, AT, null, null])[1]!;
    expect(inner.left).toBe(0);
    expect(inner.right).toBeCloseTo(20 * Math.SQRT2, 5);
  });

  it('measures a cut corner to the ink of its cut, from a path with an origin too', () => {
    const cut = { ...CORNER, corners: [null, { shape: 'bevel', radius: 40 }, null] } as Path;
    // The bevel's middle is 20√2 in from the corner.
    const far = { ...cut, origin: { x: 1000, y: 0 } } as Path;
    for (const [path, x] of [[cut, 100], [far, 1100]] as const) {
      const { left, right } = strokeEdgesAtAnchors(path, { ...stroke, width: 4 }, [null, { ...AT, at: { x, y: 0 } }, null])[1]!;
      expect(right).toBeCloseTo(20 * Math.SQRT2 + 2, 4);
      expect(left).toBeCloseTo(2 - 20 * Math.SQRT2, 4);
    }
  });

  it('ends on the outline at every corner of a random path: ink just short of it, none just past where nothing overlaps', () => {
    const seen = tally();
    const shape = fc.boolean().chain((closed) => polyline({ closed, maxLength: 3, limit: 100 }).map((pts) => ({ pts, closed })));
    const join = fc.constantFrom<NonNullable<Stroke['join']>>('miter', 'round', 'bevel');
    fc.assert(fc.property(shape, fc.integer({ min: 4, max: 40 }), join, ({ pts, closed }, w, j) => {
      const path = pathOf(pts, closed);
      const s: Stroke = { paint: { color: '#000' }, width: w / 4, join: j };
      const n = pts.length;
      const normals = pts.map((p, i): AnchorNormal | null => {
        const a = pts[(i - 1 + n) % n]!, b = pts[(i + 1) % n]!;
        if (!closed && (i === 0 || i === n - 1)) return null;
        const la = Math.hypot(p.x - a.x, p.y - a.y), lb = Math.hypot(b.x - p.x, b.y - p.y);
        const tx = (p.x - a.x) / la + (b.x - p.x) / lb, ty = (p.y - a.y) / la + (b.y - p.y) / lb;
        const len = Math.hypot(tx, ty);
        return len > 0.2 && Math.min(la, lb) > 4 * w ? { at: p, normal: { x: -ty / len, y: tx / len } } : null;
      });
      const edges = strokeEdgesAtAnchors(path, s, normals);
      const ink = strokeToPath(path, s, { flattenTolerance: 1e-3 });
      normals.forEach((a, i) => {
        if (!a) return;
        for (const [side, sign] of [['right', 1], ['left', -1]] as const) {
          const probe = (t: number) => pathContainsPoint(ink, a.at.x + sign * a.normal.x * t, a.at.y + sign * a.normal.y * t);
          const d = edges[i]![side];
          expect(probe(d * 0.95), `${side} of ${i}, short of ${d}`).toBe(true);
          // Only a three-point open path has no other piece to lie across the probe.
          if (n === 3 && !closed) { expect(probe(d * 1.05 + 0.01), `${side} of ${i}, past ${d}`).toBe(false); seen.hit(); }
        }
      });
    }), runs(200));
    seen.atLeast(0.05, 200);
  }, timeoutFor(200, 20));
});

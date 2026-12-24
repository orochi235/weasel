import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { pathContainsPoint } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { strokeEdgesAtAnchors, type AnchorNormal } from './anchorEdges';
import { strokeToPath } from './strokeToPath';
import { pathOf, polyline, runs, tally, timeoutFor } from './pbt.fixture';

describe('strokeEdgesAtAnchors, property', () => {
  it('ends on the outline at every corner: ink just short of it, and none just past it where nothing overlaps', async () => {
    const seen = tally();
    const shape = fc.boolean().chain((closed) => polyline({ closed, maxLength: 3, limit: 100 }).map((pts) => ({ pts, closed })));
    const join = fc.constantFrom<NonNullable<Stroke['join']>>('miter', 'round', 'bevel');
    await fc.assert(fc.property(shape, fc.integer({ min: 4, max: 40 }), join, ({ pts, closed }, w, j) => {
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

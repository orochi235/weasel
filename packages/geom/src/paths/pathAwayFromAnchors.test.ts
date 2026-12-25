import { describe, expect, it } from 'vitest';
import type { PolygonPath } from '../path';
import { PATH_Z } from '../commands';
import { pathFromD } from './pathFromD';
import { pathAwayFromAnchors } from './pathAwayFromAnchors';
import { cubicPointAt } from './cubicMath';
import { nearestSegmentT, pathToAnchors, type PenAnchor } from './anchors';
import { resolveCorners } from './corners';
import type { CornerSpec } from './cornerSpec';

const coords = (p: PolygonPath) => Array.from(p.coords);
/** The point at `t` on the span from `a` to `b`, a straight one parameterized along its length as `nearestSegmentT`
 *  reports it. */
const pointOn = (a: PenAnchor, b: PenAnchor, t: number) => (a.outHandle || b.inHandle
  ? cubicPointAt(a, a.outHandle ?? a, b.inHandle ?? b, b, t)
  : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const cmds = (p: PolygonPath) => Array.from(p.commands);

describe('pathAwayFromAnchors', () => {
  it('drops a moving anchor and the segments at it', () => {
    const r = pathAwayFromAnchors(pathFromD('M0 0 H10 H20 H30'), [1]);
    expect(coords(r.path)).toEqual([20, 0, 30, 0]);
    expect(r.anchors).toEqual([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 0 }]);
  });

  it('opens a closed subpath at the moving anchor', () => {
    const r = pathAwayFromAnchors(pathFromD('M0 0 H10 V10 H0 Z'), [0]);
    expect(coords(r.path)).toEqual([10, 0, 10, 10, 0, 10]);
    expect(cmds(r.path)).not.toContain(PATH_Z);
  });

  it('leaves a subpath with no moving anchor whole', () => {
    const r = pathAwayFromAnchors(pathFromD('M0 0 H10 M0 20 H10'), [0]);
    expect(coords(r.path)).toEqual([0, 20, 10, 20]);
  });

  describe('beside a corner', () => {
    const round = { shape: 'round', radius: 20 } as const;
    // A(0,0) B(100,0) C(100,100) D(200,100), open.
    const zig = (corners: (CornerSpec | null)[]) => ({ ...pathFromD('M0 0 H100 V100 H200'), corners });

    it('drops the edge a corner beside a moving anchor trims, and keeps the edges no corner change reaches', () => {
      const r = pathAwayFromAnchors(zig([null, round, null, null]), [0]);
      expect(coords(r.path)).toEqual([100, 100, 200, 100]);
      expect(r.anchors).toEqual([{ x: 100, y: 0 }, { x: 100, y: 100 }, { x: 200, y: 100 }]);
    });

    it('carries the change on through a run of corners sharing edges', () => {
      const r = pathAwayFromAnchors(zig([null, round, round, null]), [0]);
      expect(coords(r.path)).toEqual([]);
      expect(r.anchors).toHaveLength(3);
    });

    it('keeps a corner no change reaches inside a kept run', () => {
      const square = { ...pathFromD('M0 0 H100 V100 H0 Z'), corners: [null, null, round, null] };
      const r = pathAwayFromAnchors(square, [0]);
      expect(coords(r.path)).toEqual([100, 0, 100, 100, 0, 100]);
      expect(r.path.corners?.[1]).toEqual(round);
      expect(r.path.corners?.[0] ?? null).toBeNull();
    });

    it('keeps only runs the drawn path holds before and after the move', () => {
      const big = { shape: 'round', radius: 60 } as const;
      const cases: { corners: (CornerSpec | null)[]; moved: [number, number] }[] = [
        { corners: [null, round, null, null], moved: [0, -80] },
        { corners: [null, round, round, null], moved: [-50, 40] },
        { corners: [null, big, big, null], moved: [60, -10] },
      ];
      for (const { corners, moved } of cases) {
        const before = zig(corners);
        const after = { ...pathFromD(`M${moved[0]} ${moved[1]} L100 0 V100 H200`), corners };
        const kept = pathAwayFromAnchors(before, [0]).path;
        for (const drawn of [before, after]) {
          const target = pathToAnchors(resolveCorners(drawn));
          const runs = pathToAnchors(resolveCorners(kept));
          runs.anchors.forEach((sub) => {
            for (let i = 0; i + 1 < sub.length; i++) {
              const a = sub[i]!, b = sub[i + 1]!;
              for (const t of [0, 0.25, 0.5, 0.75, 1]) {
                const p = pointOn(a, b, t);
                const hit = nearestSegmentT(target.anchors, p.x, p.y, target.closed)!;
                const ends = target.anchors[hit.sub]!;
                const u = ends[hit.segIdx]!, v = ends[(hit.segIdx + 1) % ends.length]!;
                const q = pointOn(u, v, hit.t);
                expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(1e-3);
              }
            }
          });
        }
      }
    });
  });
});

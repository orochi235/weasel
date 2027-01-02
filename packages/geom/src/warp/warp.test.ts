import { describe, expect, it } from 'vitest';
import { PathBuilder } from '../paths/builder';
import type { PolygonPath } from '../path';
import { resolveCorners } from '../paths/corners';
import { hasCorners, withCorner } from '../paths/cornerSpec';
import { pathToAnchors } from '../paths/anchors';
import { nearestOnPath } from '../nearest';
import { PATH_C, PATH_L, PATH_M } from '../commands';
import { cubicPointAt, type Point } from '../paths/cubicMath';
import {
  bicubicMesh, bilinearQuad, coonsMesh, planeOver, clothOver, meshGridOver,
  moveWarpControl, projectiveQuad, resizeCloth, warpPath,
  type Quad,
} from './index';
import { applyPathWarp, pathWarpMap } from './pins';

const close = (p: Point, q: Point, eps = 1e-9) => {
  expect(p.x).toBeCloseTo(q.x, -Math.log10(eps));
  expect(p.y).toBeCloseTo(q.y, -Math.log10(eps));
};

const kite: Quad = [{ x: 0, y: 0 }, { x: 100, y: 10 }, { x: 120, y: 90 }, { x: -10, y: 80 }];

function square(x: number, y: number, s: number) {
  return new PathBuilder().moveTo(x, y).lineTo(x + s, y).lineTo(x + s, y + s).lineTo(x, y + s).close().build();
}

describe('quad maps', () => {
  it('send the unit square corners onto the quad, both of them', () => {
    const maps = [bilinearQuad(kite), projectiveQuad(kite)!];
    for (const m of maps) {
      close(m(0, 0), kite[0], 1e-6);
      close(m(1, 0), kite[1], 1e-6);
      close(m(1, 1), kite[2], 1e-6);
      close(m(0, 1), kite[3], 1e-6);
    }
  });

  it('keeps the square diagonal straight under the projective map, and bends it under the bilinear one', () => {
    const lineDev = (m: (u: number, v: number) => Point) => {
      const a = m(0, 0), b = m(1, 1), c = m(0.5, 0.5);
      return Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / Math.hypot(b.x - a.x, b.y - a.y);
    };
    expect(lineDev(projectiveQuad(kite)!)).toBeLessThan(1e-9);
    expect(lineDev(bilinearQuad(kite))).toBeGreaterThan(0.5);
  });

  it('has no projective map onto a quad folded over itself', () => {
    expect(projectiveQuad([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 100 }, { x: 100, y: 100 }])).toBeNull();
  });
});

describe('mesh maps', () => {
  const grid = meshGridOver({ x: 10, y: 20, width: 200, height: 100 }, 3, 4);

  it('map an even grid onto its own box', () => {
    for (const m of [bicubicMesh(grid), coonsMesh(grid)]) {
      close(m(0.37, 0.81), { x: 10 + 0.37 * 200, y: 20 + 0.81 * 100 }, 1e-9);
    }
  });

  it('pass through every grid point, a moved one included', () => {
    const points = [...grid.points];
    points[6] = { x: points[6].x + 15, y: points[6].y - 9 };
    const moved = { ...grid, points };
    for (const m of [bicubicMesh(moved), coonsMesh(moved)]) {
      close(m(1 / 4, 1 / 3), points[6], 1e-9);
      close(m(1, 1), points[points.length - 1], 1e-9);
    }
  });

  it('disagree inside a cell once a point diagonally beyond it moves', () => {
    // Row 0, column 1: in the bicubic surface's reach for the cell at row 1,
    // column 2, but on none of the grid lines bounding that cell.
    const points = [...grid.points];
    points[1] = { x: points[1].x - 40, y: points[1].y - 40 };
    const moved = { ...grid, points };
    const a = bicubicMesh(moved)(0.6, 0.5);
    const b = coonsMesh(moved)(0.6, 0.5);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1e-6);
  });
});

describe('warpPath', () => {
  it('keeps every anchor, at the point it maps to', () => {
    const map = (p: Point) => ({ x: p.x * 2 + 3, y: p.y + p.x * 0.5 });
    const out = warpPath(square(0, 0, 50), map);
    const anchors = pathToAnchors(out).anchors[0];
    expect(anchors.map(({ x, y }) => ({ x, y }))).toEqual([
      map({ x: 0, y: 0 }), map({ x: 50, y: 0 }), map({ x: 50, y: 50 }), map({ x: 0, y: 50 }),
    ]);
    // An affine map keeps every edge straight.
    expect(Array.from(out.commands).filter((c) => c === PATH_C)).toHaveLength(0);
  });

  it('refits a bent edge within the tolerance of the exact warp', () => {
    const line = new PathBuilder().moveTo(0, 0).lineTo(100, 0).build();
    const bend = (p: Point) => ({ x: p.x, y: 0.01 * p.x * (100 - p.x) });
    for (const tolerance of [0.05, 1]) {
      const out = warpPath(line, bend, { tolerance });
      expect(Array.from(out.commands)).toContain(PATH_C);
      for (let k = 0; k <= 50; k++) {
        const target = bend({ x: 2 * k, y: 0 });
        expect(nearestOnPath(out.commands, out.coords, target.x, target.y, { x: 0, y: 0 })!.distance).toBeLessThanOrEqual(tolerance + 1e-6);
      }
    }
  });

  it('keeps a straight edge straight when the map does', () => {
    const corners: Quad = [{ x: 0, y: 0 }, { x: 100, y: 20 }, { x: 90, y: 100 }, { x: 10, y: 80 }];
    const warp = { ...planeOver({ x: 0, y: 0, width: 100, height: 100 }, 'perspective'), corners };
    const diagonal = new PathBuilder().moveTo(0, 0).lineTo(100, 100).build();
    expect(Array.from(applyPathWarp(diagonal, warp).commands)).toEqual([PATH_M, PATH_L]);
  });
});

describe('a perspective warp of a path past its horizon', () => {
  // The projective map onto these corners divides by 1 + y.
  const warp = {
    ...planeOver({ x: 0, y: 0, width: 1, height: 1 }, 'perspective'),
    corners: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.75, y: 1 }, { x: 0.25, y: 1 }] as Quad,
  };
  const free = { ...warp, mode: 'free' as const };
  const line = (y0: number, y1: number) => new PathBuilder().moveTo(0.5, y0).lineTo(0.25, y1).build();
  const at = { x: 0.25, y: 0.5 };

  it('warps bilinearly a path that reaches the horizon or lies beyond it', () => {
    const bulge = new PathBuilder().moveTo(0, 0).curveTo(0, -1.4, 1, -1.4, 1, 0).build();
    for (const path of [line(-1, 0), line(-3, 0), line(-3, -2), bulge]) {
      expect(pathWarpMap(warp, path)(at)).toEqual(pathWarpMap(free, path)(at));
      expect(applyPathWarp(path, warp, 0.01)).toEqual(applyPathWarp(path, free, 0.01));
    }
  });

  it('stays projective for a path outside the box but short of it, though a handle reaches past', () => {
    const bulge = new PathBuilder().moveTo(0, 0).curveTo(0, -1.2, 1, -1.2, 1, 0).build();
    for (const path of [line(-0.5, 0), bulge]) {
      const p = pathWarpMap(warp, path)(at);
      close(p, { x: 1 / 3, y: 2 / 3 });
      expect(p).not.toEqual(pathWarpMap(free, path)(at));
    }
  });
});

describe('a warp of a path with rounded corners', () => {
  const rounded = (radius = 10) => withCorner(square(0, 0, 100), 0, { shape: 'round', radius });
  const strays = (out: PolygonPath, source: PolygonPath, map: (p: Point) => Point) => {
    const { anchors } = pathToAnchors(resolveCorners(source));
    const arc = anchors[0].find((a) => a.outHandle)!;
    const end = anchors[0][(anchors[0].indexOf(arc) + 1) % anchors[0].length];
    return Math.max(...Array.from({ length: 21 }, (_, k) => {
      const p = map(cubicPointAt(arc, arc.outHandle!, end.inHandle!, end, k / 20));
      return nearestOnPath(out.commands, out.coords, p.x, p.y, { x: 0, y: 0 })!.distance;
    }));
  };

  it('lands each corner as the curve the warp makes of it', () => {
    const stretch = { ...planeOver({ x: 0, y: 0, width: 100, height: 100 }), corners: [
      { x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 200 }, { x: 0, y: 200 },
    ] as Quad };
    const out = applyPathWarp(rounded(), stretch);
    expect(hasCorners(out)).toBe(false);
    expect(pathToAnchors(out).anchors[0]).toHaveLength(5);
    expect(strays(out, rounded(), ({ x, y }) => ({ x: 3 * x, y: 2 * y }))).toBeLessThan(0.5);
  });

  it('carries a corner beside a pin with the fill the pin pulls', () => {
    const pins = [{ from: { x: 20, y: 0 }, to: { x: 30, y: -15 } }, { from: { x: 90, y: 90 }, to: { x: 90, y: 90 } }];
    const source = rounded(20);
    const warp = { kind: 'pin' as const, pins };
    expect(strays(applyPathWarp(source, warp), source, pathWarpMap(warp, source))).toBeLessThan(0.6);
  });
});

describe('path warps', () => {
  const box = { x: 0, y: 0, width: 100, height: 50 };
  const area = square(0, 0, 50);

  it('start out as the identity', () => {
    const p = { x: 31, y: 17 };
    for (const w of [planeOver(box), planeOver(box, 'perspective'), clothOver(box, 2, 3), { kind: 'pin' as const, pins: [] }]) {
      close(pathWarpMap(w, area)(p), p, 1e-9);
    }
  });

  it('move a corner, a mesh point and a pin by index', () => {
    const d = moveWarpControl(planeOver(box), 2, { x: 130, y: 70 });
    close(pathWarpMap(d, area)({ x: 100, y: 50 }), { x: 130, y: 70 });
    const e = moveWarpControl(clothOver(box, 1, 1), 0, { x: -10, y: -10 });
    close(pathWarpMap(e, area)({ x: 0, y: 0 }), { x: -10, y: -10 });
    const p = moveWarpControl({ kind: 'pin', pins: [{ from: { x: 0, y: 0 }, to: { x: 0, y: 0 } }] }, 0, { x: 4, y: 4 });
    close(pathWarpMap(p, area)({ x: 10, y: 10 }), { x: 14, y: 14 });
  });

  it('resample a cloth warp at a new resolution without moving its grid points', () => {
    const e = moveWarpControl(clothOver(box, 2, 2), 4, { x: 60, y: 35 });
    const finer = resizeCloth(e as never, 4, 4);
    expect(finer.mesh.points).toHaveLength(25);
    close(finer.mesh.points[12], { x: 60, y: 35 }, 1e-9);
  });
});

it('warps the closing cubic of a single-anchor loop', () => {
  const loop = new PathBuilder().moveTo(0, 0).curveTo(100, 0, 0, 100, 0, 0).close().build();
  expect(pathToAnchors(loop).anchors[0]).toHaveLength(1);
  const warped = warpPath(loop, ({ x, y }) => ({ x, y }));
  expect(Array.from(warped.commands)).toContain(PATH_C);
});

it('keeps the stored corner on an isolated anchor', () => {
  const corner = { shape: 'round', radius: 10 } as const;
  const path = withCorner(new PathBuilder().moveTo(1, 2).build(), 0, corner);
  const warped = warpPath(path, ({ x, y }) => ({ x: x + 1, y }));
  expect(pathToAnchors(warped).anchors[0][0]).toMatchObject({ x: 2, y: 2, corner });
});

it('ignores an undrawn move on the perspective horizon', () => {
  const warp = planeOver({ x: 0, y: 0, width: 100, height: 100 }, 'perspective');
  warp.corners = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 100 }];
  const drawn = new PathBuilder().moveTo(0, 0).lineTo(100, 100).build();
  const withMove = new PathBuilder().moveTo(0, 0).lineTo(100, 100).moveTo(-100, 0).build();
  const point = { x: 50, y: 50 };
  close(pathWarpMap(warp, withMove)(point), pathWarpMap(warp, drawn)(point));
  expect(Number.isFinite(pathWarpMap(warp, withMove)({ x: -100, y: 0 }).x)).toBe(true);
});

it('keeps independent samples when a warp reuses its result', () => {
  const path = new PathBuilder().moveTo(0, 0).lineTo(100, 0).build();
  const scratch = { x: 0, y: 0 };
  const map = ({ x, y }: Point) => Object.assign(scratch, { x: x + 10, y });
  const anchors = pathToAnchors(warpPath(path, map)).anchors[0];
  expect(anchors.map(({ x }) => x)).toEqual([10, 110]);
});

it('preserves ordered travel through a collinear reversal', () => {
  const builder = () => new PathBuilder().moveTo(0, 0).curveTo(130, 0, -30, 0, 100, 0);
  for (const path of [builder().build(), builder().close().build()]) {
    const { anchors } = pathToAnchors(warpPath(path, (p) => p));
    expect(anchors[0].some((a, i, run) => i > 0 && a.x < run[i - 1].x)).toBe(true);
  }
});

it('checks a rounded tip against the outline each warp will use', () => {
  const warp = planeOver({ x: 0, y: 0, width: 100, height: 100 }, 'perspective');
  warp.corners = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 75, y: 100 }, { x: 25, y: 100 }];
  const triangle = new PathBuilder().moveTo(50, -100).lineTo(100, 100).lineTo(0, 100).close().build();
  const rounded = withCorner(triangle, 0, { shape: 'round', radius: 20 });
  const point = { x: 25, y: 50 };
  expect(pathWarpMap(warp, rounded)(point)).toEqual(pathWarpMap({ ...warp, mode: 'free' }, rounded)(point));
  expect(pathWarpMap(warp, rounded, { expandCorners: true })(point)).not.toEqual(pathWarpMap(warp, rounded)(point));
  expect(Array.from(applyPathWarp(rounded, warp).coords).every(Number.isFinite)).toBe(true);
});

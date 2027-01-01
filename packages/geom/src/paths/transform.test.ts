import { describe, expect, it } from 'vitest';
import { PathBuilder, polygonFromPoints, rectPath } from './builder';
import { boundsOfPath } from './bounds';
import { fitPathToRect, translatePath } from './transform';
import { worldCoords } from './pathOrigin';
import type { Path, PolygonPath } from '../path';
import { PATH_L, PATH_Z } from '../commands';
import { pathToAnchors } from './anchors';
import { transformPath } from './transformPath';

describe('translatePath', () => {
  it('translates a RectPath without allocating coords', () => {
    const r = rectPath(10, 20, 30, 40);
    const t = translatePath(r, 5, -7);
    expect(t).toEqual({ kind: 'rect', x: 15, y: 13, width: 30, height: 40 });
  });

  it('returns a fresh PolygonPath with shifted coords', () => {
    const p = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    const t = translatePath(p, 100, 50);
    expect(t.kind).toBe('polygon');
    if (t.kind !== 'polygon') return;
    expect(Array.from(t.coords)).toEqual([100, 50, 110, 50, 110, 60]);
    // commands buffer is shared (immutable), coords are fresh.
    expect(t.commands).toBe(p.commands);
    expect(t.coords).not.toBe(p.coords);
  });

  it('shifts both bezier control points and endpoint', () => {
    const p = new PathBuilder().moveTo(0, 0).curveTo(10, 0, 20, 10, 30, 10).build();
    const t = translatePath(p, 1, 2);
    if (t.kind !== 'polygon') throw new Error('expected polygon');
    expect(Array.from(t.coords)).toEqual([1, 2, 11, 2, 21, 12, 31, 12]);
  });
});

describe('translatePath far out', () => {
  it('gives an origin-free polygon moved past the origin threshold an origin, as transformPath does', () => {
    const p = new PathBuilder().moveTo(0.3, 0.3).lineTo(1.3, 0.3).lineTo(1.3, 1.3).close().build();
    const t = translatePath(p, 1e6, 0) as PolygonPath;
    expect(t.origin).toBeDefined();
    expect(worldCoords(t)[0]).toBeCloseTo(1e6 + 0.3, 4);
    expect(translatePath(p, 5, 0)).not.toHaveProperty('origin');
  });
});

describe('fitPathToRect', () => {
  it('fits a beveled polygon by its drawn outline, so its bounds are the target', () => {
    const diamond: PolygonPath = {
      ...polygonFromPoints([{ x: 0, y: 50 }, { x: 50, y: 0 }, { x: 100, y: 50 }, { x: 50, y: 100 }]),
      corners: [{ shape: 'bevel', radius: 10 }, null, { shape: 'bevel', radius: 10 }, null],
    };
    const src = boundsOfPath(diamond);
    const target = { kind: 'rect' as const, x: src.x, y: src.y, width: src.width * 2, height: src.height };
    const got = boundsOfPath(fitPathToRect(diamond, target));
    expect(got.x).toBeCloseTo(target.x, 3);
    expect(got.y).toBeCloseTo(target.y, 3);
    expect(got.width).toBeCloseTo(target.width, 3);
    expect(got.height).toBeCloseTo(target.height, 3);
  });

  it('scales a RectPath to the target rect verbatim', () => {
    const r = rectPath(10, 20, 30, 40);
    const t = fitPathToRect(r, { kind: 'rect', x: 0, y: 0, width: 60, height: 80 });
    expect(t).toEqual({ kind: 'rect', x: 0, y: 0, width: 60, height: 80 });
  });

  it('scales a polygon\'s coords so its AABB matches the target', () => {
    const p = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 100 }]);
    const t = fitPathToRect(p, { kind: 'rect', x: 0, y: 0, width: 50, height: 200 });
    if (t.kind !== 'polygon') throw new Error('expected polygon');
    const b = boundsOfPath(t);
    expect(b.x).toBe(0);
    expect(b.y).toBe(0);
    expect(b.width).toBe(50);
    expect(b.height).toBe(200);
    // Vertices are scaled proportionally from the source AABB origin.
    expect(Array.from(t.coords)).toEqual([0, 0, 50, 0, 25, 200]);
  });

  it('repositions the AABB origin', () => {
    const p = polygonFromPoints([{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 15, y: 20 }]);
    const t = fitPathToRect(p, { kind: 'rect', x: 100, y: 200, width: 10, height: 10 });
    if (t.kind !== 'polygon') throw new Error('expected polygon');
    const b = boundsOfPath(t);
    expect(b).toEqual({ kind: 'rect', x: 100, y: 200, width: 10, height: 10 });
  });

  it('lands a path with a far origin on the target, whatever the origin\'s distance', () => {
    const p: PolygonPath = { ...polygonFromPoints([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }]), origin: { x: 2 ** 54, y: 0 } };
    const t = fitPathToRect(p, { kind: 'rect', x: 1, y: 0, width: 1, height: 1 });
    expect(boundsOfPath(t)).toEqual({ kind: 'rect', x: 1, y: 0, width: 1, height: 1 });
  });

  it('collapses degenerate axes without dividing by zero', () => {
    // A vertical line (width 0) scaled into a non-degenerate rect collapses
    // every x coord to the new x origin.
    const line = polygonFromPoints([{ x: 5, y: 0 }, { x: 5, y: 10 }]);
    const t = fitPathToRect(line, { kind: 'rect', x: 50, y: 0, width: 30, height: 20 });
    if (t.kind !== 'polygon') throw new Error('expected polygon');
    expect(t.coords[0]).toBe(50);
    expect(t.coords[2]).toBe(50);
  });
});

describe('a path that draws before its first M', () => {
  const implicit: PolygonPath = {
    kind: 'polygon', commands: Uint8Array.of(PATH_L, PATH_L, PATH_Z), coords: Float32Array.of(10, 0, 10, 10), fillRule: 'nonzero',
  };
  const at = (p: Path) => pathToAnchors(p as PolygonPath).anchors[0].map((a) => [a.x, a.y]);

  it('moves its implicit start with a translation', () => {
    expect(at(translatePath(implicit, 5, 7))).toEqual([[5, 7], [15, 7], [15, 17]]);
  });

  it('maps its implicit start under any affine, origin or not', () => {
    expect(at(transformPath(implicit, [0, 1, -1, 0, 100, 0]))).toEqual([[100, 0], [100, 10], [90, 10]]);
    expect(at(transformPath(implicit, [0, 1, -1, 0, 100, 0], { autoOrigin: false }))).toEqual([[100, 0], [100, 10], [90, 10]]);
  });

  it('keeps its implicit start at (0, 0) under a map that leaves it there, however far out the rest lands', () => {
    // The first point is where both the first segment and the closing edge meet.
    for (const autoOrigin of [true, false]) {
      expect(at(transformPath(implicit, [2000, 0, 0, 2000, 0, 0], { autoOrigin }))).toEqual([[0, 0], [20000, 0], [20000, 20000]]);
      expect(at(transformPath(implicit, [0, 2000, -2000, 0, 0, 0], { autoOrigin }))).toEqual([[0, 0], [0, 20000], [-20000, 20000]]);
    }
  });
});

it('translates a collapsed rectangle axis without introducing extent', () => {
  const target = { kind: 'rect', x: 20, y: 30, width: 50, height: 100 } as const;
  for (const [width, height] of [[0, 20], [20, 0], [0, 0]]) {
    const rect = { kind: 'rect', x: 10, y: 10, width, height } as const;
    expect(fitPathToRect(rect, target)).toEqual({
      ...target, width: width === 0 ? 0 : target.width, height: height === 0 ? 0 : target.height,
    });
  }
});

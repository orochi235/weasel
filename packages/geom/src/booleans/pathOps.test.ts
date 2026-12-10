import { describe, it, expect } from 'vitest';
import { pathIntersect, pathUnion } from './index';
import { PATH_M, PATH_L, PATH_C, PATH_Z } from '../commands';
import type { RectPath, PolygonPath } from '../path';
import { pathContainsPoint } from '../pathHitTest';
import { pathSignedArea } from '../paths/winding';
import { circle } from './curveShapes.fixtures';
import { pathTrim } from './ops';

const r = (x: number, y: number, w: number, h: number): RectPath => ({
  kind: 'rect', x, y, width: w, height: h,
});

describe('pathUnion', () => {
  it('combines two overlapping rects into a single shape covering both', () => {
    const a = r(0, 0, 10, 10);
    const b = r(5, 5, 10, 10);
    const u = pathUnion(a, b);
    expect(pathContainsPoint(u, 2, 2)).toBe(true);
    expect(pathContainsPoint(u, 12, 12)).toBe(true);
    expect(pathContainsPoint(u, 7, 7)).toBe(true);
    expect(pathContainsPoint(u, 20, 20)).toBe(false);
  });

  it('disjoint inputs union to a multi-contour PolygonPath', () => {
    const a = r(0, 0, 5, 5);
    const b = r(10, 10, 5, 5);
    const u = pathUnion(a, b);
    expect(pathContainsPoint(u, 2, 2)).toBe(true);
    expect(pathContainsPoint(u, 12, 12)).toBe(true);
    expect(pathContainsPoint(u, 7, 7)).toBe(false);
  });
});

import { pathIntersect } from './index';

describe('pathIntersect', () => {
  it('returns only the overlapping region of two overlapping rects', () => {
    const a = r(0, 0, 10, 10);
    const b = r(5, 5, 10, 10);
    const i = pathIntersect(a, b);
    expect(pathContainsPoint(i, 7, 7)).toBe(true);
    expect(pathContainsPoint(i, 2, 2)).toBe(false);
    expect(pathContainsPoint(i, 12, 12)).toBe(false);
  });

  it('returns an empty path when inputs are disjoint', () => {
    const a = r(0, 0, 5, 5);
    const b = r(10, 10, 5, 5);
    const i = pathIntersect(a, b);
    expect(i.commands.length).toBe(0);
    expect(i.coords.length).toBe(0);
  });
});

import { pathSubtract } from './index';

describe('pathSubtract', () => {
  it('returns `a` with `b` punched out where they overlap', () => {
    const a = r(0, 0, 10, 10);
    const b = r(5, 5, 10, 10);
    const s = pathSubtract(a, b);
    expect(pathContainsPoint(s, 2, 2)).toBe(true);
    expect(pathContainsPoint(s, 7, 7)).toBe(false);
    expect(pathContainsPoint(s, 12, 12)).toBe(false);
  });

  it('inner-contained subtract produces an annulus (multi-contour)', () => {
    const outer = r(0, 0, 20, 20);
    const inner = r(5, 5, 10, 10);
    const ann = pathSubtract(outer, inner);
    expect(pathContainsPoint(ann, 2, 2)).toBe(true);
    expect(pathContainsPoint(ann, 10, 10)).toBe(false);
    expect(pathContainsPoint(ann, 25, 25)).toBe(false);
  });

  it('full subtraction produces an empty path', () => {
    const a = r(2, 2, 5, 5);
    const b = r(0, 0, 10, 10);
    const s = pathSubtract(a, b);
    expect(s.commands.length).toBe(0);
  });
});

import { pathExclude } from './index';

describe('pathExclude', () => {
  it('returns symmetric difference (in one or the other, not both)', () => {
    const a = r(0, 0, 10, 10);
    const b = r(5, 5, 10, 10);
    const x = pathExclude(a, b);
    expect(pathContainsPoint(x, 2, 2)).toBe(true);
    expect(pathContainsPoint(x, 12, 12)).toBe(true);
    expect(pathContainsPoint(x, 7, 7)).toBe(false);
  });
});

import { pathDivide } from './index';

describe('pathDivide', () => {
  it('two overlapping rects → three non-empty regions (A-only, B-only, A∩B)', () => {
    const a = r(0, 0, 10, 10);
    const b = r(5, 5, 10, 10);
    const parts = pathDivide(a, b);
    expect(parts).toHaveLength(3);
    for (const p of parts) {
      expect(p.commands.length).toBeGreaterThan(0);
    }
    const inside = (path: PolygonPath, x: number, y: number) => pathContainsPoint(path, x, y);
    const counts = [2, 7, 12].map((c) =>
      parts.filter((p) => inside(p, c, c)).length,
    );
    for (const k of counts) expect(k).toBe(1);
  });

  it('two disjoint rects → two regions (just the inputs)', () => {
    const a = r(0, 0, 5, 5);
    const b = r(10, 10, 5, 5);
    const parts = pathDivide(a, b);
    expect(parts).toHaveLength(2);
  });

  it('three rects with a triple overlap → 7 regions, every test point in exactly one', () => {
    // A: [0,20)×[0,20)  B: [10,30)×[0,20)  C: [5,25)×[10,30)
    // Triple overlap A∩B∩C lives at [10,20)×[10,20).
    const a = r(0, 0, 20, 20);
    const b = r(10, 0, 20, 20);
    const c = r(5, 10, 20, 20);
    const parts = pathDivide(a, b, c);
    expect(parts).toHaveLength(7);
    // 7 representative points, one per subset region.
    const probes: [number, number][] = [
      [2, 2],    // A only
      [25, 2],   // B only
      [22, 25],  // C only
      [15, 5],   // A∩B
      [7, 15],   // A∩C
      [22, 15],  // B∩C
      [15, 15],  // A∩B∩C
    ];
    for (const [x, y] of probes) {
      const hits = parts.filter((p) => pathContainsPoint(p, x, y));
      expect(hits, `(${x},${y}) should land in exactly one region`).toHaveLength(1);
    }
  });
});

import { pathCrop } from './index';

describe('pathCrop', () => {
  it('clips each non-topmost path to the topmost (mask)', () => {
    // Two rects below; one mask on top covering only the right halves.
    const a = r(0, 0, 10, 10);
    const b = r(0, 10, 10, 10);
    const mask = r(5, 0, 20, 20);
    const cropped = pathCrop(a, b, mask);
    expect(cropped).toHaveLength(2);
    // Right halves survive; left halves are clipped away.
    expect(pathContainsPoint(cropped[0], 7, 5)).toBe(true);
    expect(pathContainsPoint(cropped[0], 2, 5)).toBe(false);
    expect(pathContainsPoint(cropped[1], 7, 15)).toBe(true);
    expect(pathContainsPoint(cropped[1], 2, 15)).toBe(false);
  });

  it('drops sources that lie entirely outside the mask', () => {
    const inside = r(0, 0, 5, 5);
    const outside = r(100, 100, 5, 5);
    const mask = r(0, 0, 10, 10);
    const cropped = pathCrop(inside, outside, mask);
    expect(cropped).toHaveLength(1);
    expect(pathContainsPoint(cropped[0], 2, 2)).toBe(true);
  });

  it('returns [] when fewer than two inputs', () => {
    expect(pathCrop()).toEqual([]);
    expect(pathCrop(r(0, 0, 10, 10))).toEqual([]);
  });
});

describe('boolean ops — edge cases', () => {
  it('handles two rects touching at an edge (no spurious sliver)', () => {
    const a = r(0, 0, 10, 10);
    const b = r(10, 0, 10, 10);
    const u = pathUnion(a, b);
    expect(pathContainsPoint(u, 15, 5)).toBe(true);
    expect(pathContainsPoint(u, 25, 5)).toBe(false);
    expect(pathContainsPoint(u, 5, 5)).toBe(true);
  });

  it('handles two rects touching at a single vertex', () => {
    const a = r(0, 0, 10, 10);
    const b = r(10, 10, 10, 10);
    const u = pathUnion(a, b);
    expect(pathContainsPoint(u, 5, 5)).toBe(true);
    expect(pathContainsPoint(u, 15, 15)).toBe(true);
  });

  it('mixes RectPath and PolygonPath inputs without issue', () => {
    const rect = r(0, 0, 10, 10);
    const tri: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([5, 5, 15, 5, 10, 15]),
      fillRule: 'nonzero',
    };
    const u = pathUnion(rect, tri);
    expect(pathContainsPoint(u, 2, 2)).toBe(true);
    expect(pathContainsPoint(u, 12, 8)).toBe(true);
  });

  it('flattens cubic beziers in inputs', () => {
    const bezier: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_C, PATH_L, PATH_Z]),
      coords: new Float32Array([
        0, 0,
        0, 10, 10, 10, 10, 0,
        0, 0,
      ]),
      fillRule: 'nonzero',
    };
    const u = pathUnion(bezier);
    expect(u.commands.length).toBeGreaterThan(0);
    expect(pathContainsPoint(u, 5, 5)).toBe(true);
  });
});

// --- holes survive boolean ops ---

const donut = (fillRule: 'nonzero' | 'evenodd', innerReversed: boolean): PolygonPath => ({
  kind: 'polygon',
  commands: new Uint8Array([
    PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z,
    PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z,
  ]),
  coords: new Float32Array(
    innerReversed
      ? [0, 0, 100, 0, 100, 100, 0, 100, 25, 25, 25, 75, 75, 75, 75, 25]
      : [0, 0, 100, 0, 100, 100, 0, 100, 25, 25, 75, 25, 75, 75, 25, 75],
  ),
  fillRule,
});

describe('holes', () => {
  it('pathSubtract of a far-away rect leaves a nonzero donut hole intact', () => {
    const s = pathSubtract(donut('nonzero', true), r(1000, 1000, 10, 10));
    expect(pathContainsPoint(s, 10, 10)).toBe(true);
    expect(pathContainsPoint(s, 50, 50)).toBe(false);
  });

  it('pathSubtract of a far-away rect leaves an evenodd donut hole intact', () => {
    const s = pathSubtract(donut('evenodd', false), r(1000, 1000, 10, 10));
    expect(pathContainsPoint(s, 10, 10)).toBe(true);
    expect(pathContainsPoint(s, 50, 50)).toBe(false);
  });

  it('pathUnion with a disjoint rect leaves the donut hole intact', () => {
    const u = pathUnion(donut('nonzero', true), r(1000, 1000, 10, 10));
    expect(pathContainsPoint(u, 10, 10)).toBe(true);
    expect(pathContainsPoint(u, 50, 50)).toBe(false);
    expect(pathContainsPoint(u, 1005, 1005)).toBe(true);
  });

  it('pathIntersect against a rect covering the donut keeps the hole', () => {
    const i = pathIntersect(donut('nonzero', true), r(-10, -10, 200, 200));
    expect(pathContainsPoint(i, 10, 10)).toBe(true);
    expect(pathContainsPoint(i, 50, 50)).toBe(false);
  });
});

describe('booleans on straight contours that partly overlap', () => {
  /** Two squares (0,0)–(10,10) and (5,5)–(15,15) in one path, the second wound `turn`. */
  const pair = (fillRule: 'nonzero' | 'evenodd', turn: 1 | -1): PolygonPath => {
    const b = turn === 1 ? [5, 5, 15, 5, 15, 15, 5, 15] : [5, 5, 5, 15, 15, 15, 15, 5];
    return {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z, PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 10, 0, 10, 10, 0, 10, ...b]),
      fillRule,
    };
  };

  it('leaves the overlap empty where the fill rule does', () => {
    for (const p of [pair('evenodd', 1), pair('nonzero', -1)]) {
      const u = pathUnion(p);
      expect(pathContainsPoint(u, 7, 7)).toBe(false);
      expect(pathContainsPoint(u, 2, 2)).toBe(true);
      expect(pathContainsPoint(u, 12, 12)).toBe(true);
      expect(pathContainsPoint(pathIntersect(p, r(-1, -1, 20, 20)), 7, 7)).toBe(false);
    }
  });

  it('fills the overlap where the fill rule does', () => {
    expect(pathContainsPoint(pathUnion(pair('nonzero', 1)), 7, 7)).toBe(true);
  });
});

describe('booleans the clipper answers, on small curved inputs', () => {
  /** A unit square at x = 10 drawn with more segments than the curve-keeping booleans take on. */
  const many = (): PolygonPath => {
    const n = 5000;
    const xs: number[] = [];
    for (let k = 0; k <= n; k++) xs.push(10 + k / n, 0);
    xs.push(11, 1, 10, 1);
    return {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, ...new Array<number>(n + 2).fill(PATH_L), PATH_Z]),
      coords: new Float32Array(xs),
      fillRule: 'nonzero',
    };
  };

  it('flattens a unit circle finely enough to stay round', () => {
    const u = pathUnion(circle(0, 0, 1), many());
    expect(u.commands.includes(PATH_C)).toBe(false);
    expect(Math.abs(pathSignedArea(u))).toBeCloseTo(Math.PI + 1, 2);
    const [shown] = pathTrim(circle(0, 0, 1), many());
    expect(Math.abs(pathSignedArea(shown.path))).toBeCloseTo(Math.PI, 2);
  });
});

describe('a boolean of small shapes far from 0', () => {
  it('keeps their detail, measured from their origin', () => {
    const O = { x: 1e12, y: 1e12 };
    const square = (at: number, size: number): PolygonPath => ({
      kind: 'polygon',
      fillRule: 'nonzero',
      origin: O,
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([at, at, at + size, at, at + size, at + size, at, at + size]),
    });
    const both = pathIntersect(square(0, 0.01), square(0.005, 0.01));
    expect(both.origin).toEqual(O);
    for (const v of both.coords) expect([0.005, 0.01].some((w) => Math.abs(v - w) < 1e-8)).toBe(true);
  });
});

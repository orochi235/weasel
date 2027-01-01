import { describe, it, expect } from 'vitest';
import { rectToRect, rotateAboutPoint } from '../affine';
import { polygonFromPoints, rectPath, PathBuilder } from './builder';
import { boundsOfPath } from './bounds';
import { transformPath } from './transformPath';
import { pathFromD } from './pathFromD';
import { pathToAnchors } from './anchors';
import { translatePath } from './transform';

import type { PolygonPath } from '../path';

describe('transformPath: corners', () => {
  const square = (): PolygonPath => ({
    ...polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]),
    corners: [{ shape: 'round', radius: 10 }],
  });
  const hasPoint = (p: PolygonPath, x: number, y: number) => {
    for (let i = 0; i < p.coords.length; i += 2) if (Math.abs(p.coords[i]! - x) < 1e-4 && Math.abs(p.coords[i + 1]! - y) < 1e-4) return true;
    return false;
  };

  it('keeps a corner editable under a nonuniform scale unless told to expand it', () => {
    expect((transformPath(square(), [4, 0, 0, 1, 0, 0]) as PolygonPath).corners).toEqual([{ shape: 'round', radius: 20 }]);
  });

  it('draws a round corner under a nonuniform scale as the curve the scale makes of it, with expandCorners', () => {
    const out = transformPath(square(), [4, 0, 0, 1, 0, 0], { expandCorners: true }) as PolygonPath;
    expect(out.corners).toBeUndefined();
    expect(hasPoint(out, 40, 0)).toBe(true);
    expect(hasPoint(out, 0, 10)).toBe(true);
  });

  it('keeps a corner as a scaled radius under a uniform scale and a rotation', () => {
    const out = transformPath(square(), [0, 2, -2, 0, 5, 5], { expandCorners: true }) as PolygonPath;
    expect(out.corners).toEqual([{ shape: 'round', radius: 20 }]);
  });
});

describe('transformPath', () => {
  it('keeps a rect a rect under an axis-aligned box→box map', () => {
    const r = rectPath(0, 0, 10, 20);
    const m = rectToRect(0, 0, 10, 20, 100, 50, 30, 40); // 3× / 2×
    const out = transformPath(r, m);
    expect(out).toEqual({ kind: 'rect', x: 100, y: 50, width: 30, height: 40 });
  });

  it('normalizes a mirrored rect (negative scale) to positive extent', () => {
    const r = rectPath(0, 0, 10, 10);
    const m = rectToRect(0, 0, 10, 10, 0, 0, -10, 10); // flip x about 0
    const out = transformPath(r, m);
    expect(out).toEqual({ kind: 'rect', x: -10, y: 0, width: 10, height: 10 });
  });

  it('keeps a rect a rect when a composed map is axis-aligned to rounding', () => {
    // A half turn's sine is 1.2e-16, not 0; the corners are still axis-aligned.
    const out = transformPath(rectPath(0, 0, 10, 20), rotateAboutPoint(0, 0, Math.PI));
    expect(out.kind).toBe('rect');
    expect(boundsOfPath(out)).toEqual({ kind: 'rect', x: -10, y: -20, width: 10, height: 20 });
  });

  it('promotes a tall rect under a shear small as a term but visible across its height', () => {
    // 5e-10 of shear over a height of 1e9 moves the top half a unit across a 20-unit width.
    const out = transformPath(rectPath(0, 0, 20, 1e9), [1, 0, 5e-10, 1, 0, 0]);
    expect(out.kind).toBe('polygon');
  });

  it('keeps a far-out rect its size under an axis-aligned map', () => {
    expect(transformPath(rectPath(2 ** 54, 0, 1, 1), [1, 0, 0, 1, 0, 0])).toEqual({ kind: 'rect', x: 2 ** 54, y: 0, width: 1, height: 1 });
    expect(transformPath(rectPath(2 ** 54, 0, 4, 1), [-1, 0, 0, 1, 0, 0])).toEqual({ kind: 'rect', x: -(2 ** 54) - 4, y: 0, width: 4, height: 1 });
  });

  it('maps the position of a rect with no extent across a shear by the whole map', () => {
    expect(transformPath(rectPath(10, 20, 30, 0), [1, 0, 2, 1, 0, 0])).toEqual({ kind: 'rect', x: 50, y: 20, width: 30, height: 0 });
    expect(transformPath(rectPath(10, 20, 0, 30), [1, 2, 0, 1, 0, 0])).toEqual({ kind: 'rect', x: 10, y: 40, width: 0, height: 30 });
  });

  it('moves a far-out rect as far as a shear too small to slant it does', () => {
    const out = transformPath(rectPath(0, 1e8, 10, 10), [1, 5e-10, -5e-10, 1, 0, 0]);
    expect(out.kind).toBe('rect');
    expect(boundsOfPath(out).x).toBeCloseTo(-0.05, 9);
  });

  it('maps a promoted rect\'s corners before rounding them to the path\'s float32 coords', () => {
    const out = transformPath(rectPath(8192.0001, 0, 1, 1), [1, 0, 1, 1, -8192, 0]) as PolygonPath;
    expect(out.origin).toBeUndefined();
    expect(out.coords[0]).toBeCloseTo(0.0001, 7);
    expect(out.coords[6]).toBeCloseTo(1.0001, 6);
  });

  it('keeps a promoted rect origin-free under autoOrigin: false', () => {
    const out = transformPath(rectPath(1e9, 1, 10, 10), [0, 1, -1, 0, 0, 0], { autoOrigin: false }) as PolygonPath;
    expect(out.origin).toBeUndefined();
  });

  it('promotes a rotated rect to a polygon with baked corners', () => {
    const r = rectPath(0, 0, 10, 10);
    const m = rotateAboutPoint(5, 5, Math.PI / 4);
    const out = transformPath(r, m);
    expect(out.kind).toBe('polygon');
    const b = boundsOfPath(out);
    expect(b.width).toBeCloseTo(10 * Math.SQRT2, 4);
  });

  it('maps polygon coords and preserves commands + fillRule', () => {
    const p = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).close().build();
    const m = rectToRect(0, 0, 10, 10, 0, 0, 20, 10); // x×2
    const out = transformPath(p, m);
    if (out.kind !== 'polygon') throw new Error('expected polygon');
    expect(out.fillRule).toBe(p.fillRule);
    expect(Array.from(out.commands)).toEqual(Array.from(p.commands));
    expect(out.coords[2]).toBeCloseTo(20, 5); // (10,0) -> (20,0)
  });
});

it('keeps later corner specs indexed to their own anchors after a closing endpoint rounds', () => {
  const path = {
    ...pathFromD('M1000 0 C1000 1 1001 1 1000.00006103515625 0 Z M0 0 L10 0 L0 10 Z'),
    corners: [null, null, { shape: 'round' as const, radius: 3 }],
  };
  for (const output of [
    translatePath(path, 1000, 0),
    transformPath(path, [1, 0, 0, 1, 1000, 0]),
    transformPath({ ...path, origin: { x: 10000, y: 0 } }, [0, 0, 0, 1, 10000, 0]),
  ] as PolygonPath[]) {
    const [first, second] = pathToAnchors(output).anchors;
    expect(first).toHaveLength(2);
    if (!output.origin) expect(second[0].corner?.shape).toBe('round');
    expect(output.commands).toEqual(path.commands);
  }
});

it('keeps closing curve endpoints on a collapsed axis, distinct along the other', () => {
  const path = pathFromD('M0 0 L0 20 Q5 10 10 0 Z');
  const onX = transformPath(path, [0, 0, 0, 1, 10000, 0]) as PolygonPath;
  expect(Array.from(onX.coords).filter((_, i) => i % 2 === 0)).toEqual([10000, 10000, 10000, 10000]);
  expect(Array.from(onX.coords).slice(0, 6)).toEqual([10000, 0, 10000, 20, 10000, 10]);
  expect(onX.coords[7]).toBeCloseTo(0, 30);
  expect(pathToAnchors(onX).anchors[0]).toHaveLength(3);

  const onY = transformPath(pathFromD('M0 0 L20 0 Q10 5 0 10 Z'), [1, 0, 0, 0, 0, 10000]) as PolygonPath;
  expect(Array.from(onY.coords).filter((_, i) => i % 2 === 1)).toEqual([10000, 10000, 10000, 10000]);
  expect(pathToAnchors(onY).anchors[0]).toHaveLength(3);

  const point = transformPath(path, [0, 0, 0, 0, 10000, 5]) as PolygonPath;
  expect(Array.from(point.coords)).toEqual([10000, 5, 10000, 5, 10000, 5, 10000, 5]);
});

import { describe, expect, it } from 'vitest';
import { boundsOfPath, drawnBoundsOf } from './bounds';
import { PathBuilder, polygonFromPoints, rectPath } from './builder';
import { PATH_C, PATH_M, PATH_L, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { tessellate } from '../tessellate';
import { withCorner } from './cornerSpec';
import { measurePath } from './pathMeasure';

describe('boundsOfPath', () => {
  it('returns the rect itself for RectPath (O(1) fast path)', () => {
    const r = rectPath(5, 7, 20, 30);
    expect(boundsOfPath(r)).toBe(r);
  });

  it('walks vertices for a polygon', () => {
    const p = polygonFromPoints([
      { x: 10, y: 10 }, { x: 30, y: 20 }, { x: 20, y: 40 },
    ]);
    expect(boundsOfPath(p)).toEqual({ kind: 'rect', x: 10, y: 10, width: 20, height: 30 });
  });

  it('computes tight bounds for cubic Bezier — control points outside the curve do not expand the AABB', () => {
    // Control point 1 is at y=-20, but the curve itself only dips to about y=-2.27.
    // Loose bounds would report y=-20; tight bounds report the actual extremum.
    const p = new PathBuilder()
      .moveTo(0, 0)
      .curveTo(50, -20, 100, 100, 0, 50)
      .build();
    const b = boundsOfPath(p);
    expect(b.y).toBeGreaterThan(-3);
    expect(b.y).toBeLessThan(-2);
    expect(b.x).toBe(0);
    // Verify the curve fits within the reported bounds (sanity).
    expect(b.y + b.height).toBeGreaterThanOrEqual(50);
  });

  it('computes tight bounds for quadratic Bezier', () => {
    // Quadratic with control point above the endpoints: peak is at the midpoint
    // of control/endpoint average, not at the control point itself.
    const p = new PathBuilder()
      .moveTo(0, 0)
      .quadTo(50, -100, 100, 0)
      .build();
    const b = boundsOfPath(p);
    // Peak of (1-t)²·0 + 2(1-t)t·(-100) + t²·0 at t=0.5 → y = -50.
    expect(b.y).toBeCloseTo(-50, 5);
    expect(b.x).toBe(0);
    expect(b.width).toBe(100);
  });

  it('returns a zero rect for an empty polygon', () => {
    const p = polygonFromPoints([]);
    expect(boundsOfPath(p)).toEqual({ kind: 'rect', x: 0, y: 0, width: 0, height: 0 });
  });

  it('starts a curve after Z from the subpath start, not the last point drawn', () => {
    // M 0,0  L 0,-1000  Z  C 0,100 0,100 0,0. Started from (0,0) the cubic
    // peaks at y=75; started from (0,-1000) it only reaches ~41.
    const p: PolygonPath = {
      kind: 'polygon',
      commands: Uint8Array.of(PATH_M, PATH_L, PATH_Z, PATH_C),
      coords: Float32Array.of(0, 0, 0, -1000, 0, 100, 0, 100, 0, 0),
      fillRule: 'nonzero',
    };
    const b = boundsOfPath(p);
    expect(b.y).toBe(-1000);
    expect(b.y + b.height).toBeCloseTo(75, 3);
  });

  it('counts the origin a stroke with no opening M starts from', () => {
    // L 10,10 L 20,0 with no M draws from (0,0), as extractPolylines does.
    const p: PolygonPath = {
      kind: 'polygon',
      commands: Uint8Array.of(PATH_L, PATH_L),
      coords: Float32Array.of(10, 10, 20, 0),
      fillRule: 'nonzero',
    };
    expect(boundsOfPath(p)).toEqual({ kind: 'rect', x: 0, y: 0, width: 20, height: 10 });
  });
});

describe('boundsOfPath on a signed-size rect', () => {
  it('normalizes negative width and height to the drawn extents', () => {
    expect(boundsOfPath(rectPath(10, 20, -4, -5))).toEqual({ kind: 'rect', x: 6, y: 15, width: 4, height: 5 });
  });
});

describe('boundsOfPath and moves', () => {
  it('leaves an isolated move out of the drawn bounds', () => {
    const p = new PathBuilder().moveTo(0, 0).lineTo(10, 0).moveTo(1000, 1000).build();
    expect(boundsOfPath(p)).toEqual({ kind: 'rect', x: 0, y: 0, width: 10, height: 0 });
  });

  it('gives a move-only path no drawn bounds', () => {
    expect(drawnBoundsOf(new PathBuilder().moveTo(5, 5).build())).toBeNull();
  });

  it('bounds a move closed at once as the dot it strokes', () => {
    expect(drawnBoundsOf(new PathBuilder().moveTo(5, 5).close().build())).toEqual({ kind: 'rect', x: 5, y: 5, width: 0, height: 0 });
  });
});

describe('a cornered path far from 0 that asked for no origin', () => {
  const far = () => withCorner(new PathBuilder().setOrigin(0, 0)
    .moveTo(1e6, 1e6).lineTo(1e6 + 100, 1e6).lineTo(1e6 + 100, 1e6 + 100).lineTo(1e6, 1e6 + 100).close().build(), 1, { shape: 'round', radius: 10 });

  it('bounds, measures, and fills where its points are', () => {
    expect(boundsOfPath(far())).toEqual({ kind: 'rect', x: 1e6, y: 1e6, width: 100, height: 100 });
    expect(measurePath(far())!.at(0).point).toEqual({ x: 1e6, y: 1e6 });
    const mesh = tessellate(far());
    expect(Math.min(...mesh.vertices) + (mesh.origin?.x ?? 0)).toBe(1e6);
  });
});

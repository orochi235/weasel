import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, PATH_Z, boundsOfPath, type PolygonPath } from '@weasel-js/geom';
import { AUTO_ORIGIN_PROJECTION, RECT_ORIGIN_PROJECTION } from './originProjection';

const triangle: PolygonPath = {
  kind: 'polygon',
  commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z]),
  coords: new Float32Array([2, 3, 12, 3, 7, 13]),
  fillRule: 'nonzero',
};

describe('AUTO_ORIGIN_PROJECTION', () => {
  it('reads and moves a pose with x/y as the rect projection does, keeping its other fields', () => {
    const rotated = { kind: 'rect' as const, x: 10, y: 20, width: 30, height: 40, rotation: 0.5 };
    expect(AUTO_ORIGIN_PROJECTION.getOrigin(rotated)).toEqual({ x: 10, y: 20 });
    expect(AUTO_ORIGIN_PROJECTION.translate(rotated, 5, -5)).toEqual({ ...rotated, x: 15, y: 15 });
    expect(AUTO_ORIGIN_PROJECTION.translate(rotated, 5, -5)).toEqual(RECT_ORIGIN_PROJECTION.translate(rotated, 5, -5));
  });

  it('reads a custom pose that borrows the polygon discriminator from its x/y', () => {
    const custom = { kind: 'polygon', x: 4, y: 6, width: 10, height: 10, vertices: [{ x: 4, y: 6 }, { x: 14, y: 16 }] };
    expect(AUTO_ORIGIN_PROJECTION.getOrigin(custom)).toEqual({ x: 4, y: 6 });
    expect(AUTO_ORIGIN_PROJECTION.translate(custom, 1, 2)).toEqual({ ...custom, x: 5, y: 8 });
  });

  it('reads the drawn origin of a flipped rect and preserves its fields when moving it', () => {
    const rect = { kind: 'rect' as const, x: 106, y: 20, width: -22, height: 40, tag: 'keep' };
    expect(AUTO_ORIGIN_PROJECTION.getOrigin(rect)).toEqual({ x: 84, y: 20 });
    expect(AUTO_ORIGIN_PROJECTION.translate(rect, -4, 0)).toEqual({ ...rect, x: 102 });
  });

  it('moves the outline of a packed polygon with application coordinates', () => {
    const polygon = { ...triangle, x: 100, y: 200 };
    expect(AUTO_ORIGIN_PROJECTION.getOrigin(polygon)).toEqual({ x: 2, y: 3 });
    const moved = AUTO_ORIGIN_PROJECTION.translate(polygon, 10, 0) as PolygonPath;
    expect(boundsOfPath(moved)).toMatchObject({ x: 12, y: 3 });
  });

  it('reads and moves a packed polygon through the path helpers', () => {
    expect(AUTO_ORIGIN_PROJECTION.getOrigin(triangle)).toEqual({ x: 2, y: 3 });
    const moved = AUTO_ORIGIN_PROJECTION.translate(triangle, 10, 0) as PolygonPath;
    expect(boundsOfPath(moved)).toMatchObject({ x: 12, y: 3 });
  });
});

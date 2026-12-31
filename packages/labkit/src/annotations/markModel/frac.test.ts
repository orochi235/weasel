import { describe, expect, it } from 'vitest';
import type { FracRect } from '../types';
import {
  boundsOf,
  fracContains,
  fracEncloses,
  fracToWorld,
  fromShape,
  roundFrac,
  toShape,
  worldToFrac,
} from './frac';

const CONTENT = { width: 256, height: 170 };

describe('fraction ↔ world', () => {
  it('scales a fraction onto the content box', () => {
    expect(fracToWorld({ x: 0.25, y: 0.5, width: 0.5, height: 0.25 }, CONTENT)).toEqual({
      x: 64,
      y: 85,
      width: 128,
      height: 42.5,
    });
  });

  it('round-trips', () => {
    const f: FracRect = { x: 0.3322, y: 0.3581, width: 0.02, height: 0.0861 };
    expect(roundFrac(worldToFrac(fracToWorld(f, CONTENT), CONTENT))).toEqual(f);
  });

  it('gives zeros, not NaN, for a content box with a zero side', () => {
    // A pane measured before layout is 0×0. NaN here would propagate silently
    // through every later comparison — a stale mark would neither hit-test nor
    // report itself as broken.
    const got = worldToFrac({ x: 10, y: 10, width: 5, height: 5 }, { width: 0, height: 0 });
    expect(got).toEqual({ x: 0, y: 0, width: 0, height: 0 });
    for (const v of Object.values(got)) expect(Number.isFinite(v)).toBe(true);
  });

  it('rounds to 4dp, so a stored diff shows meaning and not float noise', () => {
    expect(roundFrac({ x: 0.333333333, y: 0.1, width: 0.66666666, height: 0.2 })).toEqual({
      x: 0.3333,
      y: 0.1,
      width: 0.6667,
      height: 0.2,
    });
  });
});

describe('fraction hit geometry', () => {
  const box: FracRect = { x: 0.2, y: 0.2, width: 0.4, height: 0.4 };

  it('contains a point inside and rejects one outside', () => {
    expect(fracContains(box, { x: 0.3, y: 0.3 })).toBe(true);
    expect(fracContains(box, { x: 0.9, y: 0.3 })).toBe(false);
  });

  it('widens the hit by the tolerance', () => {
    expect(fracContains(box, { x: 0.18, y: 0.3 })).toBe(false);
    expect(fracContains(box, { x: 0.18, y: 0.3 }, 0.05)).toBe(true);
  });

  it('reaches a zero-size box through the tolerance alone', () => {
    const dot: FracRect = { x: 0.25, y: 0.5, width: 0, height: 0 };
    expect(fracContains(dot, { x: 0.25, y: 0.5 })).toBe(true);
    expect(fracContains(dot, { x: 0.26, y: 0.51 })).toBe(false);
    expect(fracContains(dot, { x: 0.26, y: 0.51 }, 0.02)).toBe(true);
  });

  it('encloses only a box that lies wholly inside', () => {
    expect(fracEncloses({ x: 0, y: 0, width: 1, height: 1 }, box)).toBe(true);
    // Overlapping is not containing: a marquee takes what it encloses.
    expect(fracEncloses({ x: 0.4, y: 0.4, width: 0.4, height: 0.4 }, box)).toBe(false);
  });
});

describe('a shape', () => {
  const pts = [
    { x: 0.1, y: 0.6 },
    { x: 0.6, y: 0.2 },
  ];

  it('has no bounds without points', () => {
    expect(boundsOf([])).toBeNull();
  });

  it('round-trips through the box that bounds it', () => {
    const box = boundsOf(pts);
    if (!box) throw new Error('no bounds');
    const back = fromShape(toShape(pts, box), box);
    back.forEach((p, i) => {
      expect(p.x).toBeCloseTo(pts[i]?.x ?? Number.NaN, 9);
      expect(p.y).toBeCloseTo(pts[i]?.y ?? Number.NaN, 9);
    });
  });

  it('puts every point on the edge of an axis the box has no extent along', () => {
    const flat = [
      { x: 0.1, y: 0.5 },
      { x: 0.4, y: 0.5 },
    ];
    const box = boundsOf(flat);
    if (!box) throw new Error('no bounds');
    expect(toShape(flat, box)).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ]);
  });
});

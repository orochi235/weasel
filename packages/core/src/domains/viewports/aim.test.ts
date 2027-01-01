import { describe, expect, it } from 'vitest';
import type { View } from 'core/viewport/view';
import { viewportWorldRect } from 'core/viewport/viewportWorldRect';
import { aimRectOf, aimSpace2d, isRectAim, rectAim, toAimRect, viewForAim } from './aim';

const CAM: View = { x: 0, y: 0, scale: { x: 0.25, y: 0.25 } };
const PIP = { width: 140, height: 105 };

describe('rect aim', () => {
  it('projects a 2D aim through a target camera', () => {
    expect(rectAim(null, { x: 0, y: 0, width: 400, height: 300 }).outlineIn(aimSpace2d('pip', CAM, PIP))).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 75 },
      { x: 0, y: 75 },
    ]);
  });

  it('pans by the world distance between two frame points', () => {
    const moved = rectAim(null, { x: 0, y: 0, width: 400, height: 300 }).pannedIn(
      aimSpace2d('pip', CAM, PIP),
      { x: 50, y: 20 },
      { x: 60, y: 30 },
    );
    expect(moved!.extent).toEqual({ x: 40, y: 40, width: 400, height: 300 });
    expect(moved!.viewId).toBeNull();
  });

  it('unprojects to a point with no z, and ignores z when projecting', () => {
    const s = aimSpace2d(null, { x: 10, y: 20, scale: { x: 2, y: 2 } }, { width: 100, height: 100 });
    expect(s.unproject({ x: 4, y: 6 })).toEqual({ x: 12, y: 23 });
    expect(s.project({ x: 12, y: 23, z: 99 })).toEqual({ x: 4, y: 6 });
  });

  it('tells a rect aim from another kind', () => {
    const r = rectAim(null, { x: 0, y: 0, width: 1, height: 1 });
    expect(isRectAim(r)).toBe(true);
    expect(isRectAim({ ...r, kind: 'frustum' })).toBe(false);
  });
});

describe('viewForAim', () => {
  it('inverts viewportWorldRect exactly', () => {
    const v: View = { x: -15, y: 20, scale: { x: 2, y: 0.5 } };
    const size = { width: 200, height: 100 };
    expect(viewForAim(viewportWorldRect(v, size), size, 'exact')).toEqual(v);
  });

  it.each([
    { x: -15, y: 20, scale: { x: 2, y: -0.5 } },
    { x: -15, y: 20, scale: { x: -2, y: 0.5 } },
    { x: -15, y: 20, scale: { x: -2, y: -0.5 } },
  ])('round-trips the flipped view %o through its aim', (v: View) => {
    const size = { width: 200, height: 100 };
    const rect = aimRectOf(v, size);
    expect(rect.width).toBeGreaterThan(0);
    expect(rect.height).toBeGreaterThan(0);
    expect(viewForAim(rect, size, 'exact')).toEqual(v);
  });

  it('fits an exact and a contain aim into a frame under 1 px wide at that width', () => {
    const size = { width: 0.5, height: 50 };
    const rect = { x: 0, y: 0, width: 100, height: 50 };
    const exact = viewForAim(rect, size, 'exact');
    expect(exact.scale.x).toBeCloseTo(0.005, 12);
    const back = aimRectOf(exact, size);
    expect(back.width).toBeCloseTo(100, 9);
    expect(back.height).toBeCloseTo(50, 9);
    expect(viewForAim(rect, size, 'contain').scale.x).toBeCloseTo(0.005, 12);
  });

  it('keeps an unflipped aim a plain rect', () => {
    expect(aimRectOf({ x: 1, y: 2, scale: { x: 1, y: 1 } }, { width: 10, height: 10 })).toStrictEqual({ x: 1, y: 2, width: 10, height: 10 });
  });

  it('flips a contain fit about the same rect', () => {
    const rect = { x: 10, y: 20, width: 50, height: 50, flip: { x: false, y: true } };
    expect(viewForAim(rect, { width: 200, height: 100 }, 'contain')).toEqual({ x: -15, y: 70, scale: { x: 2, y: -2 } });
  });

  it.each([
    [{ width: 50, height: 0 }, { x: 10, y: 7.5, scale: { x: 4, y: 4 } }],
    [{ width: 0, height: 50 }, { x: -40, y: 20, scale: { x: 2, y: 2 } }],
  ])('contains a line with extent %o', (extent, expected) => {
    expect(viewForAim({ x: 10, y: 20, ...extent }, { width: 200, height: 100 }, 'contain')).toEqual(expected);
  });

  it('fits uniformly and centered under contain', () => {
    expect(viewForAim({ x: 10, y: 20, width: 50, height: 50 }, { width: 200, height: 100 }, 'contain')).toEqual({
      x: -15,
      y: 20,
      scale: { x: 2, y: 2 },
    });
  });

  it.each([
    [{ x: 0, y: 0, width: 0, height: 0 }, { width: 200, height: 100 }],
    [{ x: 0, y: 0, width: 50, height: 50 }, { width: 0, height: 0 }],
  ])('gives a finite camera for %o in %o', (rect, size) => {
    for (const fit of ['exact', 'contain'] as const) {
      const v = viewForAim(rect, size, fit);
      expect([v.x, v.y, v.scale.x, v.scale.y].every(Number.isFinite)).toBe(true);
    }
  });
});

describe('a turned rect as an aim', () => {
  // 100×50 turned a quarter about its center (50, 25): drawn in the box x 25..75, y -25..75.
  const turned = { x: 0, y: 0, width: 100, height: 50, rotation: Math.PI / 2 };
  const near = (r: { x: number; y: number; width: number; height: number }, want: typeof r) => {
    for (const k of ['x', 'y', 'width', 'height'] as const) expect(r[k]).toBeCloseTo(want[k], 9);
  };
  const BOX = { x: 25, y: -25, width: 50, height: 100 };

  it('is held as the axis-aligned box it is drawn in, keeping its flip', () => {
    near(toAimRect(turned), BOX);
    expect(toAimRect({ ...turned, flip: { y: true } }).flip).toEqual({ y: true });
    expect('rotation' in toAimRect(turned)).toBe(false);
  });

  it('outlines, fits, and pans the one box', () => {
    const aim = rectAim(null, turned);
    near(aim.extent, BOX);
    const space = aimSpace2d(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 200, height: 200 });
    const outline = aim.outlineIn(space)!;
    const xs = outline.map((p) => p.x);
    const ys = outline.map((p) => p.y);
    near({ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }, BOX);
    const size = { width: 100, height: 200 };
    near(viewportWorldRect(viewForAim(turned, size, 'exact'), size), BOX);
    near(viewportWorldRect(viewForAim(turned, size, 'contain'), size), BOX);
    near(aim.pannedIn(space, { x: 0, y: 0 }, { x: 10, y: 5 })!.extent, { ...BOX, x: 35, y: -20 });
  });
});


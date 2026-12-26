import { describe, expect, test } from 'vitest';
import type { Point } from '../paths/cubicMath';
import { pathFromD } from '../paths/pathFromD';
import { arcShape } from './arc';
import { pathShape } from './path';
import { trackRun } from './run';
import { trackShapeD } from './pathData';
import { trackSlice } from './slice';
import { lineShape } from './shape';

const close = (p: Point, q: Point) => {
  expect(p.x).toBeCloseTo(q.x);
  expect(p.y).toBeCloseTo(q.y);
};
const C = { x: 0, y: 0 };

describe('trackRun', () => {
  test('a left-to-right line is its own run', () => {
    const r = trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }));
    expect([r.flipped, r.reversed]).toEqual([false, false]);
    expect(r.at(0.5).angle).toBeCloseTo(0);
    expect(r.length).toBe(100);
  });
  test('a right-to-left line flips and reverses, so it still reads left to right, upright', () => {
    const r = trackRun(lineShape({ x: 100, y: 0 }, { x: 0, y: 0 }));
    expect([r.flipped, r.reversed]).toEqual([true, true]);
    close(r.at(0).point, { x: 0, y: 0 });
    expect(r.at(0.5).angle).toBeCloseTo(0);
  });
  test('a run along the top reads left to right with each item tipped to the curve', () => {
    const r = trackRun(arcShape({ center: C, radius: 100, start: 300, end: 60 }));
    expect([r.flipped, r.reversed]).toEqual([false, false]);
    expect(r.at(0).point.x).toBeLessThan(0);
    expect(r.at(0).angle).toBeCloseTo(-60);
    expect(r.at(0.5).angle).toBeCloseTo(0);
  });
  test('a run along the bottom flips: upright, left to right, up toward the center', () => {
    const r = trackRun(arcShape({ center: C, radius: 100, start: 120, end: 240 }));
    expect([r.flipped, r.reversed]).toEqual([true, true]);
    const p = r.at(0);
    expect(p.point.x).toBeLessThan(0);
    expect(r.at(0.5).angle).toBeCloseTo(0);
    expect(p.normal.x * (C.x - p.point.x) + p.normal.y * (C.y - p.point.y)).toBeGreaterThan(0);
  });
  test("an arc's direction does not change where a run places things", () => {
    const cw = trackRun(arcShape({ center: C, radius: 100, start: 120, end: 240 }));
    const ccw = trackRun(arcShape({ center: C, radius: 100, start: 240, end: 120, direction: 'ccw' }));
    for (const g of [0, 0.3, 1]) close(ccw.at(g).point, cw.at(g).point);
  });
  test("a run centered at 3 o'clock reads top to bottom and one at 9 bottom to top, neither flipped", () => {
    const east = trackRun(arcShape({ center: C, radius: 100, start: 30, end: 150 }));
    const west = trackRun(arcShape({ center: C, radius: 100, start: 210, end: 330 }));
    expect([east.flipped, west.flipped]).toEqual([false, false]);
    expect(east.at(0.5).angle).toBeCloseTo(90);
    expect(west.at(0.5).angle).toBeCloseTo(-90);
  });
  test("on a run across 3 o'clock, only the places whose up points down the screen are turned", () => {
    const east = trackRun(arcShape({ center: C, radius: 100, start: 45, end: 135 }));
    expect(east.flipped).toBe(false);
    expect(east.at(0).angle).toBeCloseTo(45);
    expect(east.at(1).angle).toBeCloseTo(135);
    expect([0, 0.25, 0.5, 0.75, 1].map((g) => east.at(g).turned)).toEqual([false, false, false, true, true]);
    expect(east.at(1).normal.y).toBeGreaterThan(0);
  });
  test('no place on a run along the top or the bottom is turned', () => {
    const top = trackRun(arcShape({ center: C, radius: 100, start: 300, end: 60 }));
    const bottom = trackRun(arcShape({ center: C, radius: 100, start: 120, end: 240 }));
    for (const g of [0, 0.5, 1]) expect([top.at(g).turned, bottom.at(g).turned]).toEqual([false, false]);
  });
  test('a sub-run measures its own stretch and clamps nearest to its ends', () => {
    const shape = arcShape({ center: C, radius: 100, start: 300, end: 60 });
    const r = trackRun(shape, 0.25, 0.75);
    expect(r.length).toBeCloseTo(shape.length / 2);
    expect(r.nearest(shape.at(0).point).f).toBe(0);
    expect(r.nearest(shape.at(1).point).f).toBe(1);
  });
  test('nearest answers in reading order', () => {
    const r = trackRun(arcShape({ center: C, radius: 100, start: 120, end: 240 }));
    expect(r.nearest({ x: -86.6025, y: 50 }).f).toBeCloseTo(0);
  });
  test("side 'path' keeps a downward-facing line in the path's own direction", () => {
    const shape = lineShape({ x: 100, y: 0 }, { x: 0, y: 0 });
    expect(trackRun(shape).flipped).toBe(true);
    const r = trackRun(shape, 0, 1, { side: 'path' });
    expect([r.flipped, r.reversed]).toEqual([false, false]);
    close(r.at(0).point, { x: 100, y: 0 });
  });
  test("side 'flipped' turns an upright run over", () => {
    const r = trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }), 0, 1, { side: 'flipped' });
    expect([r.flipped, r.reversed]).toEqual([true, true]);
    close(r.at(0).point, { x: 100, y: 0 });
    expect(r.at(0.5).angle).toBeCloseTo(180);
  });
  test("auto is judged at 'about'", () => {
    // Out to the right along the top, back to the left along the bottom.
    const shape = pathShape(pathFromD('M0 0 C 150 0 150 100 0 100'))!;
    const early = trackRun(shape, 0, 1, { about: 0.25 });
    const late = trackRun(shape, 0, 1, { about: 0.75 });
    expect([early.flipped, late.flipped]).toEqual([false, true]);
  });
  test('a whole run of a closed shape is closed', () => {
    const circle = arcShape({ center: C, radius: 100, start: 0, end: 0 });
    expect(trackRun(circle).closed).toBe(true);
    expect(trackRun(circle, 1, 0).closed).toBe(true);
    expect(trackRun(circle, 0, 0.5).closed).toBe(false);
    expect(trackRun(lineShape(C, { x: 100, y: 0 })).closed).toBe(false);
  });
  describe('an open nearest runs on past the ends', () => {
    const open = { open: true };
    test('a line extends straight past both ends', () => {
      const r = trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }));
      expect(r.nearest({ x: -50, y: 10 }, open).f).toBeCloseTo(-0.5);
      expect(r.nearest({ x: 150, y: -10 }, open).f).toBeCloseTo(1.5);
      expect(r.nearest({ x: 150, y: -10 }).f).toBe(1);
    });
    test('an arc extends by angle past both ends, unwrapped about its middle', () => {
      const r = trackRun(arcShape({ center: C, radius: 100, start: 300, end: 60 }));
      expect(r.nearest({ x: -100, y: 0 }, open).f).toBeCloseTo(-0.25);
      expect(r.nearest({ x: 100, y: 0 }, open).f).toBeCloseTo(1.25);
      expect(r.nearest({ x: 100, y: 0 }).f).toBe(1);
    });
    test('a reversed bottom arc answers in reading order', () => {
      const r = trackRun(arcShape({ center: C, radius: 100, start: 120, end: 240 }));
      expect(r.nearest({ x: -100, y: 0 }, open).f).toBeCloseTo(-0.25);
      expect(r.nearest({ x: 100, y: 0 }, open).f).toBeCloseTo(1.25);
    });
    test('a ccw arc answers as the cw arc over the same stretch', () => {
      const r = trackRun(arcShape({ center: C, radius: 100, start: 240, end: 120, direction: 'ccw' }));
      expect(r.nearest({ x: -100, y: 0 }, open).f).toBeCloseTo(-0.25);
      expect(r.nearest({ x: 100, y: 0 }, open).f).toBeCloseTo(1.25);
    });
    test("a sub-run of a circle unwraps about the run's middle, not the circle's", () => {
      const r = trackRun(arcShape({ center: C, radius: 100, start: 0, end: 0 }), 0.75, 1);
      expect(r.nearest({ x: 100, y: 0 }, open).f).toBeCloseTo(2);
    });
  });
});

describe('trackRun in a right-to-left direction', () => {
  const rtl = { direction: 'rtl' } as const;
  test('a straight line starts at its right end, items still upright', () => {
    const r = trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }), 0, 1, rtl);
    close(r.at(0).point, { x: 100, y: 0 });
    close(r.at(1).point, { x: 0, y: 0 });
    expect(r.at(0.5).angle).toBeCloseTo(0);
    close(r.at(0.5).tangent, { x: -1, y: 0 });
    close(r.at(0.5).normal, trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 })).at(0.5).normal);
    expect([r.flipped, r.reversed]).toEqual([false, true]);
  });
  test('a run along the top starts at its right end, each item tipped as the left-to-right run tips it', () => {
    const shape = arcShape({ center: C, radius: 100, start: 300, end: 60 });
    const ltr = trackRun(shape);
    const r = trackRun(shape, 0, 1, rtl);
    expect(r.at(0).point.x).toBeGreaterThan(0);
    for (const g of [0, 0.3, 1]) {
      close(r.at(g).point, ltr.at(1 - g).point);
      expect(r.at(g).angle).toBeCloseTo(ltr.at(1 - g).angle);
      expect(r.at(g).turned).toBe(ltr.at(1 - g).turned);
    }
  });
  test('a flipped run along the bottom starts at its right end too', () => {
    const r = trackRun(arcShape({ center: C, radius: 100, start: 120, end: 240 }), 0, 1, rtl);
    expect(r.flipped).toBe(true);
    expect(r.at(0).point.x).toBeGreaterThan(0);
    expect(r.at(0.5).angle).toBeCloseTo(0);
  });
  test('nearest answers in the reading order', () => {
    const r = trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }), 0, 1, rtl);
    expect(r.nearest({ x: 25, y: 0 }).f).toBeCloseTo(0.75);
  });
  test('toShape is the shape fraction the place at g stands on, either way round', () => {
    const shape = arcShape({ center: C, radius: 100, start: 120, end: 240 });
    for (const r of [trackRun(shape, 0.1, 0.9), trackRun(shape, 0.1, 0.9, rtl), trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }), 0.2, 0.6)]) {
      for (const g of [0, 0.25, 1]) close(r.at(g).point, r.shape.at(r.toShape(g)).point);
    }
    expect(trackRun(shape, 0.1, 0.9).toShape(0)).toBeCloseTo(0.9);
  });
});

describe('trackRun nearest off the run', () => {
  test("finds the run's own nearest end, not the whole shape's clamped into it", () => {
    // A quarter of a whole circle, 12 → 3 o'clock; a probe at 11 o'clock is nearest 12.
    const run = trackRun(arcShape({ center: { x: 0, y: 0 }, radius: 100, start: 0, end: 0 }), 0, 0.25);
    const p = { x: -50, y: -87 };
    const n = run.nearest(p);
    const q = run.at(n.f).point;
    const atStart = run.shape.at(0).point;
    expect(Math.hypot(q.x - atStart.x, q.y - atStart.y)).toBeLessThan(1e-6);
    expect(n.distance).toBeCloseTo(Math.hypot(p.x - atStart.x, p.y - atStart.y), 6);
  });
});

describe('trackRun given from above to', () => {
  test('reads the same stretch the same way round as from below to', () => {
    const line = lineShape({ x: 0, y: 0 }, { x: 100, y: 0 });
    const down = trackRun(line, 1, 0);
    const up = trackRun(line, 0, 1);
    expect(down.reversed).toBe(true);
    for (const g of [0, 0.3, 1]) close(down.at(g).point, up.at(g).point);
    expect(down.nearest({ x: 30, y: 5 }).f).toBeCloseTo(0.3);
    expect(down.toShape(0.3)).toBeCloseTo(0.3);
  });
});

test('clamps run endpoints before measuring the stretch', () => {
  const line = lineShape({ x: 0, y: 0 }, { x: 100, y: 0 });
  for (const [from, to, length] of [[0.75, 1.25, 25], [1.25, 0.75, 25], [2, 3, 0]] as const) {
    const run = trackRun(line, from, to);
    expect(run.length).toBe(length);
    expect(run.at(1).point.x - run.at(0).point.x).toBe(length);
  }
});

test.each(['ltr', 'rtl'] as const)('round-trips both sides of a pen lift in %s reading order', (direction) => {
  const shape = pathShape(pathFromD('M0 0 H10 M100 0 H110'))!;
  const run = trackRun(shape, 0.25, 0.75, { direction });
  for (const x of [10, 100]) {
    const point = { x, y: 0 };
    const foot = run.nearest(point);
    expect(foot.distance).toBe(0);
    expect(run.at(foot.f, foot).point).toEqual(point);
  }
});

test('finds a closer endpoint extension through a run', () => {
  const shape = pathShape(pathFromD('M0 0 H10 V10 H-10'))!;
  const run = trackRun(shape, 0, 1, { side: 'path' });
  expect(run.nearest({ x: -5, y: 4.9 }, { open: true })).toEqual({ f: -0.125, distance: 5.1 });
});

test.each(['ltr', 'rtl'] as const)('toShape names the ends and the lifts exactly, so a slice through it keeps to its strokes (%s)', (direction) => {
  const shape = pathShape(pathFromD('M0 0 H10 M100 0 H190'))!;
  expect(shape.lifts![0]!.f).toBe(0.1);
  const run = trackRun(shape, 0.1, 1, { direction });
  const ends = [run.toShape(0), run.toShape(1)].sort((a, b) => a - b);
  expect(ends).toEqual([0.1, 1]);
  const lift = run.reversed ? 1 : 0;
  expect(run.toShape(lift)).toBe(0.1);
  close(run.at(lift).point, { x: 100, y: 0 });
  // As Jog's scrubShapeFor slices a run's shape, from its start to its end.
  const part = trackSlice(shape, run.toShape(0), run.toShape(1));
  expect(part.lifts).toBeUndefined();
  expect(part.at(0).point).toEqual({ x: 100, y: 0 });
  expect(trackShapeD(part)).not.toMatch(/(^|[^\d.])10 0/);
  // A lift inside the run maps back to the shape's own lift fraction.
  const whole = trackRun(shape, 0, 1, { direction });
  expect(whole.toShape(whole.lifts![0]!.f)).toBe(0.1);
});

test.each(['ltr', 'rtl'] as const)('an open nearest at either end of a run reads back through an open at naming its side (%s)', (direction) => {
  const shape = pathShape(pathFromD('M0 0 H10 M100 0 H110'))!;
  // Each run ends at the lift, and the probe is the station across it, outside the run.
  for (const [from, to, probe] of [[0.5, 1, { x: 10, y: 0 }], [0, 0.5, { x: 100, y: 0 }]] as const) {
    const run = trackRun(shape, from, to, { side: 'path', direction });
    const n = run.nearest(probe, { open: true });
    expect(n.side).toBeDefined();
    expect(run.at(n.f, { ...n, open: true }).point).toEqual(probe);
    // A bounded read, or an open one naming no side, still takes the run's own station.
    const inside = from === 0.5 ? { x: 100, y: 0 } : { x: 10, y: 0 };
    expect(run.at(n.f).point).toEqual(inside);
    expect(run.at(n.f, { open: true }).point).toEqual(inside);
  }
});

test.each(['ltr', 'rtl'] as const)("a run carries its shape's corners in reading order, a whole closed run its seam too (%s)", (direction) => {
  const square = pathShape(pathFromD('M0 0 H100 V100 H0 Z'))!;
  const whole = trackRun(square, 0, 1, { direction, side: 'path' });
  expect(whole.corners!.map((c) => c.f)).toEqual([0.25, 0.5, 0.75, 1]);
  for (const c of whole.corners!) {
    close(c.before.point, whole.at(c.f).point);
    // Arriving, its heading is the one the run reads along just before the corner.
    close(c.before.tangent, whole.at(c.f - 0.01).tangent);
    close(c.after.tangent, whole.at(c.f === 1 ? 0.01 : c.f + 0.01).tangent);
  }
  const part = trackRun(square, 0.1, 0.6, { direction, side: 'path' });
  expect(part.corners!.map((c) => c.f)).toEqual((direction === 'ltr' ? [0.3, 0.8] : [0.2, 0.7]).map((f) => expect.closeTo(f, 9)));
});

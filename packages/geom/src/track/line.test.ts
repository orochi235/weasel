import { describe, expect, test } from 'vitest';
import { arcShape } from './arc';
import { lineCenterAlong, placeLineAlong } from './line';
import { lineShape } from './shape';

const C = { x: 0, y: 0 };

describe('placeLineAlong', () => {
  test('judges which side is up at the line’s own middle, so a short line near an arc’s low end reads upright', () => {
    const arc = arcShape({ center: C, radius: 100, start: 225, end: 135 });
    const { places, drawn } = placeLineAlong(arc, [10, 10, 10], 15);
    for (const p of places) expect(Math.abs(p.angle)).toBeLessThan(90);
    for (const p of places) expect(p.point.y).toBeGreaterThan(0);
    expect(drawn).toEqual([true, true, true]);
  });

  test('keeps the stretch it was given when the run turns over', () => {
    const arc = arcShape({ center: C, radius: 100, start: 225, end: 135 });
    const at225 = { x: -100 * Math.SQRT1_2, y: 100 * Math.SQRT1_2 };
    const [p] = placeLineAlong(arc, [0], 0).places;
    expect(p!.point.x).toBeCloseTo(at225.x);
    expect(p!.point.y).toBeCloseTo(at225.y);
  });

  test('carries a line on round a closed shape past its seam, and draws nothing a whole lap on', () => {
    const circle = arcShape({ center: C, radius: 10, start: 0, end: 0 });
    const { places, drawn } = placeLineAlong(circle, Array(10).fill(10), -20);
    for (const p of places) expect(Math.hypot(p.point.x, p.point.y)).toBeCloseTo(10);
    expect(drawn).toEqual([true, true, true, true, true, true, false, false, false, false]);
  });

  test('drops an item on a closed shape once its middle, not its start, is a whole lap on from the first start', () => {
    const circle = arcShape({ center: C, radius: 100 / (2 * Math.PI), start: 0, end: 0 });
    // The second starts 90 on, inside the lap, but its middle is 105 on.
    const { drawn } = placeLineAlong(circle, [90, 30], 60, { gap: 0 });
    expect(drawn).toEqual([true, false]);
  });

  test('carries a line straight on past an open shape’s end, and draws it', () => {
    const line = lineShape(C, { x: 100, y: 0 });
    const { places, drawn } = placeLineAlong(line, [20, 20], 100);
    expect(places.map((p) => p.point.x)).toEqual([90, 110]);
    expect(drawn).toEqual([true, true]);
  });
});

describe('lineCenterAlong', () => {
  const line = lineShape(C, { x: 100, y: 0 });
  test('aligns to the end the shape reads from, laid back by offset', () => {
    expect(lineCenterAlong(line, 30, 'start')).toBe(15);
    expect(lineCenterAlong(line, 30, 'center', 10)).toBe(40);
    expect(lineCenterAlong(line, 30, 'end')).toBe(85);
  });
  test('right to left, start is the right end', () => {
    expect(lineCenterAlong(line, 30, 'start', 0, 'rtl')).toBe(85);
  });
});

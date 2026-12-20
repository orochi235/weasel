import { describe, expect, test } from 'vitest';
import { arcShape, lineShape, trackRun } from '@weasel-js/geom';
import { fittedRingPlan, inwardSign, layRings, ringDepths, ringPlan, ringsOf, ringThicknesses, shareFoldedRings, viableRings } from './ringPlan';

const center = { x: 0, y: 0 };

describe('ringPlan', () => {
  test('each palette takes a ring a row while there is room', () => {
    expect(ringPlan([2, 3], 10)).toEqual([2, 3]);
  });
  test('short of room, a palette keeps a ring for each after it, and every one takes at least one', () => {
    expect(ringPlan([2, 3], 3)).toEqual([2, 1]);
    expect(ringPlan([4, 3], 2)).toEqual([1, 1]);
    expect(ringPlan([4, 3], 1)).toEqual([1, 1]);
  });
});

describe('fittedRingPlan', () => {
  const arc = arcShape({ center, radius: 100, start: 270, end: 90 });
  test("judges room on the rings it keeps, so a later palette's thick lead ring is not laid past it", () => {
    // Every row its own ring leaves room for 3; kept as [2, 1], the lead ring lies 85 in and needs 105 of 100.
    expect(fittedRingPlan(arc, -1, [3, 1], [0, 110], 20, 0)).toEqual([1, 1]);
    expect(fittedRingPlan(arc, -1, [2, 3], [0, 0], 20, 0)).toEqual([2, 2]);
  });
});

describe('viableRings', () => {
  const arc = arcShape({ center, radius: 100, start: 270, end: 90 });
  const pitched = (n: number, pitch: number) => Array.from({ length: n }, (_, k) => k * pitch);
  test('stops where the next ring would not keep two neighbors apart', () => {
    // Size 20, gap 4: inner corners meet at radius 20 · 24 / 8 = 60, so ring k needs 100 - 24k > 60.
    expect(viableRings(arc, -1, pitched(10, 24), 20, 4)).toBe(2);
    // No gap: they touch anyway, and a ring needs only a pitch of radius.
    expect(viableRings(arc, -1, pitched(10, 20), 20, 0)).toBe(4);
  });
  test('never more than the rows, and every row before anything is measured', () => {
    expect(viableRings(arc, -1, [0], 20, 4)).toBe(1);
    expect(viableRings(arc, -1, pitched(7, 0), 0, 0)).toBe(7);
  });
});

describe('ringDepths', () => {
  test('a ring thicker than a swatch pushes the rings either side of it out by its extra half', () => {
    expect(ringDepths(ringThicknesses([2, 2], [16, 28], 20), 4)).toEqual([0, 24, 52, 80]);
  });
});

describe('inwardSign', () => {
  test("an arc's inside is against its normal, top or bottom", () => {
    const top = arcShape({ center, radius: 100, start: 270, end: 90 });
    const bottom = arcShape({ center, radius: 100, start: 270, end: 90, direction: 'ccw' });
    expect(inwardSign(top, trackRun(top))).toBe(-1);
    expect(inwardSign(bottom, trackRun(bottom))).toBe(-1);
  });
  test('a line stacks its rows down the page', () => {
    const line = lineShape({ x: 0, y: 0 }, { x: 100, y: 0 });
    expect(inwardSign(line, trackRun(line))).toBe(-1);
    const back = lineShape({ x: 100, y: 0 }, { x: 0, y: 0 });
    expect(trackRun(back).flipped).toBe(true);
    expect(inwardSign(back, trackRun(back))).toBe(1);
    // Against the flipped normal is down the page here too.
    expect(ringsOf(back, [0, 10])[1]!.shape.at(0).point.y).toBeCloseTo(10);
  });
});

describe('ringsOf', () => {
  test('every ring reads the way the outermost does', () => {
    const bottom = arcShape({ center, radius: 100, start: 270, end: 90, direction: 'ccw' });
    const rings = ringsOf(bottom, [0, 20, 40]);
    expect(rings.map((r) => r.run.flipped)).toEqual([true, true, true]);
    expect(rings.map((r) => Math.round(Math.hypot(r.run.at(0).point.x, r.run.at(0).point.y)))).toEqual([100, 80, 60]);
    expect(rings.map((r) => Math.sign(r.run.at(1).point.x - r.run.at(0).point.x))).toEqual([1, 1, 1]);
  });
});

describe('layRings', () => {
  test.each([30, 50])('on a %d px arc lays a palette past the clearance on the last ring that keeps it', (radius) => {
    const arc = arcShape({ center, radius, start: 270, end: 90 });
    const { plan, rings } = layRings(arc, [1, 1], [0, 0], 20, 4, 'ltr');
    expect(plan).toEqual([1, 1]);
    expect(rings[1]).toBe(rings[0]);
  });
  test('gives each palette a ring of its own where there is room', () => {
    const { rings } = layRings(arcShape({ center, radius: 100, start: 270, end: 90 }), [1, 1], [0, 0], 20, 4, 'ltr');
    expect(rings[1]).not.toBe(rings[0]);
  });
});

describe('shareFoldedRings', () => {
  const arc = arcShape({ center, radius: 30, start: 270, end: 90 });
  const folded = () => {
    const rings = ringsOf(arc, [0, 40]);
    expect(rings[1]).toBe(rings[0]);
    return rings;
  };
  const middle = (r: { run: { at(g: number): { point: { x: number; y: number } } } }) => r.run.at(0.5).point;

  test.each(['ltr', 'rtl'] as const)('lays the palettes sharing a folded ring end to end, centered as a whole, in %s', (direction) => {
    const rings = ringsOf(arc, [0, 40], direction);
    expect(rings[1]).toBe(rings[0]);
    const room = rings[0]!.run.length;
    const [a, b] = shareFoldedRings(rings, [20, 20], 'center', 10);
    expect(a!.run.length).toBeCloseTo(20);
    expect(b!.run.length).toBeCloseTo(20);
    expect(middle(a!)).not.toEqual(middle(b!));
    // From the start: (room - 50) / 2 blank, then 20, 10 between, 20.
    const at = (d: number) => rings[0]!.run.at(d / room).point;
    expect(a!.run.at(0).point.x).toBeCloseTo(at((room - 50) / 2).x);
    expect(a!.run.at(1).point.x).toBeCloseTo(at((room - 10) / 2).x);
    expect(b!.run.at(0).point.x).toBeCloseTo(at((room + 10) / 2).x);
    expect(b!.run.at(1).point.x).toBeCloseTo(at((room + 50) / 2).x);
  });

  test('gives each a share of a ring too short for them all, as long as its own is of the whole', () => {
    const rings = folded();
    const room = rings[0]!.run.length;
    const [a, b] = shareFoldedRings(rings, [room, room * 3], 'center', 0);
    expect(a!.run.length).toBeCloseTo(room / 4);
    expect(b!.run.length).toBeCloseTo((room * 3) / 4);
  });

  test('narrows the space between palettes before either has less than a swatch', () => {
    const rings = ringsOf(arcShape({ center, radius: 15, start: 270, end: 90 }), [0, 20]);
    const room = rings[0]!.run.length;
    const short = shareFoldedRings(rings, [20, 20], 'center', 28, 20);
    expect(short.map((r) => r.run.length)).toEqual([expect.closeTo(20), expect.closeTo(20)]);
    // Too short for two whole swatches: all of it is theirs.
    const tight = shareFoldedRings(rings, [40, 40], 'center', 28, 40);
    expect(tight.map((r) => r.run.length)).toEqual([expect.closeTo(room / 2), expect.closeTo(room / 2)]);
  });

  test('leaves a short palette a swatch beside a long one', () => {
    const [a, b] = shareFoldedRings(folded(), [20, 400], 'center', 28, 20);
    expect(a!.run.length).toBeCloseTo(20);
    expect(b!.run.length).toBeGreaterThan(20);
  });

  test('lays a palette whose length is not yet measured too', () => {
    const rings = folded();
    expect(shareFoldedRings(rings, [20], 'center', 10)).toHaveLength(2);
    expect(shareFoldedRings(rings, [], 'center', 10)).toHaveLength(2);
  });

  test('leaves rings that are not shared as they are', () => {
    const rings = ringsOf(arcShape({ center, radius: 100, start: 270, end: 90 }), [0, 20]);
    expect(shareFoldedRings(rings, [20, 20], 'center', 10)).toEqual(rings);
  });
});

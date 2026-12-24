import { describe, expect, it } from 'vitest';
import type { AnchorSet } from './anchorEdits';
import { measureAnchorPath, drapeFalloff, drapeBand, drapeWeights } from './drape';

/** An open polyline along +X with anchors every 10 units. */
const line = (n: number): AnchorSet => ({
  anchors: [Array.from({ length: n }, (_, i) => ({ x: i * 10, y: 0 }))],
  closed: [false],
});

/** A closed square, 100 units a side, anchored at its corners. */
const square = (): AnchorSet => ({
  anchors: [[{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]],
  closed: [true],
});

describe('drapeFalloff', () => {
  it('is 1 at the selection and 0 at the radius for every curve', () => {
    for (const f of ['smooth', 'linear', 'sharp'] as const) {
      expect(drapeFalloff(f, 0, 10)).toBe(1);
      expect(drapeFalloff(f, 10, 10)).toBe(0);
      expect(drapeFalloff(f, 12, 10)).toBe(0);
    }
  });

  it('orders the curves at the midpoint: smooth and linear meet, sharp falls below', () => {
    expect(drapeFalloff('linear', 5, 10)).toBeCloseTo(0.5);
    expect(drapeFalloff('smooth', 5, 10)).toBeCloseTo(0.5);
    expect(drapeFalloff('sharp', 5, 10)).toBeCloseTo(0.25);
    // Smooth holds near 1 close in, where linear has already fallen.
    expect(drapeFalloff('smooth', 1, 10)).toBeGreaterThan(drapeFalloff('linear', 1, 10));
  });

  it('gives nothing at a radius of zero', () => {
    expect(drapeFalloff('linear', 0, 0)).toBe(0);
  });
});

describe('measureAnchorPath', () => {
  it('refuses a sample count that is not a finite number', () => {
    for (const samples of [NaN, Infinity]) expect(() => measureAnchorPath(line(3), { samples })).toThrow(RangeError);
  });
});

describe('drapeWeights', () => {
  it('weights neighbors by their distance along the path', () => {
    const w = drapeWeights(measureAnchorPath(line(6)), [0], 30, 'linear');
    expect(w.get(0)).toBe(1);
    expect(w.get(1)).toBeCloseTo(2 / 3);
    expect(w.get(2)).toBeCloseTo(1 / 3);
    expect(w.has(3)).toBe(false);
  });

  it('measures in screen pixels under a scale', () => {
    const w = drapeWeights(measureAnchorPath(line(4), { scale: { x: 2, y: 2 } }), [0], 30, 'linear');
    // Anchor 1 is 20px away at 2x, not 10.
    expect(w.get(1)).toBeCloseTo(1 / 3);
    expect(w.has(2)).toBe(false);
  });

  it('wraps round the seam of a closed subpath', () => {
    const w = drapeWeights(measureAnchorPath(square()), [0], 150, 'linear');
    // Anchors 1 and 3 are both one side away; anchor 2 is two sides away either way.
    expect(w.get(1)).toBeCloseTo(1 / 3);
    expect(w.get(3)).toBeCloseTo(1 / 3);
    expect(w.has(2)).toBe(false);
  });

  it('follows the curve, not the chord', () => {
    // A half-circle-ish arch: the chord from end to end is 100, the arc longer.
    const arch: AnchorSet = {
      anchors: [[
        { x: 0, y: 0, outHandle: { x: 0, y: -66 } },
        { x: 100, y: 0, inHandle: { x: 100, y: -66 } },
      ]],
      closed: [false],
    };
    const w = drapeWeights(measureAnchorPath(arch), [0], 110, 'linear');
    expect(w.has(1)).toBe(false);
  });

  it('leaves a subpath with no selected anchor alone', () => {
    const two: AnchorSet = {
      anchors: [line(2).anchors[0]!, [{ x: 0, y: 5 }, { x: 10, y: 5 }]],
      closed: [false, false],
    };
    const w = drapeWeights(measureAnchorPath(two), [0], 100, 'linear');
    expect([...w.keys()].sort()).toEqual([0, 1]);
  });
});

describe('drapeBand', () => {
  it('covers the stretch within the radius, cut at the radius', () => {
    const set = line(6);
    const band = drapeBand(measureAnchorPath(set), set, [2], 15);
    expect(band).toHaveLength(1);
    const run = band[0]!;
    expect(run[0]!.x).toBeCloseTo(5);
    expect(run.at(-1)!.x).toBeCloseTo(35);
  });

  it('draws on the geometry it is given, measured on the original', () => {
    const origin = line(3);
    const moved: AnchorSet = { anchors: [origin.anchors[0]!.map((a) => ({ x: a.x, y: a.y + 50 }))], closed: [false] };
    const band = drapeBand(measureAnchorPath(origin), moved, [0], 100);
    expect(band[0]!.every((p) => p.y === 50)).toBe(true);
  });

  it('joins a stretch across the seam of a closed subpath into one run', () => {
    const set = square();
    const band = drapeBand(measureAnchorPath(set), set, [0], 50);
    expect(band).toHaveLength(1);
    const run = band[0]!;
    // From halfway up the left side, round the first corner, to halfway along the top.
    expect(run[0]!.x).toBe(0);
    expect(run[0]!.y).toBeCloseTo(50, 5);
    expect(run.at(-1)!.x).toBeCloseTo(50, 5);
    expect(run.some((p) => p.x === 0 && p.y === 0)).toBe(true);
  });

  it('gives a run per separated stretch', () => {
    const set = line(10);
    expect(drapeBand(measureAnchorPath(set), set, [1, 8], 5)).toHaveLength(2);
  });

  it('leaves out the middle of an edge between two selected anchors farther apart than twice the radius', () => {
    const set: AnchorSet = { anchors: [[{ x: 0, y: 0 }, { x: 100, y: 0 }]], closed: [false] };
    const band = drapeBand(measureAnchorPath(set), set, [0, 1], 20);
    expect(band).toHaveLength(2);
    expect(band[0]!.at(-1)!.x).toBeCloseTo(20);
    expect(band[1]![0]!.x).toBeCloseTo(80);
  });

  it('follows a segment curved since it was measured straight', () => {
    const measured: AnchorSet = { anchors: [[{ x: 0, y: 0 }, { x: 100, y: 0 }]], closed: [false] };
    const curved: AnchorSet = {
      anchors: [[{ x: 0, y: 0, outHandle: { x: 0, y: 100 } }, { x: 100, y: 0, inHandle: { x: 100, y: 100 } }]],
      closed: [false],
    };
    const [run] = drapeBand(measureAnchorPath(measured), curved, [0], 150);
    expect(run!.some((p) => Math.abs(p.x - 50) < 1e-9 && Math.abs(p.y - 75) < 1e-9)).toBe(true);
  });

  it('draws nothing at a radius of zero', () => {
    const set = line(3);
    expect(drapeBand(measureAnchorPath(set), set, [0], 0)).toEqual([]);
  });
});

it('draws no zero-radius band when coincident anchors separate', () => {
  const start = line(3);
  start.anchors[0]![0]!.x = 10;
  expect(drapeBand(measureAnchorPath(start), line(3), [0], 0)).toEqual([]);
});

it('measures a seam bevel from its midpoint and draws the matching live cut', () => {
  const start = square();
  start.anchors[0]![0]!.corner = { shape: 'bevel', radius: 20 };
  const measure = measureAnchorPath(start);
  expect(measure.subpaths[0]!.length).toBeCloseTo(360 + Math.hypot(20, 20), 8);
  const live = square();
  live.anchors[0]![0]!.corner = { shape: 'bevel', radius: 40 };
  const [band] = drapeBand(measure, live, [0], 5);
  expect(band!.length).toBeGreaterThan(2);
  for (const point of band!) expect(point.x + point.y).toBeCloseTo(40, 8);
});

/** A right angle through (100, 0), 100 a side, its middle anchor rounded by `radius`. */
const elbow = (radius?: number): AnchorSet => ({
  anchors: [[{ x: 0, y: 0 }, { x: 100, y: 0, ...(radius ? { corner: { shape: 'round', radius } } : {}) }, { x: 100, y: 100 }]],
  closed: [false],
});

it('follows a corner rounded since the path was measured', () => {
  const [run] = drapeBand(measureAnchorPath(elbow()), elbow(40), [1], 150);
  expect(run![0]).toMatchObject({ x: 0, y: 0 });
  expect(run!.at(-1)).toMatchObject({ x: 100, y: 100 });
  // The arc's center is (60, 40): every point between its ends is 40 from there, with no gap a chord would cut.
  const arc = run!.filter((p) => p.x > 60 + 1e-6 && p.y < 40 - 1e-6);
  expect(arc.length).toBeGreaterThan(20);
  for (const p of arc) expect(Math.hypot(p.x - 60, p.y - 40)).toBeCloseTo(40, 1);
  for (let i = 1; i < arc.length; i++) expect(Math.hypot(arc[i]!.x - arc[i - 1]!.x, arc[i]!.y - arc[i - 1]!.y)).toBeLessThan(5);
});

it('reaches as far along the edges of a corner sharpened or recut since the path was measured', () => {
  const ends = (run: { x: number; y: number }[]) => [run[0]!.x, run.at(-1)!.y];
  const measure = measureAnchorPath(elbow(40));
  // 40 units of straight edge past the cut, which ends 40 from the anchor.
  const reach = (measure.subpaths[0]!.length - 120) / 2 + 40;
  for (const live of [elbow(40), elbow(), elbow(10)]) {
    const [from, to] = ends(drapeBand(measure, live, [1], reach)[0]!);
    expect(from).toBeCloseTo(20, 6);
    expect(to).toBeCloseTo(80, 6);
  }
});

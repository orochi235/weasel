import { describe, expect, it } from 'vitest';
import type { MeasuredPolyline } from './dash';
import type { RibbonPolyline } from './expandPolyline';
import { splitForDash } from './dash';

const line = (points: number[], closed = false): MeasuredPolyline => ({ points, closed });
const SQUARE = line([0, 0, 10, 0, 10, 10, 0, 10], true);
const runLength = (pl: MeasuredPolyline): number => {
  let len = 0;
  for (let i = 2; i < pl.points.length; i += 2) {
    len += Math.hypot(pl.points[i] - pl.points[i - 2], pl.points[i + 1] - pl.points[i - 1]);
  }
  return len;
};

describe('splitForDash', () => {
  it('starts in the gap a phase lands on within float noise of a dash end', () => {
    const runs = splitForDash(line([0, 0, 1, 0]), [0.1, 0.1], 0.3);
    expect(runs.every((r) => runLength(r) > 0.05)).toBe(true);
    expect(runs[0].points[0]).toBeCloseTo(0.1);
  });

  it('dashes a path scaled down with its pattern as it dashes at full size', () => {
    const k = 1e-10;
    const runs = splitForDash(line([0, 0, 4 * k, 0]), [k, k]);
    expect(runs.map((r) => [r.points[0] / k, r.points[r.points.length - 2] / k].map(Math.round))).toEqual([[0, 1], [2, 3]]);
  });

  it('closes a dash exactly as long as a closed subpath into one loop', () => {
    const runs = splitForDash(SQUARE, [40, 40]);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ closed: true, points: [0, 0, 10, 0, 10, 10, 0, 10] });
  });

  it('joins a dash ending exactly at the seam to the one starting there', () => {
    const runs = splitForDash(SQUARE, [10, 5, 25, 5]);
    expect(runs).toHaveLength(1);
    expect(runs[0].points).toEqual([10, 5, 10, 10, 0, 10, 0, 0, 10, 0]);
  });

  it('draws a zero-length dash due at the seam of a closed subpath whose start sat in a gap', () => {
    const runs = splitForDash(SQUARE, [0, 6], 2);
    expect(runs).toHaveLength(7);
    expect(runs.some((r) => r.points.length === 4 && r.points.every((v) => v === 0))).toBe(true);
  });

  it('draws a zero-length dash at the seam once when the start drew it', () => {
    expect(splitForDash(SQUARE, [0, 8])).toHaveLength(5);
  });
});

describe('a dashed line measured from an origin', () => {
  it('keeps the origin on every dash, a joined and a zero-length one included', () => {
    const origin = { x: 20_000, y: 0 };
    const square = { points: [0, 0, 10, 0, 10, 10, 0, 10], closed: true, origin };
    const line = { points: [0, 0, 10, 0], closed: false, origin };
    const dashes = [...splitForDash(square, [6, 4], 3), ...splitForDash(line, [0, 5])];
    expect(dashes.length).toBeGreaterThan(4);
    for (const d of dashes) expect(d.origin).toEqual(origin);
  });
});

describe('a dash walk records where its runs begin and which way a dot faces', () => {
  const tangentOf = (r: MeasuredPolyline) => (r as RibbonPolyline).tangent;
  const isDotAt = (r: MeasuredPolyline, x: number, y: number) =>
    r.points.length >= 4 && r.points.every((v, k) => Math.abs(v - (k % 2 === 0 ? x : y)) < 1e-9);
  const interiorAt = (r: MeasuredPolyline, x: number, y: number) => {
    for (let k = 2; k + 2 < r.points.length; k += 2) if (r.points[k] === x && r.points[k + 1] === y) return true;
    return false;
  };
  // Out along x and back to the start, then round a box to it: the start is visited twice.
  const REVISITED = line([0, 0, 2, 0, 0, 0, 0, 4, 3, 4, 3, 0], true);

  it('faces a dot due at a vertex along the segment that reached it, not the one after', () => {
    const runs = splitForDash(line([0, 0, 10, 0, 20, 10]), [0, 10]);
    const dot = runs.find((r) => isDotAt(r, 10, 0))!;
    expect(tangentOf(dot)?.[0]).toBeCloseTo(1);
    expect(tangentOf(dot)?.[1]).toBeCloseTo(0);
  });

  it('puts no dot on a lone point, which walks no segment', () => {
    expect(splitForDash(line([10, 10]), [0, 5])).toEqual([]);
    expect(splitForDash(line([10, 10]), [5, 5])).toEqual([]);
  });

  it('caps both dashes at a start revisited mid-walk when the walk began in a gap', () => {
    const runs = splitForDash(REVISITED, [6, 4], 6);
    expect(runs).toHaveLength(2);
    for (const r of runs) expect(interiorAt(r, 0, 0)).toBe(false);
  });

  it('leaves the only dash open when it begins on the second visit to the start and ends at the seam', () => {
    const runs = splitForDash(REVISITED, [14, 4], 14);
    expect(runs).toHaveLength(1);
    expect(runs[0]!.closed).toBe(false);
    expect(runs[0]!.points.slice(0, 2)).toEqual([0, 0]);
    expect(runs[0]!.points.slice(-2)).toEqual([0, 0]);
  });

  it('keeps a start dot its own run, facing its segment, when a later dash reaches the seam', () => {
    const runs = splitForDash(line([0, 0, 10, 10, 10, -10, 0, -10], true), [0, 10, 50, 10]);
    const dot = runs.find((r) => isDotAt(r, 0, 0))!;
    expect(dot).toBeDefined();
    expect(tangentOf(dot)?.[0]).toBeCloseTo(Math.SQRT1_2);
    expect(tangentOf(dot)?.[1]).toBeCloseTo(Math.SQRT1_2);
    expect(runs.some((r) => r !== dot && r.points.slice(-2).every((v) => v === 0))).toBe(true);
  });
});

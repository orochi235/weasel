import { describe, expect, it } from 'vitest';
import type { PenAnchor } from './anchors';
import { cubicPointAt, type Point } from './cubicMath';
import { fitPointRun } from './fitRun';

const unit = (x: number, y: number): Point => ({ x: x / Math.hypot(x, y), y: y / Math.hypot(x, y) });
const angle = (p: Point) => Math.atan2(p.y, p.x);

describe('fitPointRun', () => {
  it('holds a nearly straight run to its end tangents rather than taking the chord', () => {
    const pts = [{ x: 0, y: 0 }, { x: 10, y: 0.1 }, { x: 20, y: 0 }];
    const out: PenAnchor[] = [];
    fitPointRun(pts, unit(10, 0.1), unit(-10, 0.1), 0.2, out, false);
    expect(out).toHaveLength(2);
    const leave = out[0]!.outHandle!, arrive = out[1]!.inHandle!;
    expect(angle({ x: leave.x, y: leave.y })).toBeCloseTo(angle(unit(10, 0.1)), 9);
    expect(angle({ x: arrive.x - 20, y: arrive.y })).toBeCloseTo(angle(unit(-10, 0.1)), 9);
  });

  it('holds a two-point run to its end tangents', () => {
    const out: PenAnchor[] = [];
    fitPointRun([{ x: 0, y: 0 }, { x: 10, y: 0 }], unit(1, 1), unit(-1, 1), 0.1, out, false);
    expect(out[0]!.outHandle!.y).toBeGreaterThan(0);
    expect(out[1]!.inHandle!.y).toBeGreaterThan(0);
  });

  it('keeps a two-point run within the tolerance of the line between them', () => {
    const a = { x: 0, y: 0 }, e = { x: 10, y: 0 };
    for (const [start, end] of [[unit(1, 1), unit(-1, 1)], [unit(-1, 0.2), unit(1, 1)]] as const) {
      const out: PenAnchor[] = [];
      fitPointRun([a, e], start, end, 0.1, out, false);
      const { outHandle } = out[0]!, { inHandle } = out[1]!;
      expect(angle(outHandle!)).toBeCloseTo(angle(start), 9);
      expect(angle({ x: inHandle!.x - e.x, y: inHandle!.y })).toBeCloseTo(angle(end), 9);
      for (let t = 0; t <= 1; t += 1 / 64) {
        const p = cubicPointAt(a, outHandle!, inHandle!, e, t);
        expect(Math.hypot(p.x - Math.min(10, Math.max(0, p.x)), p.y)).toBeLessThanOrEqual(0.1 + 1e-9);
      }
    }
  });

  it('fits a straight run whose tangents run along it as a line', () => {
    const out: PenAnchor[] = [];
    fitPointRun([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }], unit(1, 0), unit(-1, 0), 0.1, out, false);
    expect(out).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }]);
  });

  it('keeps one tangent through each split of a bending run, the first interval included', () => {
    const pts = [0, 1, 2, 3, 4, 5].map((k) => ({ x: Math.cos(k * 0.6) * 10, y: Math.sin(k * 0.6) * 10 }));
    const out: PenAnchor[] = [];
    fitPointRun(pts, unit(0, 1), unit(Math.cos(3), Math.sin(3)), 1e-6, out, false);
    expect(out.length).toBeGreaterThan(2);
    for (const a of out.slice(1, -1)) {
      const back = { x: a.inHandle!.x - a.x, y: a.inHandle!.y - a.y }, on = { x: a.outHandle!.x - a.x, y: a.outHandle!.y - a.y };
      expect(back.x * on.y - back.y * on.x).toBeCloseTo(0, 9);
      expect(back.x * on.x + back.y * on.y).toBeLessThan(0);
    }
  });

  it('finds a longer prefix that fits past a shorter one that does not', () => {
    const out: PenAnchor[] = [];
    const pts = [0, 10, 0, 20, 0].map((x) => ({ x, y: 0 }));
    fitPointRun(pts, unit(1, 0), unit(-1, 0), 0.1, out, false);
    expect(out.map((a) => a.x)).toEqual([0, 20, 0]);
  });
});


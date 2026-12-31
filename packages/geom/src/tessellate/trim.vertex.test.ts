import { describe, expect, it } from 'vitest';
import { cutPolyline, trimPolyline, trimPolylineFrom } from './trim';

describe('trimPolyline at a vertex', () => {
  const bent = { points: [0, 0, 10, 0, 10, 10], closed: false };

  it('starts at the vertex once when the start inset lands on it', () => {
    expect(trimPolyline(bent, 10, 0)!.points).toEqual([10, 0, 10, 10]);
  });

  it('ends at the vertex once when the end inset lands on it', () => {
    expect(trimPolyline(bent, 0, 10)!.points).toEqual([0, 0, 10, 0]);
  });

  // A cut a float's rounding past a vertex left a sliver segment whose direction is noise,
  // which skewed a butt end and a head's angle.
  it('ends at the vertex when the end cut lands within float rounding of it', () => {
    expect(trimPolyline(bent, 0, 10 - 1e-6)!.points).toEqual([0, 0, 10, 0]);
  });

  it('starts at the vertex when the start cut lands within float rounding of it', () => {
    expect(trimPolyline(bent, 10 - 1e-6, 0)!.points).toEqual([10, 0, 10, 10]);
  });

  it('snaps to a vertex on either side of the sampled segment', () => {
    const path = { points: [0, 0, 1, 2, 2, 0], closed: false, widths: new Float32Array([1, 2, 3]) };
    const distance = Math.hypot(1, 2);
    for (const inset of [Math.fround(distance), Math.fround(distance - 2 ** -22)]) {
      const head = trimPolylineFrom(path, inset, 0)!;
      expect(head.start).toBe(distance);
      expect(head.polyline.points).toEqual([1, 2, 2, 0]);
      expect(Array.from(head.polyline.widths!)).toEqual([2, 3]);
      const tail = trimPolyline(path, 0, inset)!;
      expect(tail.points).toEqual([0, 0, 1, 2]);
      expect(Array.from(tail.widths!)).toEqual([1, 2]);
    }
  });

  it('keeps a cut a real distance from the vertex', () => {
    expect(trimPolyline(bent, 0, 10 - 1e-3)!.points).toHaveLength(6);
  });

  it('keeps a cut a real distance from the vertex far from the origin', () => {
    const far = { points: [1e6, 0, 1e6 + 10, 0, 1e6 + 10, 10], closed: false };
    expect(trimPolyline(far, 9.75, 0)!.points).toEqual([1e6 + 9.75, 0, 1e6 + 10, 0, 1e6 + 10, 10]);
  });
});

describe('cutPolyline on a run millions of units long', () => {
  it('keeps a window a float32 of the whole run could not tell from empty', () => {
    const line = { points: [0, 0, 3_000_000, 0], closed: false };
    const { points } = cutPolyline(line, 1_500_000, 1_500_001)!;
    expect(points).toHaveLength(4);
    expect(points[2] - points[0]).toBeCloseTo(1, 6);
  });

  it('keeps a cut a fraction of a unit from a vertex, and lands one on it', () => {
    const bent = { points: [0, 0, 1_500_000, 0, 1_500_000, 1_500_000], closed: false };
    expect(cutPolyline(bent, 1_499_000, 1_500_000.25)!.points).toEqual([1_499_000, 0, 1_500_000, 0, 1_500_000, 0.25]);
    expect(cutPolyline(bent, 1_499_000, 1_500_000)!.points).toEqual([1_499_000, 0, 1_500_000, 0]);
    expect(cutPolyline(bent, 0, 3_000_000)).toBe(bent);
  });
});

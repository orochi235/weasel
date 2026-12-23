import { describe, expect, it } from 'vitest';
import type { Mat4, Vec3 } from '@weasel-js/geom/3d';
import { HEAD } from './head';
import { LINE_FLOATS, STARTS_SEGMENT, flagsAt, packLines, type Line3 } from './pack';
import { SCREEN_FLOATS, writeScreenLengths } from './screen';

const HALF = { x: 50, y: 50 };
/** An orthographic view `pxPerUnit` pixels a unit across, looking down -z, with the near plane at z = 1000. */
const ortho = (pxPerUnit: number): Mat4 => {
  const s = pxPerUnit / HALF.x;
  return [s, 0, 0, 0, 0, s, 0, 0, 0, 0, -1 / 1000, 0, 0, 0, 0, 1];
};
const v = (x: number, y = 0, z = 0): Vec3 => ({ x, y, z });
const arrow = (points: Vec3[]): Line3 => ({ runs: [{ points }], color: [1, 1, 1, 1], width: 4 });

/** Each segment's `[head length, from end, from start, base, cut]` in pixels, read off its first vertex. */
function measured(lines: Line3[], vp: Mat4): number[][] {
  const packed = packLines(lines);
  const out = new Float32Array((packed.length / LINE_FLOATS) * SCREEN_FLOATS);
  writeScreenLengths(packed, vp, HALF, out);
  const rows: number[][] = [];
  for (let i = 0; i < packed.length / LINE_FLOATS; i++) {
    if (flagsAt(packed, i) & STARTS_SEGMENT) rows.push(Array.from(out.slice(i * SCREEN_FLOATS, (i + 1) * SCREEN_FLOATS)));
  }
  return rows;
}

describe('writeScreenLengths', () => {
  it('caps a head by the run’s length on screen where its early segments project short', () => {
    // A 100-unit leg seen nearly end-on, 1 px on screen, then 20 units across, 20 px: half the run is 10.5 px.
    const rows = measured([arrow([v(-1, 0, -99.995), v(0), v(20)])], ortho(1));
    expect(rows.map((r) => r.map((x) => Number(x.toFixed(3))))).toEqual([[10.5, 20, 21, 10.5, 9.45], [10.5, 0, 20, 10.5, 9.45]]);
  });

  it('gives a long run the whole head where its last segment is seen nearly end-on', () => {
    // 100 px across, then a last 10-unit leg that shows 1 px.
    const rows = measured([arrow([v(-10), v(0), v(0.1, 0, 9.9995)])], ortho(10));
    expect(rows[0]![0]).toBe(16);
    expect(rows[0]![3]).toBeCloseTo(16);
  });

  it('measures each run alone, ends its last segment at exactly 0, and counts nothing behind the near plane', () => {
    const rows = measured([
      arrow([v(0), v(10)]),
      arrow([v(0), v(10)]),
      arrow([v(0, 0, 2000), v(10, 0, 2000)]),
    ], ortho(1));
    expect(rows).toEqual([[5, 0, 10, 5, 4.5], [5, 0, 10, 5, 4.5], [0, 0, 0, 0, 0]]);
  });

  it('starts the distance walk at exactly zero for fractional projected lengths', () => {
    const rows = measured([arrow([v(0), v(1), v(2)])], ortho(10.1));
    expect(rows[1]![1]).toBe(0);
    expect(rows[0]![1]).toBe(rows[1]![2]);
    expect(rows[0]![3]).toBe(rows[0]![1]);
  });

  it('measures the arrowhead only along the piece visible after a near-plane excursion', () => {
    const rows = measured([arrow([v(0), v(100), v(104, 0, 2000), v(112)])], ortho(1));
    expect(rows.slice(0, 2)).toEqual([[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]);
    expect(rows[2]!.slice(0, 4)).toEqual([2, 0, 4, 2]);
    expect(rows[2]![4]).toBeCloseTo(1.8);
  });

  it('measures the arrowhead only along the piece visible after a far-plane excursion', () => {
    const rows = measured([arrow([v(0), v(100), v(104, 0, -2000), v(112)])], ortho(1));
    expect(rows.slice(0, 2)).toEqual([[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]);
    expect(rows[2]!.slice(0, 4)).toEqual([2, 0, 4, 2]);
    expect(rows[2]![4]).toBeCloseTo(1.8);
  });

  it.each([
    { name: 'a wide shaft cut inside the head', width: 10, lenRatio: 4, points: [v(16, 60), v(16), v(0)], base: 28 },
    // The run crosses the cutoff, turns back inside it, and leaves the triangle's side before it reaches the base.
    { name: 'a loop beside the head', width: 2, lenRatio: 20, points: [v(40, 0), v(19, 0), v(12, 14), v(18.5, 0), v(0)], base: null },
  ])('stops the shaft at the base where running on would show it past the head: $name', ({ width, lenRatio, points, base }) => {
    const rows = measured([{ ...arrow(points), width, head: { ...HEAD, lenRatio } }], ortho(1));
    const row = rows.at(-1)!;
    expect(row[0]).toBeCloseTo(20);
    if (base !== null) expect(row[3]).toBeCloseTo(base);
    expect(row[4]).toBe(row[3]);
  });

  it.each([
    { name: 'a retraced vertical leg', points: [v(0, -30), v(0, 8), v(0)], length: 16, base: 32, cut: 30.4 },
    { name: 'a right angle', points: [v(-30), v(0), v(0, 6)], length: 10, base: 14, cut: 14 },
    { name: 'a horizontal reversal', points: [v(-20), v(8.5), v(1)], length: 16, base: 31, cut: 29.4 },
    { name: 'a tight coil', points: [v(0), v(4), v(4, 3), v(0, 3), v(0)], length: 5, base: 7, cut: 3 + Math.sqrt(11.25) },
    { name: 'a cutoff outside a narrow triangle', aspect: 0.2, points: [v(-30), v(0), v(0, 15)], length: 16,
      base: 15 + Math.sqrt(31), cut: 15 + Math.sqrt(31) },
  ])('places the base and cutoff for $name', ({ points, length, base, cut, aspect = HEAD.aspect }) => {
    const head = { ...HEAD, aspect, lenRatio: length === 10 ? 5 : 8 };
    const [row] = measured([{ ...arrow(points), head }], ortho(1));
    expect(row![0]).toBeCloseTo(length);
    expect(row![3]).toBeCloseTo(base);
    expect(row![4]).toBeCloseTo(cut);
  });

  it('leaves a headless run’s floats as they were, since nothing reads them', () => {
    const packed = packLines([{ ...arrow([v(0), v(10)]), head: null }, arrow([v(0), v(10)])]);
    const out = new Float32Array((packed.length / LINE_FLOATS) * SCREEN_FLOATS).fill(-1);
    expect(writeScreenLengths(packed, ortho(1), HALF, out)).toBe(1);
    expect(Array.from(out.slice(0, SCREEN_FLOATS))).toEqual([-1, -1, -1, -1, -1]);
    expect(Array.from(out.slice(-SCREEN_FLOATS))).toEqual([5, 0, 10, 5, 4.5]);
  });
});

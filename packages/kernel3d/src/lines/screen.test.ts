import { describe, expect, it } from 'vitest';
import type { Mat4, Vec3 } from '@weasel-js/geom/3d';
import { HEAD, layoutLine } from './head';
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

/** Each segment's `[run, from end, from start]` in pixels, read off its first vertex. */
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
    expect(rows.map((r) => r.map((x) => Number(x.toFixed(3))))).toEqual([[21, 20, 21], [21, 0, 20]]);
    expect(layoutLine(2, rows[0]![0]!, HEAD).headLen).toBeCloseTo(10.5, 3);
  });

  it('gives a long run the whole head where its last segment is seen nearly end-on', () => {
    // 100 px across, then a last 10-unit leg that shows 1 px.
    const rows = measured([arrow([v(-10), v(0), v(0.1, 0, 9.9995)])], ortho(10));
    expect(rows[0]![0]).toBeCloseTo(101, 3);
    expect(layoutLine(2, rows[0]![0]!, HEAD)).toMatchObject({ headLen: 16, shaftHalf: 2 });
  });

  it('measures each run alone, ends its last segment at exactly 0, and counts nothing behind the near plane', () => {
    const rows = measured([
      arrow([v(0), v(10)]),
      arrow([v(0), v(10)]),
      arrow([v(0, 0, 2000), v(10, 0, 2000)]),
    ], ortho(1));
    expect(rows).toEqual([[10, 0, 10], [10, 0, 10], [0, 0, 0]]);
  });

  it('starts the distance walk at exactly zero for fractional projected lengths', () => {
    const rows = measured([arrow([v(0), v(1), v(2)])], ortho(10.1));
    expect(rows[1]![1]).toBe(0);
    expect(rows[0]![1]).toBe(rows[1]![2]);
    expect(rows[0]![0]).toBe(rows[0]![2]);
  });

  it('measures the arrowhead only along the piece visible after a near-plane excursion', () => {
    const rows = measured([arrow([v(0), v(100), v(104, 0, 2000), v(112)])], ortho(1));
    expect(rows).toEqual([[0, 0, 0], [0, 0, 0], [4, 0, 4]]);
  });

  it('leaves a headless run’s floats as they were, since nothing reads them', () => {
    const packed = packLines([{ ...arrow([v(0), v(10)]), head: null }, arrow([v(0), v(10)])]);
    const out = new Float32Array((packed.length / LINE_FLOATS) * SCREEN_FLOATS).fill(-1);
    expect(writeScreenLengths(packed, ortho(1), HALF, out)).toBe(1);
    expect(Array.from(out.slice(0, SCREEN_FLOATS))).toEqual([-1, -1, -1]);
    expect(Array.from(out.slice(-SCREEN_FLOATS))).toEqual([10, 0, 10]);
  });
});

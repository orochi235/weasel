import { describe, expect, it } from 'vitest';
import { tangentAt, type Seg } from './cornerSegments';

const cubic = (...xy: number[]): Seg => ({
  line: false,
  p0: { x: xy[0], y: xy[1] }, c1: { x: xy[2], y: xy[3] }, c2: { x: xy[4], y: xy[5] }, p3: { x: xy[6], y: xy[7] },
});

const heading = (seg: Seg, t: number) => {
  const d = tangentAt(seg, t);
  return d && { x: d.x + 0, y: d.y + 0 };
};

describe('tangentAt where the derivative vanishes inside a cubic', () => {
  it('heads the way the curve travels after a reversal', () => {
    expect(heading(cubic(0, 0, 4, 0, -24, 0, 108, 0), 0.25)).toEqual({ x: 1, y: 0 });
  });

  it('heads along the curve, not across it, at a cusp', () => {
    expect(heading(cubic(3, -1, -5, 3, 3, -9, 27, 27), 0.25)).toEqual({ x: 1, y: 0 });
  });

  it('still reads a handle on its end from the next control', () => {
    expect(heading(cubic(0, 0, 0, 0, 10, 0, 10, 10), 0)).toEqual({ x: 1, y: 0 });
    expect(heading(cubic(0, 0, 10, 0, 10, 10, 10, 10), 1)).toEqual({ x: 0, y: 1 });
  });
});

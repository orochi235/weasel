import { describe, expect, it } from 'vitest';
import { PATH_C } from '../commands';
import { PathBuilder } from './builder';
import { decodeContours, flatIndexOf, tangentAt, type Seg } from './cornerSegments';
import { withCorner } from './cornerSpec';
import { cornerCuts, resolveCorners } from './corners';

const cubic = (...xy: number[]): Seg => ({
  line: false,
  p0: { x: xy[0], y: xy[1] }, c1: { x: xy[2], y: xy[3] }, c2: { x: xy[4], y: xy[5] }, p3: { x: xy[6], y: xy[7] },
});

const heading = (seg: Seg, t: number) => {
  const d = tangentAt(seg, t);
  return d && { x: d.x + 0, y: d.y + 0 };
};

describe('tangentAt on a short line', () => {
  it('heads along a line of any length, as along the cubic it equals', () => {
    const line: Seg = { line: true, p0: { x: 0, y: 0 }, c1: { x: 0, y: 0 }, c2: { x: 1e-13, y: 0 }, p3: { x: 1e-13, y: 0 } };
    expect(heading(line, 0.5)).toEqual({ x: 1, y: 0 });
    expect(heading(cubic(0, 0, 1e-13 / 3, 0, 2e-13 / 3, 0, 1e-13, 0), 0.5)).toEqual({ x: 1, y: 0 });
  });
});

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

describe('corners on a path with an implicit start', () => {
  it('keeps a later subpath\'s corner when the first subpath opens with no move', () => {
    const path = withCorner(
      new PathBuilder().lineTo(10, 0).moveTo(20, 0).lineTo(40, 0).lineTo(40, 20).close().build(),
      2, { shape: 'round', radius: 4 },
    );
    const cuts = cornerCuts(path);
    expect(cuts.map((c) => [c.index, c.anchor])).toEqual([[2, { x: 40, y: 0 }]]);
    expect(Array.from(resolveCorners(path).commands)).toContain(PATH_C);
  });

  it('decodes the implicit start as an anchor at the pen that no index numbers', () => {
    const [first, second] = decodeContours(new PathBuilder().lineTo(10, 0).moveTo(20, 0).lineTo(40, 0).build());
    expect(first!.anchors).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }]);
    expect([flatIndexOf(first!, 0), flatIndexOf(first!, 1), flatIndexOf(second!, 0)]).toEqual([undefined, 0, 1]);
  });
});

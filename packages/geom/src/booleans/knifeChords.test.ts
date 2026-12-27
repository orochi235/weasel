import { describe, it, expect } from 'vitest';
import { splitLoops } from './cutPolyline';
import { splitPathByPolyline } from './splitBySegment';
import { PathBuilder } from '../paths/builder';
import { pathContainsPoint } from '../pathHitTest';
import type { Path } from '../path';

const P = (x: number, y: number) => ({ x, y });
const FINE = { flattenTolerance: 1e-4 };

const square = (x0: number, y0: number, x1: number, y1: number, b = new PathBuilder()) =>
  b.moveTo(x0, y0).lineTo(x1, y0).lineTo(x1, y1).lineTo(x0, y1).close();

const filledBy = (pieces: Path[], x: number, y: number): number =>
  pieces.filter((p) => pathContainsPoint(p, x, y, FINE)).length;

describe('splitPathByPolyline chords and loops', () => {
  it('cuts two chords that cross at a vertex of the cut into four pieces', () => {
    const pieces = splitPathByPolyline(square(0, 0, 10, 10).build(), [
      P(-1, 5), P(5, 5), P(11, 5), P(11, -1), P(5, -1), P(5, 11),
    ])!;
    expect(pieces).toHaveLength(4);
    for (const [x, y] of [[2, 2], [8, 2], [2, 8], [8, 8]]) expect(filledBy(pieces, x, y)).toBe(1);
  });

  it('cuts out a loop the cut closes at one of its own vertices', () => {
    const pieces = splitPathByPolyline(square(0, 0, 10, 10).build(), [
      P(1, 1), P(2, 2), P(6, 2), P(4, 6), P(2, 2), P(1, 5),
    ])!;
    expect(pieces).toHaveLength(2);
    expect(filledBy(pieces, 4, 3)).toBe(1);
    expect(filledBy(pieces, 8, 8)).toBe(1);
    expect(pieces.filter((p) => pathContainsPoint(p, 4, 3) && pathContainsPoint(p, 8, 8))).toHaveLength(0);
  });

  it('cuts out a loop the cut closes on the middle of an earlier stretch', () => {
    const pieces = splitPathByPolyline(square(0, 0, 10, 10).build(), [P(1, 2), P(6, 2), P(4, 6), P(3, 2), P(3, 1)])!;
    expect(pieces).toHaveLength(2);
    expect(pieces.filter((p) => pathContainsPoint(p, 4.3, 3, FINE) && pathContainsPoint(p, 8, 8, FINE))).toHaveLength(0);
  });

  it('cuts a cap off a hole along a chord from the hole back to it', () => {
    const annulus = square(3, 7, 7, 3, square(0, 0, 10, 10)).build();
    const pieces = splitPathByPolyline(annulus, [P(4, 4), P(4, 2), P(6, 2), P(6, 4)])!;
    expect(pieces).toHaveLength(2);
    expect(filledBy(pieces, 5, 5)).toBe(0);
    expect(filledBy(pieces, 5, 2.5)).toBe(1);
    expect(filledBy(pieces, 1, 1)).toBe(1);
    expect(filledBy(pieces, 5, 1)).toBe(1);
  });

  it('keeps a hole near a curved rim in the piece that holds it', () => {
    const b = new PathBuilder().moveTo(0, 0).lineTo(32, 0).quadTo(16, 32, 0, 0).close();
    const shape = b.moveTo(0.748, 1.44).lineTo(0.748, 1.45).lineTo(0.752, 1.45).lineTo(0.752, 1.44).close().build();
    expect(pathContainsPoint(shape, 0.75, 1.445, FINE)).toBe(false);
    const pieces = splitPathByPolyline(shape, [P(24, -1), P(24, 40)])!;
    expect(pieces).toHaveLength(2);
    expect(filledBy(pieces, 0.75, 1.445)).toBe(0);
    expect(filledBy(pieces, 0.75, 1.3)).toBe(1);
  });
});

it('erases backtracking from the knife spine', () => {
  for (const points of [
    [P(0, 0), P(10, 0), P(5, 0), P(5, 5)],
    [P(0, 0), P(3, 0), P(8, 0), P(10, 0), P(5, 0), P(5, 5)],
  ]) {
    const split = splitLoops(points);
    expect(split.loops).toEqual([]);
    expect(split.spine.slice(-2)).toEqual([P(5, 0), P(5, 5)]);
  }
});

it('keeps an interior loop when the remainder of the knife grazes the boundary', () => {
  const cut = [P(2, 8), P(4, 8), P(3, 6), P(2, 8), P(5, 0), P(6, 2), P(7, 3), P(8, 2), P(9, 3)];
  expect(splitPathByPolyline(square(0, 0, 10, 10).build(), cut)).toHaveLength(2);
});

it('rejects a loop crossed by a chord at sampled vertices', () => {
  const cut = [P(-1, 5), P(4, 5), P(6, 5), P(11, 5), P(11, -1), P(3, -1),
    P(3, 3), P(7, 3), P(5, 7), P(3, 3)];
  const pieces = splitPathByPolyline(square(0, 0, 10, 10).build(), cut)!;
  expect(pieces).toHaveLength(2);
  expect(filledBy(pieces, 5, 6)).toBe(1);
});

it('cuts a repeated interior ring once in either direction', () => {
  const start = P(2, 2);
  const middle = [P(6, 2), P(6, 6), P(2, 6)];
  for (const repeat of [middle, [...middle].reverse()]) {
    const cut = [start, ...middle, start, ...repeat, start];
    const pieces = splitPathByPolyline(square(0, 0, 10, 10).build(), cut)!;
    expect(pieces).toHaveLength(2);
    expect(filledBy(pieces, 4, 4)).toBe(1);
  }
});

it('starts a chord where the knife leaves a run shared around a corner', () => {
  const cut = [P(-1, 0), P(10, 0), P(10, 5), P(-1, 5)];
  expect(splitPathByPolyline(square(0, 0, 10, 10).build(), cut)).toHaveLength(2);
});

describe('a contour that shares an edge with the cut', () => {
  const big = () => square(0, 0, 100, 100);

  it('keeps the outer boundary out of a loop drawn along part of it', () => {
    const pieces = splitPathByPolyline(big().build(), [P(25, 0), P(75, 0), P(75, 20), P(25, 20), P(25, 0)])!;
    expect(pieces).toHaveLength(2);
    expect(pieces.map((p) => pathContainsPoint(p, 50, 10))).toEqual([false, true]);
    expect(pieces.map((p) => pathContainsPoint(p, 50, 50))).toEqual([true, false]);
  });

  it('leaves a hole with an edge on the chord in the piece on its own side', () => {
    for (const far of [40, 80]) {
      const shape = big().moveTo(40, 60).lineTo(far === 40 ? 60 : 40, far === 40 ? 60 : far)
        .lineTo(60, far).lineTo(far === 40 ? 40 : 60, far === 40 ? far : 60).close().build();
      const pieces = splitPathByPolyline(shape, [P(-10, 60), P(110, 60)])!;
      expect(pieces).toHaveLength(2);
      expect(filledBy(pieces, 50, 50)).toBe(far === 40 ? 0 : 1);
      expect(filledBy(pieces, 50, 70)).toBe(far === 40 ? 1 : 0);
    }
  });

  it('takes a hole that shares an edge with a loop into the loop\'s piece', () => {
    const shape = big().moveTo(40, 40).lineTo(40, 60).lineTo(60, 60).lineTo(60, 40).close().build();
    const pieces = splitPathByPolyline(shape, [P(40, 40), P(70, 40), P(70, 70), P(40, 70), P(40, 40)])!;
    expect(pieces).toHaveLength(2);
    expect(filledBy(pieces, 50, 50)).toBe(0);
    expect(pieces.map((p) => pathContainsPoint(p, 65, 65))).toEqual([false, true]);
  });
});

it('cuts only the loop where the cut leaves by the point it entered at', () => {
  const pieces = splitPathByPolyline(square(0, 0, 10, 10).build(), [P(-2, 5), P(0, 5), P(5, 3), P(5, 7), P(0, 5), P(-1, 5)])!;
  expect(pieces).toHaveLength(2);
  expect(filledBy(pieces, 4, 5)).toBe(1);
  expect(filledBy(pieces, 8, 5)).toBe(1);
});

describe('a slit the cut makes to a hole', () => {
  const ringed = () => {
    const b = new PathBuilder().moveTo(0, 0);
    for (let i = 1; i < 40; i++) {
      const k = (i % 10) * 10;
      const [x, y] = [[k, 0], [100, k], [100 - k, 100], [0, 100 - k]][Math.floor(i / 10)]!;
      b.lineTo(x!, y!);
    }
    return b.close().moveTo(45, 45).lineTo(45, 55).lineTo(55, 55).lineTo(55, 45).close().build();
  };

  it('leaves the loop the same cut closes to be cut out', () => {
    const pieces = splitPathByPolyline(ringed(), [
      P(-5, 50), P(20, 50), P(20, 35), P(30, 35), P(30, 45), P(20, 45), P(20, 50), P(50, 50),
    ])!;
    expect(pieces).toHaveLength(2);
    expect(pieces.map((p) => pathContainsPoint(p, 25, 40))).toEqual([false, true]);
    expect(pieces.map((p) => pathContainsPoint(p, 80, 80))).toEqual([true, false]);
  });

  it('is crossed by a later chord of the cut', () => {
    const pieces = splitPathByPolyline(ringed(), [P(-5, 50), P(50, 50), P(50, 120), P(20, 120), P(20, -5)])!;
    expect(pieces).toHaveLength(4);
    const spots = [[10, 80], [35, 80], [10, 20], [80, 20]] as const;
    for (const [x, y] of spots) expect(filledBy(pieces, x, y)).toBe(1);
    const holding = spots.map(([x, y]) => pieces.findIndex((p) => pathContainsPoint(p, x, y)));
    expect(new Set(holding).size).toBe(4);
    expect(filledBy(pieces, 50, 50)).toBe(0);
  });
});

describe('a chord the outline touches', () => {
  const across = [P(-1, 10), P(21, 10)];
  const shape = (...at: number[]) => {
    const b = new PathBuilder().moveTo(at[0]!, at[1]!);
    for (let i = 2; i < at.length; i += 2) b.lineTo(at[i]!, at[i + 1]!);
    return b.close();
  };
  /** Every spot is in one piece, and no two in the same. */
  const apart = (pieces: Path[], spots: [number, number][]) => {
    expect(pieces).toHaveLength(spots.length);
    for (const [x, y] of spots) expect(filledBy(pieces, x, y)).toBe(1);
    expect(new Set(spots.map(([x, y]) => pieces.findIndex((p) => pathContainsPoint(p, x, y)))).size).toBe(spots.length);
  };

  it("divides the side a notch's tip reaches it from", () => {
    apart(splitPathByPolyline(shape(0, 0, 20, 0, 20, 20, 10, 10, 0, 20).build(), across)!, [[10, 5], [2, 15], [18, 15]]);
  });

  it("divides the side a notch's flat bottom lies on it from", () => {
    apart(
      splitPathByPolyline(shape(0, 0, 20, 0, 20, 20, 15, 20, 15, 10, 5, 10, 5, 20, 0, 20).build(), across)!,
      [[10, 5], [2, 15], [18, 15]],
    );
  });

  it('divides each side where both are touched', () => {
    const both = shape(0, 0, 7, 0, 8, 10, 9, 0, 20, 0, 20, 20, 13, 20, 12, 10, 11, 20, 0, 20).build();
    apart(splitPathByPolyline(both, across)!, [[2, 5], [15, 5], [5, 15], [18, 15]]);
  });

  it('divides the side it bends down to an edge on', () => {
    const box = shape(0, 0, 10, 0, 10, 10, 0, 10).build();
    apart(splitPathByPolyline(box, [P(-1, 3), P(5, 0), P(11, 3)])!, [[1, 1], [9, 1], [5, 5]]);
  });

  it('leaves the side whole round a hole that touches it once, and divides it at one that touches twice', () => {
    const box = () => shape(0, 0, 20, 0, 20, 20, 0, 20);
    const once = splitPathByPolyline(box().moveTo(10, 10).lineTo(8, 14).lineTo(12, 14).close().build(), across)!;
    apart(once, [[10, 5], [10, 18]]);
    expect(filledBy(once, 10, 13)).toBe(0);
    const twice = box().moveTo(6, 10).lineTo(6, 14).lineTo(14, 14).lineTo(14, 10).lineTo(10, 13).close().build();
    apart(splitPathByPolyline(twice, across)!, [[10, 5], [10, 18], [10, 11]]);
  });
});

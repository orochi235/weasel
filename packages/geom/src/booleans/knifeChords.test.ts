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

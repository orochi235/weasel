import { flatRuns } from './pathSubpaths';
import { describe, expect, it } from 'vitest';
import { strokeHitTest } from './pathHitTest';
import { PATH_L, PATH_M, PATH_Z } from './commands';
import { scale } from './affine';
import type { Path } from './path';
import { pathFromD } from './paths/pathFromD';
import { curveSpan, type CurveSpan } from './along/curvePosition';
import { pathLengthTable } from './along/pathTable';

/** The curve span between pen-order lengths `from` and `to` of `path`. */
const lengths = (path: Path, from: number, to: number): CurveSpan => curveSpan(pathLengthTable(path), { from, to })!;

const poly = (commands: number[], coords: number[], origin?: { x: number; y: number }): Path => ({
  kind: 'polygon',
  commands: Uint8Array.from(commands),
  coords: Float32Array.from(coords),
  fillRule: 'nonzero',
  ...(origin ? { origin } : {}),
});

const LINE = poly([PATH_M, PATH_L], [0, 0, 100, 0]);

describe('strokeHitTest — span', () => {
  it('misses a point near the path outside the span', () => {
    const span = lengths(LINE, 0, 50);
    expect(strokeHitTest(LINE, 25, 0, 2, { span })).toBe(true);
    expect(strokeHitTest(LINE, 75, 0, 2, { span })).toBe(false);
    expect(strokeHitTest(LINE, 75, 0, 2)).toBe(true);
  });

  it('reaches past the span end as far as past a path end', () => {
    const span = lengths(LINE, 20, 50);
    expect(strokeHitTest(LINE, 51.9, 0, 2, { span })).toBe(true);
    expect(strokeHitTest(LINE, 52.1, 0, 2, { span })).toBe(false);
    expect(strokeHitTest(LINE, 18.1, 0, 2, { span })).toBe(true);
    expect(strokeHitTest(LINE, 17.9, 0, 2, { span })).toBe(false);
  });

  it('measures a closed subpath in pen order, closing edge last', () => {
    const square = poly([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], [0, 0, 10, 0, 10, 10, 0, 10]);
    const span = lengths(square, 30, 40);
    expect(strokeHitTest(square, 0, 5, 1, { span })).toBe(true);
    expect(strokeHitTest(square, 5, 0, 1, { span })).toBe(false);
    expect(strokeHitTest(square, 10, 5, 1, { span })).toBe(false);
  });

  it('crosses from one subpath to the next at no cost', () => {
    const two = poly([PATH_M, PATH_L, PATH_M, PATH_L], [0, 0, 10, 0, 0, 20, 10, 20]);
    const span = lengths(two, 12, 20);
    expect(strokeHitTest(two, 5, 0, 1, { span })).toBe(false);
    expect(strokeHitTest(two, 0.5, 20, 1, { span })).toBe(false);
    expect(strokeHitTest(two, 5, 20, 1, { span })).toBe(true);
  });

  it('reads a path origin', () => {
    const shifted = poly([PATH_M, PATH_L], [0, 0, 100, 0], { x: 1000, y: 0 });
    expect(strokeHitTest(shifted, 1025, 0, 2, { span: lengths(shifted, 0, 50) })).toBe(true);
    expect(strokeHitTest(shifted, 1075, 0, 2, { span: lengths(shifted, 0, 50) })).toBe(false);
  });

  it('walks a rect from its top-left corner clockwise', () => {
    const rect: Path = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };
    const span = lengths(rect, 0, 10);
    expect(strokeHitTest(rect, 5, 0, 1, { span })).toBe(true);
    expect(strokeHitTest(rect, 10, 5, 1, { span })).toBe(false);
    expect(strokeHitTest(rect, 0, 5, 1, { span })).toBe(false);
  });

  it('cuts a rect span across a corner and into its closing edge', () => {
    const rect: Path = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };
    const span = lengths(rect, 25, 35);
    expect(strokeHitTest(rect, 2, 10, 0.5, { span })).toBe(true);
    expect(strokeHitTest(rect, 8, 10, 0.5, { span })).toBe(false);
    expect(strokeHitTest(rect, 0, 8, 0.5, { span })).toBe(true);
    expect(strokeHitTest(rect, 0, 2, 0.5, { span })).toBe(false);
    expect(strokeHitTest(rect, 10, 5, 0.5, { span })).toBe(false);
  });

  it('an empty span hits nothing', () => {
    const at = (t: number) => ({ run: 0, segment: 0, t });
    expect(curveSpan(pathLengthTable(LINE), { from: 30, to: 30 })).toBeNull();
    expect(strokeHitTest(LINE, 25, 0, 2, { span: { from: at(0.3), to: at(0.3) } })).toBe(false);
    expect(strokeHitTest(LINE, 25, 0, 2, { span: { from: at(0.4), to: at(0.1) } })).toBe(false);
  });

  it('holds under a screen slop', () => {
    const span = lengths(LINE, 0, 50);
    for (const transform of [scale(2, 2), scale(4, 1)]) {
      const slop = { px: 4, transform };
      expect(strokeHitTest(LINE, 25, 0, 0, { span, slop })).toBe(true);
      expect(strokeHitTest(LINE, 75, 0, 0, { span, slop })).toBe(false);
    }
  });
});

describe('strokeHitTest — an empty span on a rect', () => {
  it('hits nothing when the window closes on a corner, from the end of one edge to the start of the next', () => {
    const rect: Path = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };
    const span = { from: { run: 0, segment: 0, t: 1 }, to: { run: 0, segment: 1, t: 0 } };
    expect(strokeHitTest(rect, 10.5, -0.5, 1, { span })).toBe(false);
  });
});

describe('strokeHitTest — a short span of a coarsely flattened curve', () => {
  it('hits at both ends of the span when both project onto the end of one chord', () => {
    // At tolerance 0.5 the quadratic flattens to one chord, and both trim points lie past its end.
    const path = pathFromD('M0 0 Q10.4 0.1 10 0');
    const span = { from: { run: 0, segment: 0, t: 0.97 }, to: { run: 0, segment: 0, t: 0.99 } };
    const at = (t: number) => ({ x: 2 * (1 - t) * t * 10.4 + t * t * 10, y: 2 * (1 - t) * t * 0.1 });
    for (const p of [at(0.97), at(0.99)]) {
      expect(strokeHitTest(path, p.x, p.y, 0.01, { span, flattenTolerance: 0.5 })).toBe(true);
    }
  });
});

it('a curve span starts at its exact head when its projection clamps to zero', () => {
  const path = pathFromD('M0 0Q-2 4 10 0');
  const span = { from: { run: 0, segment: 0, t: 1 / 8 }, to: { run: 0, segment: 0, t: 1 } };
  expect(strokeHitTest(path, -0.28125, 0.875, 0.1, { span, flattenTolerance: 5 })).toBe(true);
});

it('a two-vertex outline retains its authored closing edge', () => {
  expect(flatRuns(pathFromD('M0 0L10 0Z'), 0.5)[0].closed).toBe(true);
});

it('visits the exact head projected at the end of a run before continuing to the next run', () => {
  const path = pathFromD('M0 0Q12 4 10 0 M20 0L30 0');
  const span = { from: { run: 0, segment: 0, t: 7 / 8 }, to: { run: 1, segment: 0, t: 1 } };
  expect(strokeHitTest(path, 10.28125, 0.875, 0.1, { span, flattenTolerance: 5 })).toBe(true);
});

it('keeps the exact span endpoints of a curve flattened to one vertex', () => {
  const path = pathFromD('M0 0Q4 0 0 0Z');
  const span = { from: { run: 0, segment: 0, t: 1 / 4 }, to: { run: 0, segment: 0, t: 1 / 2 } };
  expect(strokeHitTest(path, 2, 0, 0.1, { span, flattenTolerance: 5 })).toBe(true);
});

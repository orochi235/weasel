/**
 * A gradient carried through a map draws at the mapped point what it drew at the point. `offsetAt` is the definition
 * of each kind's ramp position, written from `Paint`'s own words, so the maps are held to it and not to each other.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { GradientPaint, Paint, PatternTransform } from '@weasel-js/paint';
import { invert, transformPoint, type Affine, type Rect } from '@weasel-js/geom';
import { paintToBoundsUnits, paintToLocalUnits } from './paintToLocalUnits';
import { placedPaintThrough } from './placedPaintThrough';
import { runs, spread, tally } from './pbt.fixture';

const STOPS = [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff' }];
type Shaped = Exclude<GradientPaint, { kind: 'linear-gradient' }>;

/** Where along its ramp `fill` is at `(x, y)`, a conic one's as a point on the unit circle, which has no seam. */
function offsetAt(fill: Shaped, x: number, y: number): number[] {
  const [a, b, c, d] = fill.transform ?? [1, 0, 0, 1];
  const [u, v] = transformPoint(invert([a, b, c, d, 0, 0])!, x - fill.center.x, y - fill.center.y);
  if (fill.kind === 'radial-gradient') return [Math.hypot(u, v) / fill.radius];
  const turn = Math.atan2(v, u) - fill.angle;
  return [Math.cos(turn), Math.sin(turn)];
}

const near = (got: number[], want: number[]): void => got.forEach((g, i) => {
  expect(Math.abs(g - want[i]!)).toBeLessThanOrEqual(1e-3 * Math.max(1, Math.abs(want[i]!)));
});

/** A map whose two axes are neither flat nor lie along one another. */
const linear = fc.tuple(spread(-3, 3), spread(-3, 3), spread(-3, 3), spread(-3, 3))
  .filter(([a, b, c, d]) => Math.abs(a * d - b * c) > 0.2) as fc.Arbitrary<[number, number, number, number]>;
const at = fc.record({ x: spread(-50, 50), y: spread(-50, 50) });
const transform: fc.Arbitrary<PatternTransform | undefined> = fc.option(linear, { nil: undefined });
const shaped = (units: 'local' | 'bounds', center: fc.Arbitrary<{ x: number; y: number }>, radius: fc.Arbitrary<number>): fc.Arbitrary<Shaped> => fc.oneof(
  fc.record({ center, radius, transform }).map((g) => ({ kind: 'radial-gradient' as const, ...g, stops: STOPS, units })),
  fc.record({ center, angle: spread(-7, 7), transform }).map((g) => ({ kind: 'conic-gradient' as const, ...g, stops: STOPS, units })),
);
const box: fc.Arbitrary<Rect> = fc.record({ x: spread(-50, 50), y: spread(-50, 50), width: spread(1, 90), height: spread(1, 90) });
const fraction = fc.record({ x: spread(-1, 2), y: spread(-1, 2) });
/** A point far enough from the center for its direction to be read. */
const clear = (fill: Shaped, p: { x: number; y: number }, by: number): boolean => Math.hypot(p.x - fill.center.x, p.y - fill.center.y) > by;

describe('a radial or conic gradient carried through a map, property', () => {
  it('draws through any affine map what it drew before it', async () => {
    const t = tally();
    await fc.assert(fc.property(shaped('local', at, spread(1, 40)), linear, at, at, (fill, m, move, p) => {
      fc.pre(clear(fill, p, 1));
      const map: Affine = [...m, move.x, move.y];
      const placed = placedPaintThrough(fill, map) as Shaped;
      const [x, y] = transformPoint(map, p.x, p.y);
      t.count(`${fill.kind}${placed.transform ? ' stretched' : ''}`);
      near(offsetAt(placed, x, y), offsetAt(fill, p.x, p.y));
    }), runs(600));
    t.atLeast('radial-gradient stretched', 100);
    t.atLeast('conic-gradient stretched', 100);
  });

  it('keeps no transform for a map that only turns, scales, and moves', async () => {
    await fc.assert(fc.property(shaped('local', at, spread(1, 40)), spread(-3, 3), spread(0.2, 4), at, (fill, turn, by, p) => {
      fc.pre(fill.transform === undefined && clear(fill, p, 1));
      const [c, s] = [Math.cos(turn) * by, Math.sin(turn) * by];
      const map: Affine = [c, s, -s, c, 7, -3];
      const placed = placedPaintThrough(fill, map) as Shaped;
      expect(placed.transform).toBeUndefined();
      const [x, y] = transformPoint(map, p.x, p.y);
      near(offsetAt(placed, x, y), offsetAt(fill, p.x, p.y));
    }), runs(300));
  });

  it('draws in a box what it states in fractions of it, and comes back', async () => {
    await fc.assert(fc.property(shaped('bounds', fraction, spread(0.05, 2)), box, fraction, (fill, b, p) => {
      fc.pre(clear(fill, p, 0.05));
      const [x, y] = [b.x + p.x * b.width, b.y + p.y * b.height];
      const local = paintToLocalUnits(fill, b) as Shaped;
      near(offsetAt(local, x, y), offsetAt(fill, p.x, p.y));
      near(offsetAt(paintToBoundsUnits(local as Paint, b) as Shaped, p.x, p.y), offsetAt(fill, p.x, p.y));
    }), runs(600));
  });
});

describe('a gradient in fractions of a box with no height', () => {
  it('keeps its circle, which the box would flatten to nothing', () => {
    const fill: Paint = { kind: 'radial-gradient', center: { x: 0.5, y: 0.5 }, radius: 0.5, stops: STOPS, units: 'bounds' };
    const placed = paintToLocalUnits(fill, { x: 0, y: 0, width: 100, height: 0 }) as Shaped;
    expect(placed.transform).toBeUndefined();
    expect(placed).toMatchObject({ radius: 50 / Math.SQRT2 });
  });
});

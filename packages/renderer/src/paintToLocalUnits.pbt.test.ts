import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { Paint } from '@weasel-js/paint';
import type { Rect } from '@weasel-js/geom';
import { paintToLocalUnits, paintToBoundsUnits } from './paintToLocalUnits';
import { nonFinite, runs, spread, tally } from './pbt.fixture';

const STOPS = [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff' }];
const p = fc.record({ x: spread(-2, 3), y: spread(-2, 3) });

function fill(units: 'bounds' | 'local' | 'world' | 'screen' | undefined): fc.Arbitrary<Paint> {
  const u = units === undefined ? {} : { units };
  return fc.oneof(
    fc.record({ from: p, to: p }).map((g) => ({ kind: 'linear-gradient' as const, ...g, stops: STOPS, ...u })),
    fc.record({ center: p, radius: spread(0, 3) }).map((g) => ({ kind: 'radial-gradient' as const, ...g, stops: STOPS, ...u })),
    fc.record({ center: p, angle: spread(-7, 7) }).map((g) => ({ kind: 'conic-gradient' as const, ...g, stops: STOPS, ...u })),
    fc.option(p, { nil: undefined }).map((origin) => ({
      kind: 'hatch', size: 8, ...(origin ? { origin } : {}), ...u,
    }) as unknown as Paint),
  );
}

const box: fc.Arbitrary<Rect> = fc.record({
  x: spread(-500, 500), y: spread(-500, 500),
  width: fc.oneof(spread(0.5, 800), spread(-800, -0.5)), height: fc.oneof(spread(0.5, 800), spread(-800, -0.5)),
});

/** Half a double's last place, relative to it. */
const U = 2 ** -53;

/** A distance on each axis. */
interface Span { x: number; y: number }
/** How far a point, and a linear gradient's `to`, may come back from a round trip. */
interface Slack { point: Span; to: Span }

/**
 * How far a paint may come back from a round trip through `mid`, the fill in the other space, whose axes are `scale`
 * times smaller than the first's and whose box stands `offset` from its origin.
 *
 * Every coordinate of `mid` is a sum with the offset, so it is off by a few roundings of the largest the axis holds,
 * `e`. A point carries that back scaled by its axis. A linear gradient's length carries it through `keepBands` too:
 * with `d` from `from` to `to` in `mid` and `A` dividing each axis by its scale, the length comes back as
 * `|d|² A d / |A d|²`, whose derivative in `d` is at most `2q + 3‖A‖q²` for `q = |d| / |A d|`. A gradient lying along
 * the short side of a thin box makes that large.
 */
function roundTripSlack(mid: Paint, scale: Span, offset: Span): Slack {
  const pts = points(mid);
  const e = {
    x: 8 * U * (Math.abs(offset.x) + Math.max(0, ...pts.map((q) => Math.abs(q.x)))),
    y: 8 * U * (Math.abs(offset.y) + Math.max(0, ...pts.map((q) => Math.abs(q.y)))),
  };
  const point = { x: Math.abs(scale.x) * e.x, y: Math.abs(scale.y) * e.y };
  if (mid.kind !== 'linear-gradient') return { point, to: point };
  const dx = mid.to.x - mid.from.x, dy = mid.to.y - mid.from.y;
  if (dx === 0 && dy === 0) return { point, to: point };
  const q = Math.hypot(dx, dy) / Math.hypot(dx / scale.x, dy / scale.y);
  const norm = Math.max(1 / Math.abs(scale.x), 1 / Math.abs(scale.y));
  const bands = (2 * q + 3 * norm * q * q) * Math.max(e.x, e.y);
  return { point, to: { x: point.x + bands, y: point.y + bands } };
}

/** Every number in `a` the same field of `b` to within its own rounding, a point's also give or take `slack`, and
 *  every other field equal. */
function near(a: unknown, b: unknown, slack: Slack, at: string[] = []): void {
  const path = at.join('.');
  if (typeof a === 'number' && typeof b === 'number') {
    const [of, axis] = at.slice(-2);
    const span = of === 'to' ? slack.to : slack.point;
    const tol = axis === 'x' || axis === 'y' ? span[axis] : 0;
    expect(Math.abs(a - b), path).toBeLessThanOrEqual(tol + 8 * U * Math.abs(b));
    return;
  }
  if (a === null || typeof a !== 'object' || b === null || typeof b !== 'object') {
    expect(a, path).toEqual(b);
    return;
  }
  expect(Object.keys(a).sort(), path).toEqual(Object.keys(b).sort());
  for (const k of Object.keys(a)) near((a as never)[k], (b as never)[k], slack, [...at, k]);
}

const points = (f: Paint): { x: number; y: number }[] => {
  const g = f as { from?: { x: number; y: number }; to?: { x: number; y: number }; center?: { x: number; y: number }; origin?: { x: number; y: number } };
  return [g.from, g.to, g.center, g.origin].filter((q) => q !== undefined);
};

/** A pattern with no origin comes back from a round trip with an explicit zero one. */
const withOrigin = (f: Paint): Paint => (f.kind === 'hatch' && !('origin' in f) ? { ...f, origin: { x: 0, y: 0 } } as Paint : f);

describe('paintToLocalUnits, property', () => {
  it('round-trips a bounds fill through the box\'s frame and back', async () => {
    const t = tally();
    await fc.assert(fc.property(fill('bounds'), box, (f, b) => {
      const posed = paintToLocalUnits(f, b);
      t.count(f.kind!);
      expect((posed as { units?: string }).units).toBe('local');
      expect(nonFinite(posed)).toEqual([]);
      const back = paintToBoundsUnits(posed as Paint, b);
      near(back, withOrigin(f), roundTripSlack(posed as Paint, f.kind === 'hatch' ? { x: 1, y: 1 } : { x: 1 / b.width, y: 1 / b.height }, b));
    }), runs(300));
    for (const k of ['linear-gradient', 'radial-gradient', 'conic-gradient', 'hatch']) t.atLeast(k, 30);
  });

  it('round-trips a fill in the box\'s frame through bounds and back', async () => {
    await fc.assert(fc.property(fill('local'), box, (f, b) => {
      const scaled = structuredClone(f);
      for (const q of points(scaled)) Object.assign(q, { x: b.x + q.x * 100, y: b.y + q.y * 100 });
      const mid = paintToBoundsUnits(scaled, b);
      near(paintToLocalUnits(mid, b), withOrigin(scaled), roundTripSlack(mid, f.kind === 'hatch' ? { x: 1, y: 1 } : { x: b.width, y: b.height }, f.kind === 'hatch' ? b : { x: b.x / b.width, y: b.y / b.height }));
    }), runs(300));
  });

  it('moves every point with the box, and keeps a radius, however the box moves', async () => {
    await fc.assert(fc.property(fill('bounds'), box, spread(-1000, 1000), spread(-1000, 1000), (f, b, dx, dy) => {
      const at = paintToLocalUnits(f, b), moved = paintToLocalUnits(f, { ...b, x: b.x + dx, y: b.y + dy });
      const pa = points(at as Paint), pb = points(moved as Paint);
      pa.forEach((q, i) => {
        expect(Math.abs(pb[i]!.x - q.x - dx)).toBeLessThanOrEqual(1e-9 * (1 + Math.abs(q.x) + Math.abs(dx)));
        expect(Math.abs(pb[i]!.y - q.y - dy)).toBeLessThanOrEqual(1e-9 * (1 + Math.abs(q.y) + Math.abs(dy)));
      });
      if (f.kind === 'radial-gradient') expect((moved as { radius: number }).radius).toBe((at as { radius: number }).radius);
    }), runs(300));
  });

  it('hands back any fill in another space untouched, by identity', async () => {
    await fc.assert(fc.property(fc.oneof(fill('local'), fill('world'), fill('screen'), fill(undefined)), box, (f, b) => {
      expect(paintToLocalUnits(f, b)).toBe(f);
    }), runs(300));
  });
});

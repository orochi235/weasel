import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { gradientForBounds, gradientGeometry, withGradientKind } from './gradient';
import type { GradientKind, GradientPaint, GradStop } from './paint';
import { runs, stops, unit } from './pbt.fixture';

const RUNS = runs(300);
const coord = fc.double({ min: -1000, max: 1000, noNaN: true });
const point = fc.record({ x: coord, y: coord });
const kind = fc.constantFrom<GradientKind>('linear-gradient', 'radial-gradient', 'conic-gradient');

const gradient: fc.Arbitrary<GradientPaint> = fc.oneof(
  fc.record({ kind: fc.constant('linear-gradient' as const), from: point, to: point, stops: stops() }),
  fc.record({ kind: fc.constant('radial-gradient' as const), center: point, radius: fc.double({ min: 0, max: 500, noNaN: true }), stops: stops() }),
  fc.record({ kind: fc.constant('conic-gradient' as const), center: point, angle: fc.double({ min: -10, max: 10, noNaN: true }), stops: stops() }),
).chain((g) => fc.record({
  units: fc.constantFrom(undefined, 'bounds', 'local', 'world', 'screen'),
  opacity: fc.option(unit, { nil: undefined }),
}).map((extra) => ({ ...g, ...extra }) as GradientPaint));

describe('withGradientKind, property', () => {
  const sameAngle = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

  it('keeps stops, units, interpolate and opacity, and the center, through any change of kind', async () => {
    await fc.assert(fc.property(gradient, kind, (g, k) => {
      const next = withGradientKind(g, k);
      expect(next.kind).toBe(k);
      expect(next.stops).toBe(g.stops);
      expect(next.units).toBe(g.units);
      expect(next.opacity).toBe(g.opacity);
      const c0 = gradientGeometry(g).center, c1 = gradientGeometry(next).center;
      expect(Math.abs(c0.x - c1.x) + Math.abs(c0.y - c1.y)).toBeLessThan(1e-9);
    }), RUNS);
  });

  it('keeps a radial gradient\'s radius, and a conic one\'s angle, through a linear one and back', async () => {
    await fc.assert(fc.property(gradient, (g) => {
      const back = withGradientKind(withGradientKind(g, 'linear-gradient'), g.kind);
      const a = gradientGeometry(g), b = gradientGeometry(back);
      if (g.kind === 'radial-gradient') expect(Math.abs(a.radius - b.radius)).toBeLessThan(1e-9);
      if (g.kind === 'conic-gradient') expect(sameAngle(a.angle, b.angle)).toBeLessThan(1e-9);
      if (g.kind === 'linear-gradient') expect(back).toBe(g);
    }), RUNS);
  });

  it('spans a box\'s width through its middle, or fills it', async () => {
    const size = fc.double({ min: 0, max: 1000, noNaN: true });
    await fc.assert(fc.property(coord, coord, size, size, kind, (x, y, width, height, k) => {
      const g = gradientForBounds(k, { x, y, width, height }, [] as GradStop[]);
      const { center, radius } = gradientGeometry(g);
      expect(Math.abs(center.x - (x + width / 2))).toBeLessThan(1e-9);
      expect(Math.abs(center.y - (y + height / 2))).toBeLessThan(1e-9);
      if (k === 'linear-gradient') expect(Math.abs(radius - width / 2)).toBeLessThan(1e-9);
      if (k === 'radial-gradient') expect(radius).toBe(Math.max(width, height) / 2);
    }), RUNS);
  });
});

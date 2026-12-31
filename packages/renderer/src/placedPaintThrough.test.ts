import { describe, expect, it, vi } from 'vitest';
import type { Affine } from '@weasel-js/geom';
import { colorSampler, type Paint, type PaintUnits } from '@weasel-js/paint';
import { placedPaintThrough } from './placedPaintThrough';

const stops = [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }];

const paints = (units?: PaintUnits): Paint[] => [
  { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops, units },
  { kind: 'radial-gradient', center: { x: 0, y: 0 }, radius: 1, stops, units },
  { kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: 0, stops, units },
  { kind: 'hatch', color: '#000', units },
  { kind: 'mesh-gradient', patches: [{ points: [{ x: 0, y: 0 }], colors: [] }], units } as unknown as Paint,
];

describe('placedPaintThrough', () => {
  const move: Affine = [1, 0, 0, 1, 100, 0];

  it.each(['bounds', 'screen', undefined] as const)('leaves a paint in %s units as it is', (units) => {
    for (const paint of paints(units)) expect(placedPaintThrough(paint, move)).toBe(paint);
  });

  it.each(['world', 'local'] as const)('moves a paint in %s units, and keeps the units', (units) => {
    for (const paint of paints(units)) {
      const moved = placedPaintThrough(paint, move);
      expect(moved).not.toEqual(paint);
      expect(moved).toMatchObject({ units });
    }
  });

  it('preserves linear gradient samples under a mild shear', () => {
    const linear: Paint = {
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops, units: 'local',
    };
    const moved = placedPaintThrough(linear, [1, 0, 0.0001, 1, 0, 0]);
    if (moved.kind !== 'linear-gradient') throw new Error('expected a linear gradient');
    const { x, y } = moved.to;
    expect((1.25 * x + 10000 * y) / (x * x + y * y)).toBeCloseTo(0.25, 12);
  });

  it('reflects the conic sweep and its segment easing without changing the input', () => {
    const conic: Paint = {
      kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: 0, units: 'world',
      stops: [{ offset: 0, color: '#000' }, { offset: 0.4, color: '#f00', ease: 'ease-in' }, { offset: 1, color: '#fff' }],
    };
    const warn = vi.fn();
    const reflected = placedPaintThrough(conic, [1, 0, 0, -1, 0, 0], { onWarn: warn });
    if (reflected.kind !== 'conic-gradient') throw new Error('expected a conic gradient');
    const from = colorSampler(conic), to = colorSampler(reflected);
    for (const t of [0.1, 0.25, 0.5, 0.75]) {
      from(t).forEach((channel, i) => expect(to(1 - t)[i]).toBeCloseTo(channel, 6));
    }
    expect(conic.stops[1].ease).toBe('ease-in');
    expect(warn).not.toHaveBeenCalled();
  });

  it.each<[string, Affine, number]>([
    ['a quarter turn', [0, 1, -1, 0, 0, 0], 135],
    ['a horizontal mirror', [-1, 0, 0, 1, 0, 0], 135],
    ['a vertical mirror', [1, 0, 0, -1, 0, 0], -45],
    ['a skew', [1, 0, -1, 1, 0, 0], 90],
  ])('starts a conic gradient where %s takes its start ray', (_, m, degrees) => {
    const conic: Paint = { kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: Math.PI / 4, stops, units: 'local' };
    const { angle } = placedPaintThrough(conic, m) as { angle: number };
    expect(Math.cos(angle - (degrees * Math.PI) / 180)).toBeCloseTo(1, 12);
  });
});

import { describe, expect, it } from 'vitest';
import type { Affine } from '@weasel-js/geom';
import { type Paint, type PaintUnits } from '@weasel-js/paint';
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

  it('mirrors a conic sweep and leaves its stops as they were authored', () => {
    const conic: Paint = {
      kind: 'conic-gradient', center: { x: 2, y: 3 }, angle: 0.5, units: 'world',
      stops: [{ offset: 0, color: '#000' }, { offset: 0.4, color: '#f00', ease: 'ease-in' }, { offset: 1, color: '#fff' }],
    };
    expect(placedPaintThrough(conic, [1, 0, 0, -1, 0, 0])).toEqual({ ...conic, center: { x: 2, y: -3 }, transform: [1, 0, 0, -1] });
  });

  it('turns a conic gradient by its angle alone', () => {
    const conic: Paint = { kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: Math.PI / 4, stops, units: 'local' };
    const turned = placedPaintThrough(conic, [0, 1, -1, 0, 0, 0]);
    expect(turned).toEqual({ ...conic, angle: expect.closeTo((3 * Math.PI) / 4, 12) });
  });
});

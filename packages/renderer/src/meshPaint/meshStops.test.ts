import { describe, it, expect, expectTypeOf } from 'vitest';
import { isMeshGradientPaint, meshFromStops, meshStops, seedMeshPatch, type MeshGradientPaint } from './meshPaint';
import { bakeMesh, meshBounds } from './bake';
import { patchPoints } from './surface';
import { colorSampler, sampleColorRamp, type ColorRamp, type Paint } from '@weasel-js/paint';

describe('meshFromStops', () => {
  it('preserves an unresolved CSS color when seeding a mesh', () => {
    expect(seedMeshPatch('var(--accent)').patches[0].colors).toEqual(Array(4).fill('var(--accent)'));
  });

  it('uses the nearest color token when a straddling stop cannot be resolved', () => {
    const stops = [{ offset: -0.2, color: 'var(--accent)' }, { offset: 0.8, color: 'blue' }];
    expect(meshFromStops({ stops }).patches[0].colors[0]).toBe('var(--accent)');
  });

  it('ignores unresolved stops outside the span sampled at the mesh edge', () => {
    const stops = [{ offset: -2, color: 'var(--accent)' }, { offset: -1, color: 'red' }, { offset: 1, color: 'blue' }];
    expect(meshFromStops({ stops }).patches[0].colors[0]).toBe(sampleColorRamp({ stops: stops.slice(1) }, 0));
  });

  it('pads the span before the first stop and after the last in the end colors', () => {
    const mesh = meshFromStops({ stops: [{ offset: 0.2, color: '#ff0000' }, { offset: 0.8, color: '#0000ff' }] });
    expect(meshBounds(mesh.patches)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(mesh.patches.map((p) => p.colors[0])).toEqual(['#ff0000', '#ff0000', '#0000ff']);
    expect(mesh.patches.map((p) => p.colors[1])).toEqual(['#ff0000', '#0000ff', '#0000ff']);
  });

  it('covers the whole box for a hard break and for one stop at 1', () => {
    const split = meshFromStops({ stops: [{ offset: 0.5, color: '#ff0000' }, { offset: 0.5, color: '#0000ff' }] });
    expect(meshBounds(split.patches)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    const end = meshFromStops({ stops: [{ offset: 1, color: '#ff0000' }] });
    expect(meshBounds(end.patches)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('blends as its ramp does where untyped data left the space null', () => {
    const ramp = { stops: [{ offset: -1, color: '#ff0000' }, { offset: 1, color: '#0000ff' }] };
    expect(meshFromStops({ ...ramp, interpolate: null } as unknown as ColorRamp)).toEqual(meshFromStops(ramp));
  });

  it('is transparent for an empty list, as its ramp is', () => {
    const mesh = meshFromStops({ stops: [] });
    expect(mesh.patches.flatMap((p) => p.colors).every((c) => c === '#00000000')).toBe(true);
  });

  it("puts the ramp's own color at an edge a stop lies past", () => {
    const past = [{ offset: -1, color: '#ff0000ff' }, { offset: 1, color: '#0000ffff' }];
    const ramps: ColorRamp[] = [{ stops: past }, { stops: past, interpolate: 'hsl', hue: 'longer' }, { stops: [past[0]!, { ...past[1]!, ease: 'ease-in' }] }];
    for (const ramp of ramps) {
      const mesh = meshFromStops(ramp);
      expect(mesh.patches).toHaveLength(1);
      expect(mesh.patches[0].colors[0]).toBe(sampleColorRamp(ramp, 0));
      expect(mesh.patches[0].colors[1]).toBe('#0000ffff');
    }
  });

  it('preserves the interior blend of a clipped OKLCH span', () => {
    const ramp: ColorRamp = { interpolate: 'oklch', stops: [{ offset: -1, color: 'red' }, { offset: 1, color: 'blue' }] };
    const mesh = meshFromStops(ramp);
    const size = 257;
    const { pixels } = bakeMesh(mesh.patches, mesh.interpolate, size)!;
    const read = colorSampler(ramp);
    for (let x = 0; x < size; x += 8) {
      const offset = 4 * (128 * size + x);
      read(x / (size - 1)).forEach((channel, i) => expect(Math.abs(pixels[offset + i] - Math.round(255 * channel))).toBeLessThanOrEqual(2));
    }
  });

  it('places bare colors, and stops without a finite place, as the ramp does', () => {
    const mesh = meshFromStops({ stops: ['#ff0000', { offset: Number.NaN, color: '#00ff00' }, '#0000ff'] });
    expect(mesh.patches.map((p) => [p.points[0].x, p.points[3].x, p.colors[0]])).toEqual([[0, 0.5, '#ff0000'], [0.5, 1, '#00ff00']]);
  });

  it('round-trips stops that do not sit at 0 and 1', () => {
    const stops = [{ offset: 0.2, color: '#ff0000' }, { offset: 0.8, color: '#0000ff' }];
    const back = meshStops(meshFromStops({ stops }));
    expect(back.map((s) => s.color)).toEqual(['#ff0000', '#0000ff']);
    expect(back[0].offset).toBeCloseTo(0.2, 10);
    expect(back[1].offset).toBeCloseTo(0.8, 10);
  });
});

describe('meshStops', () => {
  it('keeps a hard edge between two bands whichever is stored first', () => {
    const mesh = meshFromStops({ stops: [
      { offset: 0, color: '#ff0000' }, { offset: 0.5, color: '#ff0000' },
      { offset: 0.5, color: '#0000ff' }, { offset: 1, color: '#0000ff' },
    ] });
    const reversed = { ...mesh, patches: [...mesh.patches].reverse() };
    expect(meshStops(reversed)).toEqual([{ offset: 0.5, color: '#ff0000' }, { offset: 0.5, color: '#0000ff' }]);
  });
});

it.each(['rgb', 'oklab'] as const)('preserves %s interpolation in a converted mesh', (space) => {
  expect(meshFromStops({ stops: ['#ff0000', '#0000ff'], interpolate: space }).interpolate).toBe(space);
});

it('keeps the left color first at a hard edge when both patches walk backward', () => {
  const mesh = meshFromStops({ stops: [{ offset: 0.5, color: '#ff0000' }, { offset: 0.5, color: '#0000ff' }] });
  const patches = mesh.patches.map((patch) => ({
    ...patch,
    points: patchPoints([...patch.points.slice(0, 4).reverse(), ...patch.points.slice(4).reverse()]),
  }));
  expect(meshStops({ ...mesh, patches })).toEqual([{ offset: 0.5, color: '#ff0000' }, { offset: 0.5, color: '#0000ff' }]);
});

it('narrows a Paint to readable mesh fields', () => {
  const paint = meshFromStops({ stops: [] }) as unknown as Paint;
  if (isMeshGradientPaint(paint)) {
    expectTypeOf(paint.patches).toEqualTypeOf<MeshGradientPaint['patches']>();
    expect(paint.patches).toHaveLength(1);
  } else {
    expectTypeOf(paint).toEqualTypeOf<Paint>();
  }
});

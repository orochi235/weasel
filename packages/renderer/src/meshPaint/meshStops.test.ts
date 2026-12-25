import { describe, it, expect, expectTypeOf } from 'vitest';
import { isMeshGradientPaint, meshFromStops, meshStops, type MeshGradientPaint } from './meshPaint';
import { meshBounds } from './bake';
import { patchPoints } from './surface';
import { sampleGradientStops, type Paint } from '@weasel-js/paint';

describe('meshFromStops', () => {
  it('pads the span before the first stop and after the last in the end colors', () => {
    const mesh = meshFromStops([{ offset: 0.2, color: '#ff0000' }, { offset: 0.8, color: '#0000ff' }]);
    expect(meshBounds(mesh.patches)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(mesh.patches.map((p) => p.colors[0])).toEqual(['#ff0000', '#ff0000', '#0000ff']);
    expect(mesh.patches.map((p) => p.colors[1])).toEqual(['#ff0000', '#0000ff', '#0000ff']);
  });

  it('covers the whole box for a hard break and for one stop at 1', () => {
    const split = meshFromStops([{ offset: 0.5, color: '#ff0000' }, { offset: 0.5, color: '#0000ff' }]);
    expect(meshBounds(split.patches)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    const end = meshFromStops([{ offset: 1, color: '#ff0000' }]);
    expect(meshBounds(end.patches)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('is transparent for an empty list, as its ramp is', () => {
    const mesh = meshFromStops([]);
    expect(mesh.patches.flatMap((p) => p.colors).every((c) => c === '#00000000')).toBe(true);
  });

  it("puts the ramp's own color at an edge a stop lies past", () => {
    const mesh = meshFromStops([{ offset: -1, color: '#ff0000ff' }, { offset: 1, color: '#0000ffff' }]);
    expect(mesh.patches).toHaveLength(1);
    expect(mesh.patches[0].colors[0]).toBe(sampleGradientStops([{ offset: -1, color: '#ff0000ff' }, { offset: 1, color: '#0000ffff' }], 0));
    expect(mesh.patches[0].colors[1]).toBe('#0000ffff');
  });

  it('round-trips stops that do not sit at 0 and 1', () => {
    const stops = [{ offset: 0.2, color: '#ff0000' }, { offset: 0.8, color: '#0000ff' }];
    const back = meshStops(meshFromStops(stops));
    expect(back.map((s) => s.color)).toEqual(['#ff0000', '#0000ff']);
    expect(back[0].offset).toBeCloseTo(0.2, 10);
    expect(back[1].offset).toBeCloseTo(0.8, 10);
  });
});

describe('meshStops', () => {
  it('keeps a hard edge between two bands whichever is stored first', () => {
    const mesh = meshFromStops([
      { offset: 0, color: '#ff0000' }, { offset: 0.5, color: '#ff0000' },
      { offset: 0.5, color: '#0000ff' }, { offset: 1, color: '#0000ff' },
    ]);
    const reversed = { ...mesh, patches: [...mesh.patches].reverse() };
    expect(meshStops(reversed)).toEqual([{ offset: 0.5, color: '#ff0000' }, { offset: 0.5, color: '#0000ff' }]);
  });
});

it.each(['rgb', 'oklab'] as const)('preserves %s interpolation in a converted mesh', (space) => {
  expect(meshFromStops([{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }], space).interpolate).toBe(space);
});

it('keeps the left color first at a hard edge when both patches walk backward', () => {
  const mesh = meshFromStops([{ offset: 0.5, color: '#ff0000' }, { offset: 0.5, color: '#0000ff' }]);
  const patches = mesh.patches.map((patch) => ({
    ...patch,
    points: patchPoints([...patch.points.slice(0, 4).reverse(), ...patch.points.slice(4).reverse()]),
  }));
  expect(meshStops({ ...mesh, patches })).toEqual([{ offset: 0.5, color: '#ff0000' }, { offset: 0.5, color: '#0000ff' }]);
});

it('narrows a Paint to readable mesh fields', () => {
  const paint = meshFromStops([]) as unknown as Paint;
  if (isMeshGradientPaint(paint)) {
    expectTypeOf(paint.patches).toEqualTypeOf<MeshGradientPaint['patches']>();
    expect(paint.patches).toHaveLength(1);
  } else {
    expectTypeOf(paint).toEqualTypeOf<Paint>();
  }
});

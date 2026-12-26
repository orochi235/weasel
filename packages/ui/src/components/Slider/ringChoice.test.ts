import { describe, expect, it } from 'vitest';
import { nearestThumb } from './sliderDrags';
import { towardOn, type SliderGeometry } from './sliderGeometry';
import { thumbInPile } from './thumbPile';
import type { Thumb } from './types';

// On a ring, distance and order along the track are taken the short way round, and the seam reorders only a pile that
// really straddles it.

/** A ring 200px round, or a line as long, over 0..1, whose pointer `x` is read as that track fraction. */
function geometryOf(closed: boolean): SliderGeometry {
  return {
    curved: true, closed, direction: 'ltr',
    place: () => ({}),
    measure: (x) => ({ g: ((x % 1) + 1) % 1, gRaw: x, distance: 0, across: 0, length: 200, thickness: 10, reach: 10 }),
    toward: (from, to) => towardOn(closed, from, to),
  };
}

const scale = { valueToFraction: (v: number) => v, fractionToValue: (f: number) => f };

function pressAt(values: number[], g: number, { closed = true, ordered = false } = {}) {
  const thumbs: Thumb[] = values.map((value) => ({ value }));
  const at = {
    props: { thumbs, min: 0, max: 1, constraint: ordered ? 'ordered' as const : 'free' as const },
    span: { min: 0, max: 1 },
    scale: { ...scale, snap: { strict: false, stops: [], step: undefined, range: [0, 1] as const, endAt: () => null, pullPx: 8 } },
    geometry: geometryOf(closed),
  } as unknown as Parameters<typeof nearestThumb>[0];
  return nearestThumb(at, g, g);
}

describe('a bare-track press on a ring', () => {
  it('brings the thumb nearer the short way round, free', () => {
    expect(pressAt([0.95, 0.35], 0.05)).toBe(0);
  });

  it('brings, under ordered, the thumb that can reach the press rather than one only near it across the seam', () => {
    // The thumb at 0.95 is 0.10 away across the seam, but ordered it cannot pass 0.35 to reach 0.05.
    expect(pressAt([0.35, 0.95], 0.05, { ordered: true })).toBe(0);
  });

  it('measures a line plainly', () => {
    expect(pressAt([0.95, 0.35], 0.05, { closed: false })).toBe(1);
  });
});

describe('a pile on a ring', () => {
  function pick(values: number[], index: number, offset: number) {
    const thumbs: Thumb[] = values.map((value) => ({ value }));
    const el = document.createElement('span');
    const at = { props: { thumbs }, geometry: geometryOf(true), thumbAt: () => el, scale } as unknown as Parameters<typeof thumbInPile>[0];
    return thumbInPile(at, index, { x: values[index]! + offset / 200, y: 0 });
  }

  it('keeps list order mid-ring, though the pile straddles a half turn', () => {
    expect(pick([0.499, 0.501], 1, 3)).toBe(1);
    expect(pick([0.499, 0.501], 1, -3)).toBe(0);
  });

  it('puts the thumb at the 1 end first where the pile straddles the seam', () => {
    expect(pick([0.0005, 0.9995], 0, 3)).toBe(0);
    expect(pick([0.0005, 0.9995], 0, -3)).toBe(1);
  });

  it('gives the side after the seam to the thumb at 0 and the side before it to the one at 1', () => {
    expect(pick([0, 1], 0, 3)).toBe(0);
    expect(pick([0, 1], 0, -3)).toBe(1);
  });
});

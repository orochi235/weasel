import { describe, it, expect } from 'vitest';
import type { SvgNode } from '../types';
import { normalizeAll, normalizePair, round } from './roundTrip';

const tri = (origin: { x: number; y: number } | undefined, coords: number[], extra: Partial<SvgNode> = {}): SvgNode => ({
  kind: 'path',
  path: { kind: 'polygon', commands: new Uint8Array([0, 1, 1, 4]), coords: new Float32Array(coords), fillRule: 'nonzero', ...(origin ? { origin } : {}) },
  fill: { kind: 'solid', color: '#000' },
  ...extra,
} as SvgNode);

describe('round', () => {
  it('rounds a tiny negative to 0, not -0', () => {
    expect(Object.is(round(-1e-12), 0)).toBe(true);
    expect(normalizeAll([tri(undefined, [0, -1e-12, 5, 0, 0, 5])])).toEqual(normalizeAll([tri(undefined, [0, 1e-12, 5, 0, 0, 5])]));
  });
});

describe('normalizeAll', () => {
  it('compares a polygon in world coordinates, whatever its origin', () => {
    expect(normalizeAll([tri({ x: 10, y: 0 }, [0, 0, 5, 0, 0, 5])])).toEqual(normalizeAll([tri(undefined, [10, 0, 15, 0, 10, 5])]));
    expect(normalizeAll([tri({ x: 10, y: 0 }, [0, 0, 5, 0, 0, 5])])).not.toEqual(normalizeAll([tri(undefined, [0, 0, 5, 0, 0, 5])]));
  });

  it('tells apart nodes that differ in a field it does not lay out by name', () => {
    expect(normalizeAll([tri(undefined, [0, 0, 5, 0, 0, 5], { hidden: true })]))
      .not.toEqual(normalizeAll([tri(undefined, [0, 0, 5, 0, 0, 5])]));
    const image = (flipX?: true): SvgNode => ({ kind: 'image', href: 'a.png', x: 0, y: 0, width: 4, height: 4, ...(flipX ? { flipX } : {}) });
    expect(normalizeAll([image(true)])).not.toEqual(normalizeAll([image()]));
  });
});

describe('normalizeAll on an open path\'s fill', () => {
  it('tells apart a path filled closed from one left unfilled', () => {
    const open = (openFill: 'close' | 'none'): SvgNode => ({
      kind: 'path',
      path: { kind: 'polygon', commands: new Uint8Array([0, 1, 1]), coords: new Float32Array([0, 0, 5, 0, 0, 5]), fillRule: 'nonzero', openFill },
      fill: { kind: 'solid', color: '#000' },
    } as SvgNode);
    expect(normalizeAll([open('close')])).not.toEqual(normalizeAll([open('none')]));
  });
});

describe('normalizePair', () => {
  it('reads values either side of a rounding step, within serializer precision, as equal', () => {
    const image = (x: number): SvgNode => ({ kind: 'image', href: 'a.png', x, y: 0, width: 4, height: 4 });
    const { a, b } = normalizePair([image(0.0004999)], [image(0.0005)]);
    expect(b).toEqual(a);
    const apart = normalizePair([image(0)], [image(0.002)]);
    expect(apart.b).not.toEqual(apart.a);
    const sameStep = normalizePair([image(10.0004)], [image(9.9996)]);
    expect(sameStep.b).not.toEqual(sameStep.a);
  });
});

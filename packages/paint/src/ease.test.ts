import { curve, type Ease } from '@msb235/blits';
import { describe, expect, it } from 'vitest';
import { easeKey, isEase, plainEase } from './ease';
import { colorSampler, placedStops } from './ramp';

const plain = (ease: unknown) => plainEase(ease as Ease);

describe('plainEase', () => {
  it('is an ordinary easing as it was written', () => {
    const eases: unknown[] = ['ease-in', 'easeOutBounce', { bezier: [0.1, 0, 0.9, 1] }, { steps: 2 }, { steps: 2, jump: 'end' }, { steps: 3, jump: 'none' }, { linear: [0, [0.8, 0.25], [0.3, 0.5, 0.6], [1]] }];
    for (const ease of eases) expect(plain(ease)).toEqual(ease);
  });

  it('holds plain arrays, and only an easing\'s own fields, whatever the easing it was given holds', () => {
    expect(plain({ linear: new Float32Array([0, 0.25, 1]) })).toEqual({ linear: [0, 0.25, 1] });
    expect(plain({ linear: new Set([0, 0.2, 1]) })).toEqual({ linear: [0, 0.2, 1] });
    expect(plain({ linear: [0, new Set([0.2, 0.5]), 1] })).toEqual({ linear: [0, [0.2, 0.5], 1] });
    expect(plain({ bezier: new Float64Array([0.1, 0, 0.9, 1, 7]) })).toEqual({ bezier: [0.1, 0, 0.9, 1] });
    expect(plain({ steps: 2, jump: 2n, note: 'mine' })).toEqual({ steps: 2 });
    expect(plain({ linear: (function* () { yield* [0, 0.2, 1]; })() })).toEqual({ linear: [0, 0.2, 1] });
  });

  it('holds a number so large that a blend of it would overflow to one that will not', () => {
    for (const ease of [{ bezier: [0.5, 1e308, 0.5, 1] }, { linear: [0, 1e308, -1e308, 1] }, { linear: [0, [-1e308, 0.4], 1] }]) {
      const at = curve(plain(ease)!);
      for (let i = 0; i <= 20; i++) expect(Number.isFinite(at(i / 20)), JSON.stringify(ease)).toBe(true);
    }
    expect(plain({ bezier: [0.5, 1000, 0.5, -1000] })).toEqual({ bezier: [0.5, 1000, 0.5, -1000] });
    expect(plain({ bezier: [0.5, Infinity, 0.5, 1] })).toBeUndefined();
  });

  it('eases as the easing it was given', () => {
    for (const make of [() => ({ linear: new Float32Array([0, 0.2, 1]) }), () => ({ bezier: new Set([0.1, 0, 0.9, 1]) }), () => ({ steps: 3, jump: null })]) {
      const [want, got] = [curve(make() as unknown as Ease), curve(plain(make())!)];
      for (let i = 0; i <= 20; i++) expect(got(i / 20)).toBe(want(i / 20));
    }
  });

  it('is undefined for none, and for one that cannot be drawn', () => {
    for (const ease of [undefined, null, 3, 'none such', {}, { steps: 0 }, { steps: 2n }, { bezier: [0n, 0, 1, 1] }, { bezier: null }, { bezier: [0, 0, 1, 1], jump: 'end' },
      { steps: 2, linear: [0, 1] }, { linear: [0, 'a', 1] }, { linear: [0] }, () => 1]) {
      expect(plain(ease)).toBeUndefined();
      expect(isEase(ease)).toBe(ease === undefined);
    }
  });

  it('is read once, and cannot be changed', () => {
    const ease = { linear: [0, [0.5, 0.2], 1] };
    const read = plain(ease)!;
    ease.linear[2] = 0.5;
    expect(plain(ease)).toBe(read);
    expect(plain(read)).toBe(read);
    expect(read).toEqual({ linear: [0, [0.5, 0.2], 1] });
    expect(() => { ((read as unknown as { linear: number[][] }).linear[1]!)[0] = 1; }).toThrow(TypeError);
  });

  it('is what a ramp draws, keys, and places its stops by', () => {
    const ease = { linear: (function* () { yield* [0, 0.2, 1]; })() } as unknown as Ease;
    const ramp = { stops: ['#000', { offset: 1, color: '#fff', ease }] };
    for (let i = 0; i < 2; i++) expect(colorSampler(ramp)(0.5)[0]).toBeCloseTo(0.2, 12);
    expect(placedStops(ramp.stops)[1]!.ease).toEqual({ linear: [0, 0.2, 1] });
    expect(easeKey(ease)).toBe(easeKey({ linear: [0, 0.2, 1] }));
  });
});

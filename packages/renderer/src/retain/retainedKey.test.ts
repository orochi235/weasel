import { describe, expect, it } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import { keepKey, keyShift, sameKey, type RetainedKey } from './retainedKey';

describe('keepKey', () => {
  it('keeps the sampler id even when its owner rewrites the handle', () => {
    const texture = { id: 'first' };
    const key: RetainedKey = {
      children: [], transform: mat3.identity(), alpha: 1, colorMatrix: new Float32Array(20),
      viewMatrix: undefined, clips: [],
      effects: [{ program: { id: 'sample', effect: true }, uniforms: { u_texture: texture } }],
    };
    const kept = keepKey(key);
    expect(sameKey(kept, key)).toBe(true);
    texture.id = 'second';
    expect(sameKey(kept, key)).toBe(false);
  });

  it('keeps an effect uniform array that its owner rewrites in place, so the next key differs', () => {
    const tint = new Float32Array([0, 0, 0, 1]);
    const program = { id: 'tint', effect: true as const };
    const children: RetainedKey['children'] = [];
    const key = (): RetainedKey => ({
      children, transform: mat3.identity(), alpha: 1, colorMatrix: new Float32Array(20), viewMatrix: undefined, clips: [],
      effects: [{ program, reach: 4, uniforms: { u_tint: tint } }],
    });
    const kept = keepKey(key());
    expect(sameKey(kept, key())).toBe(true);
    tint[0] = 0.5;
    expect(sameKey(kept, key())).toBe(false);
  });
});

describe('keepKey, an effect without uniforms', () => {
  it('keeps the program the effect ran, so swapping it on the same Effect differs', () => {
    const effect = { program: { id: 'a', effect: true as const }, reach: 0 };
    const children: RetainedKey['children'] = [];
    const key = (): RetainedKey => ({
      children, transform: mat3.identity(), alpha: 1, colorMatrix: new Float32Array(20), viewMatrix: undefined, clips: [],
      effects: [effect],
    });
    const kept = keepKey(key());
    effect.program = { id: 'b', effect: true as const };
    expect(sameKey(kept, key())).toBe(false);
  });
});

describe('sameKey, effect uniforms', () => {
  it('differs when overlapping uniform writes come in another order', () => {
    const program = { id: 'w', effect: true as const };
    const children: RetainedKey['children'] = [];
    const key = (uniforms: Record<string, number | Float32Array>): RetainedKey => ({
      children, transform: mat3.identity(), alpha: 1, colorMatrix: new Float32Array(20), viewMatrix: undefined, clips: [],
      effects: [{ program, reach: 0, uniforms }],
    });
    const whole = new Float32Array([0.2, 0.4]);
    const a = keepKey(key({ u_weights: whole, 'u_weights[0]': 0.8 }));
    expect(sameKey(a, key({ u_weights: whole, 'u_weights[0]': 0.8 }))).toBe(true);
    expect(sameKey(a, key({ 'u_weights[0]': 0.8, u_weights: whole }))).toBe(false);
  });
});

describe('keyShift, a long pan', () => {
  it('refuses a clip that moved a pixel less than the group, however far both moved', () => {
    const children: RetainedKey['children'] = [];
    const clipPath = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as const;
    const key = (dx: number, clipDx: number): RetainedKey => ({
      children, transform: mat3.translated(mat3.identity(), dx, 0), alpha: 1, colorMatrix: new Float32Array(20), viewMatrix: undefined,
      clips: [{ path: clipPath, transform: mat3.translated(mat3.identity(), clipDx, 0) }],
    });
    expect(keyShift(key(0, 0), key(1_000_000, 1_000_000))).toEqual([1_000_000, 0]);
    expect(keyShift(key(0, 0), key(1_000_000, 999_999))).toBeNull();
  });
});

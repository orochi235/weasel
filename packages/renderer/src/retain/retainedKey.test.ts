import { describe, expect, it } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import type { ShaderProgramHandle } from '../shaders/registerProgram';
import { keepKey, sameKey, type RetainedKey } from './retainedKey';

describe('keepKey', () => {
  it('keeps an effect uniform array that its owner rewrites in place, so the next key differs', () => {
    const tint = new Float32Array([0, 0, 0, 1]);
    const program = { id: 'tint' } as ShaderProgramHandle;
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
    const effect = { program: { id: 'a' } as ShaderProgramHandle, reach: 0 };
    const children: RetainedKey['children'] = [];
    const key = (): RetainedKey => ({
      children, transform: mat3.identity(), alpha: 1, colorMatrix: new Float32Array(20), viewMatrix: undefined, clips: [],
      effects: [effect],
    });
    const kept = keepKey(key());
    effect.program = { id: 'b' } as ShaderProgramHandle;
    expect(sameKey(kept, key())).toBe(false);
  });
});

describe('sameKey, effect uniforms', () => {
  it('differs when overlapping uniform writes come in another order', () => {
    const program = { id: 'w' } as ShaderProgramHandle;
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

import { describe, expect, it } from 'vitest';
import { vignette } from './builtins';

describe('vignette', () => {
  it('preserves a hard edge at and below zero feather', () => {
    for (const feather of [0, -1]) {
      const [{ uniforms }] = vignette({ amount: 1, feather });
      expect(uniforms!.u_feather).toBe(0);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { vignette } from './builtins';

describe('vignette', () => {
  it('gives a hard edge a falloff of its own, which smoothstep needs to answer at all', () => {
    for (const feather of [0, -1]) {
      const [{ uniforms }] = vignette({ amount: 1, feather });
      expect(uniforms!.u_feather).toBeGreaterThan(0);
    }
  });
});

import { programSourceRegistry, registerProgram } from '../shaders/registerProgram';
import { describe, expect, it } from 'vitest';
import { blur, dilate, vignette } from './builtins';

describe('vignette', () => {
  it('preserves a hard edge at and below zero feather', () => {
    for (const feather of [0, -1]) {
      const [{ uniforms }] = vignette({ amount: 1, feather });
      expect(uniforms!.u_feather).toBe(0);
    }
  });
});

it('restores built-in sources after clearing the registry and preserves replacements', () => {
  programSourceRegistry.clear();
  try {
    for (const factory of [() => blur({ radius: 4 }), () => dilate({ radius: 2 }), () => vignette({ amount: 0.6 })]) {
      const [{ program }] = factory();
      expect(programSourceRegistry.get(program.id)).toBeDefined();
      const replacement = { glsl: { frag: 'replacement' } };
      registerProgram(program.id, replacement, { replace: true });
      factory();
      expect(programSourceRegistry.get(program.id)).toEqual(replacement);
    }
  } finally {
    programSourceRegistry.clear();
  }
});

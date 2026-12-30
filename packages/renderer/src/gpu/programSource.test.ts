import { expectTypeOf, it } from 'vitest';
import type { GpuProgramSource } from './types';

it('requires at least one shader language', () => {
  const glsl = { vert: '', frag: '' };
  const wgsl = '';
  expectTypeOf<Record<never, never>>().not.toExtend<GpuProgramSource>();
  expectTypeOf({ glsl }).toExtend<GpuProgramSource>();
  expectTypeOf({ wgsl }).toExtend<GpuProgramSource>();
  expectTypeOf({ glsl, wgsl }).toExtend<GpuProgramSource>();
});

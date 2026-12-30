import { expectTypeOf, it } from 'vitest';
import type { ShaderDrawCommand } from '../DrawCommand';
import type { WeaselRenderer } from '../WeaselRenderer';
import type { registerEffect, Effect } from './types';

it('accepts an effect handle for precompilation and effect passes', () => {
  type Handle = ReturnType<typeof registerEffect>;
  expectTypeOf<Handle>().toExtend<Parameters<WeaselRenderer['registerProgram']>[0]>();
  expectTypeOf<Handle>().toExtend<Effect['program']>();
});

it('keeps effect handles out of shader commands', () => {
  expectTypeOf<ReturnType<typeof registerEffect>>().not.toExtend<ShaderDrawCommand['program']>();
  expectTypeOf<{ id: string }>().toExtend<ShaderDrawCommand['program']>();
});

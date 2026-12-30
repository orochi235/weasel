import type { ExtensionRegisterOptions } from '@weasel-js/registry';
import {
  registerProgram, type ProgramSource, type ShaderProgramHandle, type ShaderUniform,
} from '../shaders/registerProgram';
import { EFFECT_VERT_SRC } from './effectPrelude';
import { assembleEffectWgsl } from '../gpu/webgpu/wgsl/effectPrelude';

/** A shader program registered with the effect vertex stage. */
export interface EffectProgramHandle extends ShaderProgramHandle {
  readonly effect: true;
}

/**
 * One full-screen pass over what a group has already drawn. A group's effects
 * run in order, each reading the previous one's output through `u_source`.
 *
 * Omitted effect uniforms read as zero, and omitted samplers are unset.
 * The uniforms are the effect's own; the renderer sets `EFFECT_KIT_UNIFORMS`
 * (`u_source`, `u_resolution`, `u_texel`, `u_windowOrigin`, and `u_canvasSize`), which must not
 * be passed here.
 */
export interface Effect {
  program: EffectProgramHandle;
  uniforms?: Record<string, ShaderUniform>;
  /**
   * How far, in device pixels, the pass reads or carries a pixel, such as a blur's radius.
   * Leave unset when the pass needs the full drawing buffer as its source.
   */
  reach?: number;
  /** The pass may paint transparent pixels or depend on its location in the full drawing buffer. */
  fills?: boolean;
  /**
   * The pass's result depends on where in the drawing buffer each pixel lies
   * (it reads `u_windowOrigin`), as a Bayer dither picks its cell: its output
   * cannot be moved with a pan, so a group running it is drawn again instead.
   */
  screenAnchored?: boolean;
}

/**
 * How far, in device pixels, `effects` run in order can carry a pixel from
 * where a group drew it: the sum of each pass's `reach`, and `Infinity` when
 * any pass fills its window or leaves its reach unset. Otherwise the effects change nothing outside the group's
 * painted bounds grown by this much.
 */
export function effectsReach(effects: readonly Effect[]): number {
  return sumReach(effects, true);
}

/** The input margin, including for passes whose output spans the window. */
export function effectInputReach(effects: readonly Effect[]): number {
  return sumReach(effects, false);
}

function sumReach(effects: readonly Effect[], output: boolean): number {
  let total = 0;
  for (const effect of effects) {
    if ((output && effect.fills) || effect.reach === undefined || !(effect.reach >= 0)) return Infinity;
    total += effect.reach;
  }
  return total;
}

/** An effect's fragment shader, in GLSL, WGSL or both; the kit supplies each vertex stage. */
export type EffectProgramSource =
  | { glsl: string; wgsl?: string }
  | { glsl?: string; wgsl: string };

/**
 * Register a fragment shader as an effect. An effect registered through
 * `registerProgram` with the *custom-shader* vertex shader compiles, runs, and
 * samples its source upside down.
 *
 * The GLSL fragment shader reads `v_uv` and `u_source`, may declare
 * `u_resolution`, `u_texel`, `u_windowOrigin`, and `u_canvasSize`, and must write premultiplied alpha. See
 * `effectPrelude.ts`. The WGSL one supplies `fn effect(in: EffectVaryings) -> vec4f`
 * and uses the entry points in `gpu/webgpu/wgsl/effectPrelude.ts`. Each backend
 * draws an effect from its own language alone.
 */
export function registerEffect(id: string, source: EffectProgramSource, options?: ExtensionRegisterOptions): EffectProgramHandle {
  if (source.glsl === undefined && source.wgsl === undefined) {
    throw new Error(`weasel registerEffect: effect "${id}" has no source; pass \`glsl\`, \`wgsl\` or both.`);
  }
  const program = registerProgram(id, {
    ...(source.glsl !== undefined && { glsl: { vert: EFFECT_VERT_SRC, frag: source.glsl } }),
    ...(source.wgsl !== undefined && { wgsl: { frag: assembleEffectWgsl(source.wgsl) } }),
  } as ProgramSource, options);
  return { ...program, effect: true };
}

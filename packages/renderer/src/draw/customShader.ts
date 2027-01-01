import { isTypedArray } from '../gpu/typedArray';
import type { ShaderDrawCommand } from '../DrawCommand';
import { getTexture, type TextureHandle } from '../textures/registerTexture';
import { uploadTexture } from './uploadTexture';
import type { ShaderUniform } from '../shaders/registerProgram';
import type { ShaderProgram, UniformArray } from '../shaders/ShaderProgram';
import type { GpuTexture, GpuUniformType } from '../gpu/types';
import { UNIFORM_COMPONENTS, isUniformType, uniformTypeAccepts } from '../gpu/uniformTypes';
import { quadGeometry } from './quad';
import { mat3, type GlMat3 } from '@weasel-js/geom';
import type { DrawContext } from './drawContext';
import { drawTriangles } from './drawTriangles';
import { clipTest } from './stencil';
import { forgetUniform, projFor, setFragmentOrigin } from './uniforms';
import { createPart, getOwn, isDev } from '@weasel-js/registry';
import { warnMissingProgram, warnOnce } from '../warnOnce';
import { setKitColor } from '../shaders/kitColor';

export function warnOnceUniform(programId: string, name: string): void {
  warnOnce(
    `${programId}:${name}`,
    `weasel drawShader: uniform "${name}" not found in program "${programId}". ` +
    `Check spelling, ensure it's used in the shader (unused uniforms are optimized away by the driver).`,
  );
}

type UniformValue = ShaderUniform | GpuTexture;

const INT_VECTORS: Readonly<Record<'int' | 'uint', readonly (GpuUniformType | undefined)[]>> = {
  int: [undefined, 'int', 'ivec2', 'ivec3', 'ivec4'],
  uint: [undefined, 'uint', 'uvec2', 'uvec3', 'uvec4'],
};

function isGpuTexture(value: UniformValue): value is GpuTexture {
  return typeof value === 'object' && value !== null && (value as GpuTexture).kind === 'texture';
}

/**
 * Write one uniform value under `name`.
 *
 * Type detection order:
 *   1. A texture: a `GpuTexture`, or a registered TextureHandle (object with
 *      string `.id`), uploaded first.
 *   2. Float32Array — length 9 → mat3, length 16 → mat4. Other lengths throw in dev.
 *   3. Int32Array / Uint32Array — int / ivecN or uint / uvecN by length.
 *   4. Array — vec2 / vec3 / vec4 by length, or ivecN / uvecN where the program declares one.
 *   5. number — float, or int / uint where the program declares one.
 *
 * A value whose type the program's declaration (`uniformType`) refuses throws in dev and is skipped in production.
 */
export function setUniform(ctx: DrawContext, program: ShaderProgram, name: string, value: UniformValue): boolean {
  if (isGpuTexture(value)) {
    if (refused(program, name, 'texture')) return false;
    program.setTexture(name, value);
    return true;
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(isTypedArray(value, 'Float32Array'))
      && 'id' in value && typeof (value as TextureHandle).id === 'string') {
    if (refused(program, name, 'texture')) return false;
    const handle = value as TextureHandle;
    const entry = getTexture(handle.id);
    if (!entry) {
      if (isDev()) console.warn(`weasel setUniform: TextureHandle "${handle.id}" not registered`);
      program.setTexture(name, null);
      return true;
    }
    program.setTexture(name, uploadTexture(ctx, handle.id, entry));
    return true;
  }

  // A kit matrix is in doubles; the GPU wants float32.
  if (isTypedArray(value, 'Float64Array')) value = Float32Array.from(value);

  if (isTypedArray(value, 'Float32Array')) {
    if (value.length === 9) return setDeclared(program, name, 'mat3', value);
    if (value.length === 16) return setDeclared(program, name, 'mat4', value);
    if (isDev()) throw new TypeError(`weasel setUniform: Float32Array must be length 9 (mat3) or 16 (mat4), got ${value.length}`);
    return false;
  }

  if (isTypedArray(value, 'Int32Array') || isTypedArray(value, 'Uint32Array')) {
    const type = INT_VECTORS[isTypedArray(value, 'Int32Array') ? 'int' : 'uint'][value.length];
    if (type) return setDeclared(program, name, type, value);
    if (isDev()) throw new TypeError(`weasel setUniform: integer array length ${value.length} not supported`);
    return false;
  }

  if (Array.isArray(value)) {
    const arr = value as readonly number[];
    const type = untypedType(program.uniformType?.(name), arr.length);
    if (type) return setDeclared(program, name, type, arr);
    if (isDev()) throw new TypeError(`weasel setUniform: array length ${arr.length} not supported`);
    return false;
  }

  if (typeof value === 'number') {
    const type = untypedType(program.uniformType?.(name), 1)!;
    if (refused(program, name, type)) return false;
    if (type === 'float') program.set1f(name, value);
    else program.set(name, type, [value]);
    return true;
  }
  return false;
}

/** The type plain numbers, `n` of them, are written as: the int or uint scalar or vector of that width where the
 *  program declares one, which plain numbers carry no type to refuse; else float or `vecN`. */
function untypedType(declared: string | undefined, n: number): GpuUniformType | undefined {
  const float = n === 1 ? 'float' : FLOAT_VECTORS[n];
  if (!float || declared === undefined) return float;
  for (const kind of ['int', 'uint'] as const) {
    const type = INT_VECTORS[kind][n];
    if (type !== undefined && type === declared) return type;
  }
  return float;
}

const FLOAT_VECTORS: readonly (GpuUniformType | undefined)[] = [undefined, undefined, 'vec2', 'vec3', 'vec4'];

/** Whether the program declares `name` as a type a write as `type` cannot go to: an error in dev, and in production
 *  the write is skipped, as `setUniform`'s other shape errors are. */
function refused(
  program: ShaderProgram, name: string, type: GpuUniformType | 'texture', declared = program.uniformType?.(name),
): boolean {
  if (declared === undefined || (type === 'texture' ? declared.startsWith('sampler') : uniformTypeAccepts(declared, type))) return false;
  if (isDev()) throw new TypeError(`weasel setUniform: "${name}" is declared ${declared}, so it cannot be written as ${type}`);
  return true;
}

function setDeclared(program: ShaderProgram, name: string, type: GpuUniformType, value: readonly number[] | Float32Array | Int32Array | Uint32Array): boolean {
  if (refused(program, name, type)) return false;
  program.set(name, type, value);
  return true;
}

type ArrayValue = readonly number[] | Float32Array | Float64Array | Int32Array | Uint32Array;

function isArrayValue(value: UniformValue): value is ArrayValue {
  return Array.isArray(value) || isTypedArray(value, 'Float32Array') || isTypedArray(value, 'Float64Array')
    || isTypedArray(value, 'Int32Array') || isTypedArray(value, 'Uint32Array');
}

function typedArrayWriteType(value: ArrayValue, type: GpuUniformType, width: number): GpuUniformType | undefined {
  if (isTypedArray(value, 'Int32Array')) return INT_VECTORS.int[width] ?? 'int';
  if (isTypedArray(value, 'Uint32Array')) return INT_VECTORS.uint[width] ?? 'uint';
  if (isTypedArray(value, 'Float32Array') || isTypedArray(value, 'Float64Array')) {
    return type.startsWith('mat') ? type : FLOAT_VECTORS[width] ?? 'float';
  }
  return undefined;
}

/** Fill an array uniform from slot 0 with one write. Throws in dev on a value
 *  that is not a whole number of elements. */
function setUniformArray(
  program: ShaderProgram, programId: string, name: string, arr: UniformArray, value: ArrayValue, warn: boolean,
): boolean {
  const { type } = arr;
  if (!isUniformType(type)) {
    if (isDev()) {
      console.warn(`weasel setUniform: array uniform "${name}" has type ${type}, which cannot be written as a whole; `
        + `set each element's members by name instead, as "${name}[0].<member>"`);
    }
    return false;
  }
  const n = UNIFORM_COMPONENTS[type];
  const written = typedArrayWriteType(value, type, n);
  if (written && refused(program, name, written, type)) return false;
  if (value.length % n !== 0) {
    if (isDev()) {
      throw new TypeError(
        `weasel setUniform: "${name}" is ${type}[${arr.size}], so its value must hold a multiple of ${n} `
        + `numbers; got ${value.length}`,
      );
    }
    return false;
  }
  const capacity = n * arr.size;
  if (value.length > capacity) {
    if (warn) warnOnce(
      `uniform-overrun:${programId}:${name}`,
      `weasel setUniform: "${name}" in "${programId}" is longer than the array the program kept (${arr.size} elements).`,
    );
    value = value.slice(0, capacity);
  }
  if (value.length === capacity) {
    program.set(name, type, isTypedArray(value, 'Float64Array') ? Float32Array.from(value) : value);
    return true;
  }
  const padded = type.startsWith('i') ? new Int32Array(n * arr.size)
    : type.startsWith('u') ? new Uint32Array(n * arr.size)
    : new Float32Array(n * arr.size);
  padded.set(value);
  program.set(name, type, padded);
  return true;
}

/** The caller-supplied uniforms a program holds now, each with the zero that resets it. */
const uniformDefaults = createPart((_program: ShaderProgram) => new Map<string, UniformValue | null>());

const zeroByWidth = Array.from({ length: 17 }, (_, width) => Array<number>(width).fill(0));

function zeroUniform(value: UniformValue): UniformValue | null {
  if (typeof value === 'number') return 0;
  if (isTypedArray(value, 'Int32Array')) return new Int32Array(value.length);
  if (isTypedArray(value, 'Uint32Array')) return new Uint32Array(value.length);
  if (isTypedArray(value, 'Float32Array') || isTypedArray(value, 'Float64Array')) return new Float32Array(value.length);
  if (Array.isArray(value)) return value.map(() => 0);
  return null;
}

const roleUniforms = {
  paint: ['u_proj', 'u_model', 'u_origin', 'u_colorMatrix', 'u_colorBias', 'u_fragOrigin', 'u_fragOriginTop'],
  effect: ['u_source', 'u_resolution', 'u_texel', 'u_windowOrigin'],
  composite: ['u_source', 'u_resolution', 'u_texel', 'u_windowOrigin', 'u_alpha', 'u_colorMatrix', 'u_colorBias'],
  shader: ['u_proj', 'u_bounds', 'u_view', 'u_screenToLocal', 'u_worldOrigin', 'u_fragOrigin', 'u_fragOriginTop'],
} satisfies Record<string, readonly string[]>;

type UniformRole = keyof typeof roleUniforms;
const roles = new WeakMap<ShaderProgram, UniformRole>();

function resetRoleUniforms(
  ctx: DrawContext, program: ShaderProgram, role: UniformRole, uniforms?: Readonly<Record<string, UniformValue>>,
): readonly string[] {
  const writes = roleUniforms[role];
  const last = roles.get(program);
  if (last === role) return writes;
  roles.set(program, role);
  if (last === undefined) return writes;
  for (const name of roleUniforms[last]) {
    if (writes.includes(name) || getOwn(uniforms, name) !== undefined || !program.has(name)) continue;
    const type = program.uniformType?.(name);
    if (type !== undefined && isUniformType(type)) program.set(name, type, zeroByWidth[UNIFORM_COMPONENTS[type]]!);
    else if (name === 'u_source') program.setTexture(name, null);
    else if (name === 'u_alpha') program.set1f(name, 0);
    else if (name === 'u_colorMatrix') program.set(name, 'mat4', zeroByWidth[16]!);
    else if (name === 'u_proj' || name === 'u_model' || name === 'u_view' || name === 'u_screenToLocal') {
      program.set(name, 'mat3', zeroByWidth[9]!);
    } else if (name === 'u_bounds' || name === 'u_colorBias') program.set4f(name, 0, 0, 0, 0);
    else program.set2f(name, 0, 0);
    forgetUniform(ctx, program, name);
  }
  return writes;
}

export function resetOmittedUniforms(
  ctx: DrawContext, program: ShaderProgram, uniforms?: Readonly<Record<string, UniformValue>>, role: UniformRole = 'shader',
): void {
  const writes = resetRoleUniforms(ctx, program, role, uniforms);
  const previous = uniformDefaults(program);
  for (const [name, zero] of previous) {
    if (writes.includes(name)) {
      previous.delete(name);
      continue;
    }
    const next = uniforms && getOwn(uniforms, name);
    const array = program.array(name);
    const numeric = array !== undefined && isUniformType(array.type);
    // A lone value reaches only an array's first slot, so the rest is cleared for it too.
    if (next !== undefined && (!numeric || isArrayValue(next))) continue;
    if (numeric) {
      setUniformArray(program, '', name, array, [], false);
    } else if (zero === null) {
      program.setTexture(name, null);
    } else {
      const type = program.uniformType?.(name);
      if (type !== undefined && isUniformType(type)) program.set(name, type, zeroByWidth[UNIFORM_COMPONENTS[type]]!);
      else setUniform(ctx, program, name, zero);
    }
    forgetUniform(ctx, program, name);
    previous.delete(name);
  }
}

/** Write every entry of a command's `uniforms` map. A key naming an array
 *  uniform with an array value fills the array; anything else goes to the
 *  uniform of that exact name. A name the program lacks is reported once
 *  when `warn` is set. Each name written is one the frame's uniform cache
 *  no longer vouches for. */
export function setUniforms(
  ctx: DrawContext,
  program: ShaderProgram,
  programId: string,
  uniforms: Readonly<Record<string, UniformValue>>,
  warn = true,
): void {
  for (const [name, value] of Object.entries(uniforms)) {
    const arr = program.array(name);
    if (arr && isArrayValue(value)) {
      if (!setUniformArray(program, programId, name, arr, value, warn)) continue;
    } else if (program.has(name)) {
      if (!setUniform(ctx, program, name, value)) continue;
    } else {
      if (warn) warnOnceUniform(programId, name);
      continue;
    }
    const defaults = uniformDefaults(program);
    if (!defaults.has(name)) defaults.set(name, zeroUniform(value));
    forgetUniform(ctx, program, name);
  }
}

export function drawShader(ctx: DrawContext, cmd: ShaderDrawCommand): void {
  const { programRegistry } = ctx;

  const program = ctx.ensureProgram?.(cmd.program.id) ?? programRegistry.get(cmd.program.id);
  if (!program) {
    warnMissingProgram(
      cmd.program.id,
      `weasel drawShader: program "${cmd.program.id}" has no compiled program on this ` +
      'renderer. Register its source with the module-level registerProgram() first; a ' +
      'source that failed to compile is reported above.',
    );
    return;
  }
  const geometry = quadGeometry(ctx, program);
  if (!geometry) {
    console.warn('weasel drawShader: quad geometry not initialized');
    return;
  }

  resetOmittedUniforms(ctx, program, cmd.uniforms);
  if (program.has('u_proj')) {
    program.set('u_proj', 'mat3', mat3.toUniform(projFor(ctx)));
    forgetUniform(ctx, program, 'u_proj');
  }
  program.set4f('u_bounds', cmd.bounds.x, cmd.bounds.y, cmd.bounds.width, cmd.bounds.height);
  setFragmentOrigin(ctx, program);
  if (program.has('u_view')) program.set('u_view', 'mat3', mat3.toUniform(ctx.state.transform));
  setWorldFrame(program, ctx.state.transform, cmd);
  setKitColor(program, ctx.state.alpha, ctx.state.colorMatrix);

  setUniforms(ctx, program, cmd.program.id, cmd.uniforms);

  drawTriangles(ctx, program, geometry, 6, { stencil: clipTest(ctx.clipDepth) });
}

/**
 * `u_worldOrigin` and `u_screenToLocal`: the world point under the bounds'
 * corner, rounded to a float32, and the screen-to-world map measured from it,
 * composed in doubles. Far from the origin at high zoom the view's
 * translation is millions of pixels, and an inverse taken in the shader
 * subtracts two such numbers. A view with no inverse sends zeros, so every
 * fragment reads the world origin rather than a plausible wrong mapping.
 */
function setWorldFrame(program: ShaderProgram, view: GlMat3, { bounds, worldPeriod }: ShaderDrawCommand): void {
  const uLocal = program.has('u_screenToLocal');
  const uOrigin = program.has('u_worldOrigin');
  const uPhase = program.has('u_worldPhase');
  if (!uLocal && !uOrigin && !uPhase) return;
  const inverse = mat3.invert(view);
  let ox = 0;
  let oy = 0;
  let local: GlMat3 = mat3.scaled(mat3.identity(), 0, 0);
  if (inverse) {
    const wx = inverse[0] * bounds.x + inverse[3] * bounds.y + inverse[6];
    const wy = inverse[1] * bounds.x + inverse[4] * bounds.y + inverse[7];
    if (Math.abs(wx) >= WORLD_REBASE || Math.abs(wy) >= WORLD_REBASE) {
      ox = Math.fround(wx);
      oy = Math.fround(wy);
    }
    local = mat3.multiply(mat3.translated(mat3.identity(), -ox, -oy), inverse);
  }
  if (uLocal) program.set('u_screenToLocal', 'mat3', mat3.toUniform(local));
  if (uOrigin) program.set2f('u_worldOrigin', ox, oy);
  if (uPhase) program.set2f('u_worldPhase', worldPhase(ox, worldPeriod?.[0]), worldPhase(oy, worldPeriod?.[1]));
}

function worldPhase(origin: number, period: number | undefined): number {
  if (period === undefined || period === 0 || !Number.isFinite(period)) return origin;
  const remainder = origin % period;
  return remainder !== 0 && (remainder < 0) !== (period < 0) ? remainder + period : remainder;
}

/** A world point at or past this is coarser than 1/1024 of a unit as a float32. */
const WORLD_REBASE = 8192;

import type { GpuUniformType } from './types';
import { getOwn, hasOwnKey } from '@weasel-js/registry';

/** Components per element of each uniform type. */
export const UNIFORM_COMPONENTS: Readonly<Record<GpuUniformType, number>> = {
  float: 1, vec2: 2, vec3: 3, vec4: 4, int: 1, ivec2: 2, ivec3: 3, ivec4: 4,
  uint: 1, uvec2: 2, uvec3: 3, uvec4: 4, bool: 1, bvec2: 2, bvec3: 3, bvec4: 4,
  mat2: 4, mat3: 9, mat4: 16, mat2x2: 4, mat3x3: 9, mat4x4: 16,
  mat2x3: 6, mat2x4: 8, mat3x2: 6, mat3x4: 12, mat4x2: 8, mat4x3: 12,
};

export function uniformWriteLength(type: GpuUniformType, length: number, offset = 0, count = length - offset): number {
  const components = getOwn(UNIFORM_COMPONENTS, type) ?? 0;
  if (!Number.isInteger(offset) || !Number.isInteger(count) || offset < 0 || count < 0 || offset + count > length
    || count % components !== 0) {
    throw new RangeError(`weasel: uniform write must contain whole ${type} elements within the supplied data`);
  }
  return count;
}

/** The one name of each type GLSL spells two ways. */
const CANONICAL: Readonly<Record<string, string>> = { mat2x2: 'mat2', mat3x3: 'mat3', mat4x4: 'mat4' };

/** Whether a write as `written` may go to a uniform whose element type is `declared`, as both backends hold it: the
 *  same type (`mat3` is `mat3x3`), or, by GL's rule, a `bool` or `bvecN` uniform written as the int, uint or float
 *  type of its width. An array or a single-member wrapper struct is declared as its flat element. */
export function uniformTypeAccepts(declared: string, written: GpuUniformType): boolean {
  const d = getOwn(CANONICAL, declared) ?? declared;
  const w = getOwn(CANONICAL, written) ?? written;
  if (d === w) return true;
  if (d === 'bool') return w === 'int' || w === 'uint' || w === 'float';
  const bvec = /^bvec([234])$/.exec(d);
  return bvec !== null && (w === `ivec${bvec[1]}` || w === `uvec${bvec[1]}` || w === `vec${bvec[1]}`);
}

/** What a program declares for a uniform: its element type, as GLSL names it, and whether it is an array, which a
 *  write may run past the end of (both backends drop the excess) where a lone uniform takes one element. */
export interface UniformDeclaration {
  readonly type: string;
  readonly array: boolean;
}

/** Throw for a write of `count` numbers as `written` to uniform `name` declared `declared`: another type, or more
 *  than one element to a uniform that is no array, which WebGL refuses with `INVALID_OPERATION` and WebGPU would
 *  write in part or reinterpret. `undefined`, a declaration the backend cannot report (a stub context), checks
 *  nothing. */
export function checkUniformType(
  name: string, written: GpuUniformType, declared: UniformDeclaration | undefined, count: number,
): void {
  if (declared === undefined) return;
  if (!uniformTypeAccepts(declared.type, written)) {
    throw new TypeError(`weasel: uniform "${name}" is declared ${declared.type}, so it cannot be written as ${written}`);
  }
  const elements = count / (getOwn(UNIFORM_COMPONENTS, written) ?? 1);
  if (!declared.array && elements > 1) {
    throw new TypeError(`weasel: uniform "${name}" is one ${declared.type}, so it cannot be written ${elements} of them`);
  }
}

/** Whether `type`, as a shader declares it, is one a uniform array is written as. */
export function isUniformType(type: string): type is GpuUniformType {
  return hasOwnKey(UNIFORM_COMPONENTS, type);
}

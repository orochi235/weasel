import type { GpuUniformData, GpuUniformType } from '../types';

type UniformCall = Extract<keyof WebGL2RenderingContext, `uniform${string}v`>;

/** The `uniform*v` call each element type is written with, and whether it
 *  takes a transpose flag. */
const UPLOADS: Readonly<Record<GpuUniformType, { fn: UniformCall; intFn?: UniformCall; matrix?: true }>> = {
  float: { fn: 'uniform1fv' }, vec2: { fn: 'uniform2fv' }, vec3: { fn: 'uniform3fv' }, vec4: { fn: 'uniform4fv' },
  int: { fn: 'uniform1iv' }, ivec2: { fn: 'uniform2iv' }, ivec3: { fn: 'uniform3iv' }, ivec4: { fn: 'uniform4iv' },
  bool: { fn: 'uniform1fv', intFn: 'uniform1iv' },
  bvec2: { fn: 'uniform2fv', intFn: 'uniform2iv' },
  bvec3: { fn: 'uniform3fv', intFn: 'uniform3iv' },
  bvec4: { fn: 'uniform4fv', intFn: 'uniform4iv' },
  uint: { fn: 'uniform1uiv' }, uvec2: { fn: 'uniform2uiv' }, uvec3: { fn: 'uniform3uiv' }, uvec4: { fn: 'uniform4uiv' },
  mat2: { fn: 'uniformMatrix2fv', matrix: true },
  mat3: { fn: 'uniformMatrix3fv', matrix: true },
  mat4: { fn: 'uniformMatrix4fv', matrix: true },
  mat2x2: { fn: 'uniformMatrix2fv', matrix: true },
  mat3x3: { fn: 'uniformMatrix3fv', matrix: true },
  mat4x4: { fn: 'uniformMatrix4fv', matrix: true },
  mat2x3: { fn: 'uniformMatrix2x3fv', matrix: true },
  mat2x4: { fn: 'uniformMatrix2x4fv', matrix: true },
  mat3x2: { fn: 'uniformMatrix3x2fv', matrix: true },
  mat3x4: { fn: 'uniformMatrix3x4fv', matrix: true },
  mat4x2: { fn: 'uniformMatrix4x2fv', matrix: true },
  mat4x3: { fn: 'uniformMatrix4x3fv', matrix: true },
};

/** Write `data` to `loc` as `type`, from component `offset` for `count`
 *  components, or all of it. */
export function setUniformData(
  gl: WebGL2RenderingContext, loc: WebGLUniformLocation, type: GpuUniformType,
  data: GpuUniformData, offset: number | undefined, length: number,
): void {
  const upload = UPLOADS[type];
  const name = upload.intFn && data instanceof Int32Array ? upload.intFn : upload.fn;
  const fn = gl[name] as (...args: unknown[]) => void;
  data = asDeclared(name, data);
  const ranged = offset !== undefined || length !== data.length;
  const args: unknown[] = upload.matrix ? [loc, false, data] : [loc, data];
  if (ranged) args.push(offset ?? 0, length);
  fn.apply(gl, args);
}

type ScalarArray = Float32ArrayConstructor | Int32ArrayConstructor | Uint32ArrayConstructor;

/** `data` in the typed array class `fn` takes: WebGL refuses a typed array of another class, where a plain array of
 *  numbers serves any. */
function asDeclared(fn: UniformCall, data: GpuUniformData): GpuUniformData {
  if (Array.isArray(data)) return data;
  const want: ScalarArray = fn.endsWith('uiv') ? Uint32Array : fn.endsWith('iv') ? Int32Array : Float32Array;
  return data instanceof want ? data : want.from(data as ArrayLike<number>);
}

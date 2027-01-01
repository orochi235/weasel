import { UNIFORM_INDEX } from '../samplerIndex';
import type { GpuUniformArray } from '../types';
import type { UniformDeclaration } from '../uniformTypes';
import type { WgslReflection, WgslScalar, WgslStruct, WgslType } from './wgslReflect';

/** A value set by uniform name, in the shapes GLSL's `uniform*` calls take: a
 *  number, or a flat run of numbers, matrices column-major and unpadded. */
export type UniformValue = number | ArrayLike<number>;

/** One `var<uniform>` struct's bytes, written by member name or by a path into one, as GL names an active
 *  uniform: `u_alpha`, a slot of an array (`u_alpha[3]`), a member of a struct (`s.b`), or of an array's record
 *  (`lights[1].pos`, `a[0].b[2]`). A final index writes from that slot to the array's end, as a GL element
 *  location does. */
export interface UniformBlock {
  readonly bytes: ArrayBuffer;
  readonly size: number;
  /** Write what `name` names. Returns false for a name the struct does not declare, an index past its array's
   *  end included, which GL would ignore too. */
  set(name: string, value: UniformValue): boolean;
  has(name: string): boolean;
  indexedWidth(name: string): number;
  /** What `name` names as the flat array `GpuProgram.array` reports, where it is an array and not one slot of
   *  one; else undefined. */
  array(name: string): GpuUniformArray | undefined;
  /** What `name` names, as a write checks it: its element type as GLSL names it (`uniformElements`, an array's or
   *  a single-member struct's flat element), and whether it is an array; undefined for a name not declared. */
  declared(name: string): UniformDeclaration | undefined;
}

interface Slot {
  offset: number;
  type: WgslType;
}

/** How many numbers one element of `t` takes from a flat, unpadded run. */
function flatCount(t: WgslType, structs: Map<string, WgslStruct>): number {
  switch (t.kind) {
    case 'scalar': return 1;
    case 'vector': return t.n;
    case 'matrix': return t.cols * t.rows;
    case 'array': return t.count * flatCount(t.element, structs);
    case 'struct': {
      const s = structs.get(t.name);
      return s ? s.members.reduce((n, m) => n + flatCount(m.type, structs), 0) : 0;
    }
  }
}

function writeScalar(view: DataView, offset: number, scalar: WgslScalar, v: number): void {
  if (scalar === 'f32') view.setFloat32(offset, v, true);
  else if (scalar === 'i32') view.setInt32(offset, v, true);
  else view.setUint32(offset, v >>> 0, true);
}

/** Write `src[from…]` into `t` at `offset`; returns how many numbers it consumed. */
function write(view: DataView, offset: number, t: WgslType, src: ArrayLike<number>, from: number,
  structs: Map<string, WgslStruct>): number {
  switch (t.kind) {
    case 'scalar':
      if (from < src.length) writeScalar(view, offset, t.scalar, src[from]);
      return 1;
    case 'vector':
      for (let i = 0; i < t.n && from + i < src.length; i++) writeScalar(view, offset + 4 * i, t.scalar, src[from + i]);
      return t.n;
    case 'matrix': {
      const colStride = t.rows === 2 ? 8 : 16;
      for (let c = 0; c < t.cols; c++) {
        for (let r = 0; r < t.rows; r++) {
          const i = from + c * t.rows + r;
          if (i < src.length) view.setFloat32(offset + c * colStride + 4 * r, src[i], true);
        }
      }
      return t.cols * t.rows;
    }
    case 'array': {
      let used = 0;
      for (let e = 0; e < t.count && from + used < src.length; e++) {
        used += write(view, offset + e * t.stride, t.element, src, from + used, structs);
      }
      return t.count * flatCount(t.element, structs);
    }
    case 'struct': {
      const s = structs.get(t.name);
      let used = 0;
      for (const m of s?.members ?? []) used += write(view, offset + m.offset, m.type, src, from + used, structs);
      return used;
    }
  }
}

const STEP = new RegExp(`\\[(${UNIFORM_INDEX})\\]|\\.([^.[\\]]+)`, 'y');
const ROOT = /^[^.[\]]+/;

/** Where `name` lands in `struct`, walking member offsets and array strides; undefined for a path the struct does
 *  not declare. */
function walk(struct: WgslStruct, name: string, structs: Map<string, WgslStruct>): Slot | undefined {
  const root = ROOT.exec(name)?.[0];
  const top = root === undefined ? undefined : struct.members.find((m) => m.name === root);
  if (!top) return undefined;
  let offset = top.offset;
  let type = top.type;
  let at = root!.length;
  while (at < name.length) {
    STEP.lastIndex = at;
    const step = STEP.exec(name);
    if (!step) return undefined;
    at = STEP.lastIndex;
    if (step[1] !== undefined) {
      const i = Number(step[1]);
      if (type.kind !== 'array' || i >= type.count) return undefined;
      offset += i * type.stride;
      type = at === name.length ? { ...type, count: type.count - i } : type.element;
    } else {
      const member = type.kind === 'struct' ? structs.get(type.name)?.members.find((m) => m.name === step[2]) : undefined;
      if (!member) return undefined;
      offset += member.offset;
      type = member.type;
    }
  }
  return { offset, type };
}

/** A block for the struct `structName` names in `reflection`. */
export function createUniformBlock(reflection: WgslReflection, structName: string): UniformBlock {
  const struct = reflection.structs.get(structName);
  if (!struct) throw new Error(`WGSL: no struct ${structName}`);
  const size = Math.max(16, struct.size);
  const bytes = new ArrayBuffer(size);
  const view = new DataView(bytes);
  // Paths resolve on demand, so a large array's leaves are never listed; each one used is kept.
  const slots = new Map<string, Slot>();
  const slotOf = (name: string): Slot | undefined => {
    let slot = slots.get(name);
    if (slot) return slot;
    slot = walk(struct, name, reflection.structs);
    if (slot) slots.set(name, slot);
    return slot;
  };
  const one = [0];
  return {
    bytes,
    size,
    has: (name) => slotOf(name) !== undefined,
    indexedWidth(name) {
      const type = slotOf(name)?.type;
      return type?.kind === 'array' ? flatCount(type.element, reflection.structs) : 0;
    },
    declared(name) {
      const t = slotOf(name)?.type;
      return t && { type: uniformElements(t, reflection.structs).type, array: uniformArray(t, reflection.structs) !== undefined };
    },
    array(name) {
      const t = name.endsWith(']') ? undefined : slotOf(name)?.type;
      return t && uniformArray(t, reflection.structs);
    },
    set(name, value) {
      const slot = slotOf(name);
      if (!slot) return false;
      let src: ArrayLike<number>;
      if (typeof value === 'number') {
        one[0] = value;
        src = one;
      } else {
        src = value;
      }
      write(view, slot.offset, slot.type, src, 0, reflection.structs);
      return true;
    },
  };
}

export function uniformArray(t: WgslType, structs: WgslReflection['structs']): GpuUniformArray | undefined {
  if (t.kind === 'array') return uniformElements(t, structs);
  if (t.kind !== 'struct') return undefined;
  const members = structs.get(t.name)?.members;
  return members?.length === 1 ? uniformArray(members[0].type, structs) : undefined;
}

/** A member's type as the flat array `GpuProgram.array` reports: its innermost element and how many of them. */
export function uniformElements(t: WgslType, structs: WgslReflection['structs']): GpuUniformArray {
  switch (t.kind) {
    case 'scalar': return { type: t.scalar === 'f32' ? 'float' : t.scalar === 'i32' ? 'int' : 'uint', size: 1 };
    case 'vector': return { type: `${t.scalar === 'f32' ? '' : t.scalar[0]}vec${t.n}`, size: 1 };
    case 'matrix': return { type: t.cols === t.rows ? `mat${t.cols}` : `mat${t.cols}x${t.rows}`, size: 1 };
    case 'array': {
      const { type, size } = uniformElements(t.element, structs);
      return { type, size: size * t.count };
    }
    case 'struct': {
      const only = structs.get(t.name)?.members;
      return only?.length === 1 ? uniformElements(only[0].type, structs) : { type: t.name, size: 1 };
    }
  }
}

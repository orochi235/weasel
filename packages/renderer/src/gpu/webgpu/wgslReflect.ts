/** What a WGSL program declares at module scope that the kit binds by name: its
 *  structs, laid out under WGSL's uniform address-space rules, and its group bindings. */

import { createPart } from '@weasel-js/registry';
import type { WgslExpression, WgslName } from './wgslExpression';
import { parseWgsl, type WgslModule, type WgslTyped, type WgslVariableDeclaration } from './wgslModule';
import { scopeOf, type WgslResolvedType, type WgslScope } from './wgslScope';

export type WgslScalar = 'f32' | 'i32' | 'u32';

export type WgslType =
  | { kind: 'scalar'; scalar: WgslScalar }
  | { kind: 'vector'; scalar: WgslScalar; n: 2 | 3 | 4 }
  | { kind: 'matrix'; cols: 2 | 3 | 4; rows: 2 | 3 | 4 }
  | { kind: 'array'; element: WgslType; count: number; stride: number }
  | { kind: 'struct'; name: string };

export interface WgslMember {
  name: string;
  type: WgslType;
  offset: number;
  size: number;
}

export interface WgslStruct {
  name: string;
  members: WgslMember[];
  align: number;
  size: number;
}

export type WgslBindingKind = 'uniform' | 'texture' | 'sampler' | 'storage';

export interface WgslBinding {
  group: number;
  binding: number;
  name: string;
  kind: WgslBindingKind;
  /** The struct a uniform binding holds, a uniform of plain type as a one-member struct named for it in
   *  `structs`; unset for a texture, a sampler, or a storage binding. */
  struct?: string;
}

export interface WgslReflection {
  structs: Map<string, WgslStruct>;
  bindings: WgslBinding[];
}

type NumericType = Extract<WgslType, { kind: 'scalar' | 'vector' }>;

const SCALARS: ReadonlyMap<string, WgslScalar> = new Map([['f32', 'f32'], ['i32', 'i32'], ['u32', 'u32']]);
const SIDES = [2, 3, 4] as const;
/** The types WGSL names whole: `f32`, `vec2f`, `mat4x4f`. */
const NAMED = new Map<string, WgslType>();
/** The ones it names by a component type: `vec2<f32>`, `mat4x4<f32>`. */
const GENERIC = new Map<string, (scalar: WgslScalar) => WgslType | undefined>();
for (const scalar of SCALARS.values()) NAMED.set(scalar, { kind: 'scalar', scalar });
for (const n of SIDES) {
  const vector = (scalar: WgslScalar): WgslType => ({ kind: 'vector', scalar, n });
  GENERIC.set(`vec${n}`, vector);
  for (const scalar of SCALARS.values()) NAMED.set(`vec${n}${scalar[0]}`, vector(scalar));
  for (const rows of SIDES) {
    const matrix: WgslType = { kind: 'matrix', cols: n, rows };
    GENERIC.set(`mat${n}x${rows}`, (scalar) => (scalar === 'f32' ? matrix : undefined));
    NAMED.set(`mat${n}x${rows}f`, matrix);
  }
}

function roundUp(align: number, n: number): number {
  return Math.ceil(n / align) * align;
}

interface Layout {
  align: number;
  size: number;
}

function layoutOf(t: WgslType, structs: Map<string, WgslStruct>): Layout {
  switch (t.kind) {
    case 'scalar':
      return { align: 4, size: 4 };
    case 'vector':
      return { align: t.n === 2 ? 8 : 16, size: 4 * t.n };
    case 'matrix': {
      const col = layoutOf({ kind: 'vector', scalar: 'f32', n: t.rows }, structs);
      return { align: col.align, size: t.cols * roundUp(col.align, col.size) };
    }
    case 'array':
      return { align: layoutOf(t.element, structs).align, size: t.count * t.stride };
    case 'struct': {
      const s = structs.get(t.name);
      if (!s) throw new Error(`WGSL: struct ${t.name} is used before it is declared`);
      return { align: s.align, size: s.size };
    }
  }
}

/** The name `e` is, where it is one and so may be a type. */
function typeName(e: WgslExpression | undefined): WgslName | undefined {
  return e?.kind === 'name' ? e : undefined;
}

/** The scalar, vector, or matrix `type` is, or undefined for any other. */
function plainType(scope: WgslScope, type: WgslResolvedType): WgslType | undefined {
  if (type.declared) return undefined;
  if (type.args.length === 0) return NAMED.get(type.name);
  const component = type.args.length === 1 ? typeName(type.args[0]) : undefined;
  const generic = GENERIC.get(type.name);
  if (!component || !generic) return undefined;
  const inner = scope.resolve(component);
  const scalar = inner.declared ? undefined : SCALARS.get(inner.name);
  return scalar && generic(scalar);
}

/** The scalar or vector `type` names, or undefined for any other. */
export function numericType(scope: WgslScope, type: WgslName): NumericType | undefined {
  const plain = plainType(scope, scope.resolve(type));
  return plain?.kind === 'scalar' || plain?.kind === 'vector' ? plain : undefined;
}

/** The layout of each struct a module declares, made on its first read, whatever order they are declared in. */
class StructLayouts {
  readonly structs = new Map<string, WgslStruct>();
  /** Why no uniform can hold a struct: a `bool` member, a runtime-sized array. A helper or an IO struct may be one, so
   *  only a uniform naming it is refused. */
  private readonly refused = new Map<string, Error>();
  private readonly open = new Set<string>();

  constructor(private readonly scope: WgslScope) {}

  struct(name: string, members: readonly WgslTyped[]): WgslStruct {
    const known = this.structs.get(name);
    if (known) return known;
    const refusal = this.refused.get(name);
    if (refusal) throw refusal;
    if (this.open.has(name)) throw new Error(`WGSL: struct ${name} holds itself`);
    this.open.add(name);
    try {
      const struct = this.laidOut(name, members);
      this.structs.set(name, struct);
      return struct;
    } catch (e) {
      this.refused.set(name, e as Error);
      throw e;
    } finally {
      this.open.delete(name);
    }
  }

  private laidOut(name: string, declared: readonly WgslTyped[]): WgslStruct {
    const members: WgslMember[] = [];
    let offset = 0;
    let align = 1;
    for (const member of declared) {
      const type = this.type(member.type);
      const lay = layoutOf(type, this.structs);
      const memberAlign = this.scope.attribute(member.attributes, 'align', 1) ?? lay.align;
      const size = this.scope.attribute(member.attributes, 'size', 1) ?? lay.size;
      offset = roundUp(memberAlign, offset);
      members.push({ name: member.name, type, offset, size });
      offset += size;
      align = Math.max(align, memberAlign);
    }
    return { name, members, align, size: roundUp(align, offset) };
  }

  private type(name: WgslName): WgslType {
    const type = this.scope.resolve(name);
    const plain = plainType(this.scope, type);
    if (plain) return plain;
    if (type.declared?.kind === 'struct') {
      this.struct(type.name, type.declared.members);
      return { kind: 'struct', name: type.name };
    }
    const element = type.declared || type.name !== 'array' ? undefined : typeName(type.args[0]);
    if (!element) throw new Error(`WGSL: unsupported type ${this.scope.text(type)}`);
    if (type.args.length !== 2) throw new Error(`WGSL: a uniform array needs a fixed size: ${this.scope.text(type)}`);
    const inner = this.type(element);
    const count = this.scope.int(type.args[1]);
    if (count === undefined || count < 1) throw new Error(`WGSL: unknown array size in ${this.scope.text(type)}`);
    const lay = layoutOf(inner, this.structs);
    return { kind: 'array', element: inner, count, stride: roundUp(lay.align, lay.size) };
  }
}

/** What the browser compiling a module allows. */
export interface WgslTarget {
  /** `navigator.gpu.wgslLanguageFeatures.has('uniform_buffer_standard_layout')`: a uniform buffer is laid out
   *  as a storage one is. Without it the layout is the same, but a uniform struct must already sit on 16-byte
   *  boundaries where WGSL asks, or the module does not compile. */
  standardLayout: boolean;
}

/** Throw, naming the member, where a struct bound as a uniform breaks the constraints a uniform buffer keeps
 *  without `uniform_buffer_standard_layout`: a struct or array member on a 16-byte boundary, the member after
 *  a struct 16-byte rounded past it, and an array's stride a multiple of 16. */
function checkUniformLayout(struct: WgslStruct, structs: Map<string, WgslStruct>, path: string): void {
  const needs = (what: string) => new Error(
    `WGSL: uniform member ${what}; this browser lacks uniform_buffer_standard_layout, so pad it with @align/@size or a slot struct`,
  );
  struct.members.forEach((m, i) => {
    const name = `${path}.${m.name}`;
    let t = m.type;
    if (t.kind === 'struct' || t.kind === 'array') {
      if (m.offset % 16 !== 0) throw needs(`${name} is at offset ${m.offset}, not a multiple of 16`);
    }
    if (t.kind === 'struct') {
      const next = struct.members[i + 1];
      const inner = structs.get(t.name)!;
      if (next && next.offset < m.offset + roundUp(16, inner.size)) throw needs(`after struct ${name} starts inside its 16-byte rounding`);
    }
    while (t.kind === 'array') {
      if (t.stride % 16 !== 0) throw needs(`${name} has an array stride of ${t.stride}, not a multiple of 16`);
      t = t.element;
    }
    if (t.kind === 'struct') checkUniformLayout(structs.get(t.name)!, structs, name);
  });
}

/** The struct key of a uniform of plain type: no WGSL identifier, so no declared struct shares it. */
function plainUniform(name: string): string {
  return `var<uniform> ${name}`;
}

/** The struct key of what the uniform `variable` holds: its struct's name, or for a plain type the one-member struct
 *  it lays out as, its member named for the variable. */
function uniformStruct(layouts: StructLayouts, variable: WgslVariableDeclaration, type: WgslResolvedType): string {
  if (type.declared?.kind === 'struct') return layouts.struct(type.name, type.declared.members).name;
  const member = { name: variable.name, type: variable.type!, attributes: [] };
  try {
    return layouts.struct(plainUniform(variable.name), [member]).name;
  } catch (e) {
    throw new Error(`WGSL: uniform ${variable.name}: ${(e as Error).message.replace(/^WGSL: /, '')}`);
  }
}

/** What a variable of `type` outside the uniform space binds as. Throws for a texture or sampler the kit does not bind. */
function resourceKind(scope: WgslScope, name: string, space: string, type: WgslResolvedType): WgslBindingKind {
  if (space === 'storage') return 'storage';
  if (!type.declared) {
    if (type.name.startsWith('texture_storage_')) return 'storage';
    if (type.name === 'sampler') return 'sampler';
    const sampled = type.args.length === 1 ? typeName(type.args[0]) : undefined;
    const texel = type.name === 'texture_2d' && sampled ? numericType(scope, sampled) : undefined;
    if (texel?.kind === 'scalar' && texel.scalar === 'f32') return 'texture';
  }
  throw new Error(`WGSL: ${name} is a ${scope.text(type)}, which the kit does not bind; it binds texture_2d<f32> and sampler`);
}

const reflectionOf = createPart((module: WgslModule): WgslReflection => {
  const scope = scopeOf(module);
  const layouts = new StructLayouts(scope);
  const bindings: WgslBinding[] = [];
  for (const d of module.declarations) {
    if (d.kind !== 'struct') continue;
    try {
      layouts.struct(d.name, d.members);
    } catch {
      // Refused again, with the same error, by a uniform that holds it.
    }
  }
  for (const d of module.declarations) {
    if (d.kind !== 'var' || !d.type) continue;
    const group = scope.attribute(d.attributes, 'group');
    const binding = scope.attribute(d.attributes, 'binding');
    if (group === undefined && binding === undefined) continue;
    if (group === undefined || binding === undefined) throw new Error(`WGSL: ${d.name} needs both @group and @binding`);
    const type = scope.resolve(d.type);
    bindings.push(d.space === 'uniform'
      ? { group, binding, name: d.name, kind: 'uniform', struct: uniformStruct(layouts, d, type) }
      : { group, binding, name: d.name, kind: resourceKind(scope, d.name, d.space, type) });
  }
  return { structs: layouts.structs, bindings };
});

/** Reflect the structs and `@group`/`@binding` variables a WGSL module declares. Every struct is laid out by
 *  WGSL's one set of rules; `target` says whether a uniform struct must also keep the stricter uniform ones. */
export function reflectWgsl(source: string, target: WgslTarget): WgslReflection {
  const reflection = reflectionOf(parseWgsl(source));
  if (!target.standardLayout) {
    const { structs, bindings } = reflection;
    for (const b of bindings) if (b.struct) checkUniformLayout(structs.get(b.struct)!, structs, b.name);
  }
  return reflection;
}

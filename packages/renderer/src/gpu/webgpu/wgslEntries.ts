/** What a WGSL module's entry points read and write: the names its vertex
 *  stage takes attributes under, by location, and the locations its fragment
 *  stage writes. */
import { WgslLexer } from './wgslLexer';
import {
  parseWgsl, type WgslAttribute, type WgslFunctionDeclaration, type WgslModule, type WgslStructDeclaration, type WgslTyped,
} from './wgslModule';
import { numericType, type WgslScalar } from './wgslReflect';
import { scopeOf, type WgslScope } from './wgslScope';

export interface WgslEntries {
  readonly vertex: string;
  readonly fragment: string;
  /** Each vertex input by name, and by `a_<name>` where it lacks that prefix, the way a GLSL program names its
   *  attributes. A member of a struct parameter also answers to its path, `v.position`, which alone names it where a
   *  parameter or an earlier struct's member has its name. */
  readonly attributes: ReadonlyMap<string, number>;
  /** Every location the vertex stage reads, and the scalar its type is made of: `f32` for a type not recognized. */
  readonly inputs: ReadonlyMap<number, WgslScalar>;
  /** Every location the fragment stage writes. */
  readonly outputs: ReadonlySet<number>;
}

interface Located {
  readonly name: string;
  readonly path?: string;
  readonly location: number;
  readonly scalar: WgslScalar;
}

function located(scope: WgslScope, declared: WgslTyped, param?: string): Located[] {
  const location = scope.attribute(declared.attributes, 'location');
  if (location === undefined) return [];
  const { name } = declared;
  return [{
    name, path: param === undefined ? undefined : `${param}.${name}`, location,
    scalar: numericType(scope, declared.type)?.scalar ?? 'f32',
  }];
}

function entry(module: WgslModule, stage: 'vertex' | 'fragment'): WgslFunctionDeclaration {
  for (const d of module.declarations) {
    if (d.kind === 'function' && d.attributes.some((a) => a.name === stage)) return d;
  }
  throw new Error(`WGSL: the module has no @${stage} entry point`);
}

/** The struct a parameter or result with no attribute of its own carries its stage's values in. */
function ioStruct(scope: WgslScope, { type, attributes }: Pick<WgslTyped, 'type' | 'attributes'>): WgslStructDeclaration | undefined {
  if (attributes.some((a) => a.name === 'location' || a.name === 'builtin')) return undefined;
  const { declared } = scope.resolve(type);
  return declared?.kind === 'struct' ? declared : undefined;
}

function isPosition(attribute: WgslAttribute): boolean {
  const [value] = attribute.args;
  return attribute.name === 'builtin' && value?.kind === 'name' && value.name === 'position';
}

/** Whether a function's `body` reads its parameter `name`: at all, or where `member` is given, that member of it or the
 *  whole of it. */
function reads(source: string, body: { start: number; end: number }, name: string, member?: string): boolean {
  const lex = new WgslLexer(source, body.start);
  let before = '';
  while (lex.text !== '' && lex.start < body.end) {
    const { text } = lex;
    lex.next();
    const use = text === name && before !== '.';
    before = text;
    if (!use) continue;
    if (member === undefined || !lex.take('.') || lex.text === member) return true;
    before = '.';
  }
  return false;
}

/** Whether a whole module consumes drawing-buffer coordinates in its fragment stage. */
export function fragmentReadsPosition(source: string): boolean {
  const module = parseWgsl(source);
  const scope = scopeOf(module);
  try {
    const { params, body } = entry(module, 'fragment');
    if (!body) return true;
    return params.some((param) => {
      if (param.attributes.some(isPosition)) return reads(source, body, param.name);
      if (param.attributes.some((a) => a.name === 'location' || a.name === 'builtin')) return false;
      const struct = ioStruct(scope, param);
      if (!struct) return true;
      const member = struct.members.find((m) => m.attributes.some(isPosition));
      return member !== undefined && reads(source, body, param.name, member.name);
    });
  } catch {
    return true;
  }
}

/** The vertex stage's inputs, its own parameters before the members of its struct ones. */
function inputsOf(scope: WgslScope, params: readonly WgslTyped[]): Located[] {
  return [
    ...params.flatMap((p) => located(scope, p)),
    ...params.flatMap((p) => ioStruct(scope, p)?.members.flatMap((m) => located(scope, m, p.name)) ?? []),
  ];
}

export function reflectEntries(source: string): WgslEntries {
  const module = parseWgsl(source);
  const scope = scopeOf(module);
  const vs = entry(module, 'vertex');
  const fs = entry(module, 'fragment');
  const attributes = new Map<string, number>();
  const inputs = new Map<number, WgslScalar>();
  const read = inputsOf(scope, vs.params);
  for (const { name, path, location, scalar } of read) {
    if (!attributes.has(name)) attributes.set(name, location);
    if (path !== undefined) attributes.set(path, location);
    if (!inputs.has(location)) inputs.set(location, scalar);
  }
  // An input's a_ alias never stands in for an input of that name.
  for (const { name, location } of read) {
    if (!name.startsWith('a_') && !attributes.has(`a_${name}`)) attributes.set(`a_${name}`, location);
  }
  const outputs = new Set<number>();
  if (fs.result) {
    const direct = scope.attribute(fs.result.attributes, 'location');
    if (direct !== undefined) outputs.add(direct);
    for (const member of ioStruct(scope, fs.result)?.members ?? []) {
      for (const { location } of located(scope, member)) outputs.add(location);
    }
  }
  return { vertex: vs.name, fragment: fs.name, attributes, inputs, outputs };
}

/** What a WGSL module's entry points read and write: the names its vertex
 *  stage takes attributes under, by location, and the locations its fragment
 *  stage writes. */
import { numericType, type WgslScalar } from './wgslReflect';
import { attributeInt, moduleConsts, wgslReaderSource, WGSL_ATTRIBUTES } from './wgslLexical';

export interface WgslEntries {
  readonly vertex: string;
  readonly fragment: string;
  /** Each vertex input by name, and by `a_<name>` where it lacks that prefix,
   *  the way a GLSL program names its attributes. */
  readonly attributes: ReadonlyMap<string, number>;
  /** Every location the vertex stage reads, and the scalar its type is made of: `f32` for a type not recognized. */
  readonly inputs: ReadonlyMap<number, WgslScalar>;
  /** Every location the fragment stage writes. */
  readonly outputs: ReadonlySet<number>;
}

interface Located {
  readonly name: string;
  readonly location: number;
  readonly scalar: WgslScalar;
}

/** Each `@location(N) name: type` in a parameter list or struct body. */
function locationsIn(text: string, consts: ReadonlyMap<string, number>): Located[] {
  const out: Located[] = [];
  const re = new RegExp(String.raw`(@location\s*\(([^)]*)\))\s*${WGSL_ATTRIBUTES}(\w+)\s*:\s*(\w+\s*(?:<[^>]*>)?)`, 'g');
  for (let m = re.exec(text); m; m = re.exec(text)) {
    out.push({ name: m[3], location: attributeInt(m[1], m[2], consts), scalar: numericType(m[4])?.scalar ?? 'f32' });
  }
  return out;
}

function structBody(src: string, name: string): string {
  const m = new RegExp(`\\bstruct\\s+${name}\\s*\\{([^}]*)\\}`).exec(src);
  return m ? m[1] : '';
}

/** The text between the parenthesis at `open` and its match. */
function parenthesized(src: string, open: number): string {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')' && --depth === 0) return src.slice(open + 1, i);
  }
  throw new Error('WGSL: unbalanced parentheses');
}

function entry(src: string, stage: 'vertex' | 'fragment'): { name: string; params: string; result: string } {
  const m = new RegExp(String.raw`@${stage}\b\s*${WGSL_ATTRIBUTES}fn\s+(\w+)\s*\(`).exec(src);
  if (!m) throw new Error(`WGSL: the module has no @${stage} entry point`);
  const open = m.index + m[0].length - 1;
  const params = parenthesized(src, open);
  const after = src.slice(open + params.length + 2);
  const result = /^\s*(?:->\s*([^{]*))?\{/.exec(after)?.[1]?.trim() ?? '';
  return { name: m[1], params, result };
}

/** Locations a parameter list reads, directly or through a struct parameter. */
function structInputs(src: string, params: string): string[] {
  return [...params.matchAll(/(?:^|,)\s*\w+\s*:\s*(\w+)\s*(?=,|$)/g)]
    .map((param) => structBody(src, param[1]));
}

/** Whether a whole module supplies drawing-buffer coordinates to its fragment stage. */
export function fragmentHasPositionInput(src: string): boolean {
  const position = /@builtin\s*\(\s*position\s*\)/;
  try {
    const { params } = entry(src, 'fragment');
    return position.test(params) || structInputs(src, params).some((body) => position.test(body));
  } catch {
    return true;
  }
}

function inputsOf(src: string, params: string, consts: ReadonlyMap<string, number>): Located[] {
  const out = locationsIn(params, consts);
  for (const body of structInputs(src, params)) out.push(...locationsIn(body, consts));
  return out;
}

export function reflectEntries(source: string): WgslEntries {
  const src = wgslReaderSource(source);
  const vs = entry(src, 'vertex');
  const fs = entry(src, 'fragment');
  const consts = moduleConsts(src);
  const attributes = new Map<string, number>();
  const inputs = new Map<number, WgslScalar>();
  const read = inputsOf(src, vs.params, consts);
  for (const { name, location, scalar } of read) {
    attributes.set(name, location);
    if (!inputs.has(location)) inputs.set(location, scalar);
  }
  // An input's a_ alias never stands in for an input of that name.
  for (const { name, location } of read) {
    if (!name.startsWith('a_') && !attributes.has(`a_${name}`)) attributes.set(`a_${name}`, location);
  }
  const direct = /^@location\s*\(([^)]*)\)/.exec(fs.result);
  const outputs = new Set<number>(direct
    ? [attributeInt(direct[0], direct[1], consts)]
    : locationsIn(structBody(src, fs.result.replace(/\W/g, '')), consts).map(({ location }) => location));
  return { vertex: vs.name, fragment: fs.name, attributes, inputs, outputs };
}

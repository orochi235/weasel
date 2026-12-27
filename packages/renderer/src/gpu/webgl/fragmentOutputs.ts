/** Which color attachments a GLSL program's fragment stage writes, as `drawWrites` answers for WGSL. */
import { scanGlsl } from '../../shaders/glslSource';
import { globalTokens } from '../../shaders/idOutput';

/** Whether a program writes the color and the ids: attachments 0 and 1. */
export interface FragmentOutputs {
  readonly color: boolean;
  readonly ids: boolean;
}

/** What a program that cannot be asked is taken to write, so no mipmap outlives a write to its level 0. */
export const WRITES_BOTH: FragmentOutputs = { color: true, ids: true };

const PRECISIONS: ReadonlySet<string> = new Set(['highp', 'mediump', 'lowp']);

/** The names of the global outputs `source` declares, or `null` where they cannot be read: `scanGlsl` cannot follow
 *  it, or it is GLSL ES 1.00, which writes through built-ins. */
export function fragmentOutputNames(source: string): string[] | null {
  const tokens = /^\s*#\s*version\s+300\s+es\b/.test(source) ? scanGlsl(source)?.tokens : undefined;
  if (!tokens) return null;
  const names: string[] = [];
  for (const start of globalTokens(tokens)) {
    if (tokens[start].text !== 'out') continue;
    const end = tokens.findIndex(({ text }, i) => i > start && text === ';');
    if (end < 0) return null;
    // `out highp vec4 a, b[2];`: past the precision, a type and then the names, each perhaps sized.
    const declared = tokens.slice(start + 1, end).map(({ text }) => text).filter((text) => !PRECISIONS.has(text));
    let depth = 0;
    for (const text of declared.slice(1)) {
      if (text === '[') depth++;
      else if (text === ']') depth--;
      else if (depth === 0 && text !== ',') names.push(text);
    }
  }
  return names;
}

/** What linked `program` writes of `names`, as `fragmentOutputNames` gave them. */
export function linkedOutputs(gl: WebGL2RenderingContext, program: WebGLProgram, names: readonly string[] | null): FragmentOutputs {
  if (names === null) return WRITES_BOTH;
  const locations = new Set<number>();
  for (const name of names) {
    // An array's second element is one location past its first.
    for (const element of [name, `${name}[1]`]) {
      const location: unknown = gl.getFragDataLocation?.(program, element);
      if (typeof location !== 'number') return WRITES_BOTH;
      locations.add(location);
    }
  }
  return { color: locations.has(0), ids: locations.has(1) };
}

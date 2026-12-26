import { glslInteger, scanGlsl, type GlslToken } from '../shaders/glslSource';

/** One input a vertex shader declares: its name, the location its layout fixes, and how many locations it spans. */
export interface VertexInput {
  readonly name: string;
  readonly location: number | undefined;
  readonly slots: number;
}

/** Locations a matrix input spans: one per column. */
const MATRIX_COLUMNS = /^mat([234])(?:x[234])?$/;
const PRECISIONS = new Set(['lowp', 'mediump', 'highp']);

/** The statements at global scope, each as its tokens less the `;` that ends it; braced bodies are left out. */
function globalStatements(tokens: readonly GlslToken[]): GlslToken[][] {
  const statements: GlslToken[][] = [];
  let statement: GlslToken[] = [];
  let depth = 0;
  for (const token of tokens) {
    if (token.text === '{') depth++;
    if (depth === 0) {
      if (token.text === ';') {
        statements.push(statement);
        statement = [];
      } else if (token.text !== '}') statement.push(token);
    } else statement = [];
    if (token.text === '}') depth--;
  }
  return statements;
}

/** The location a `layout( … )` qualifier names, `undefined` for none, and `null` where it cannot be read. */
function layoutLocation(words: readonly GlslToken[]): number | undefined | null {
  const at = words.findIndex((w) => w.text === 'location');
  if (at < 0) return undefined;
  if (words[at + 1]?.text !== '=') return null;
  const end = words.findIndex((w, i) => i > at && w.text === ',');
  const value = words.slice(at + 2, end < 0 ? undefined : end);
  return glslInteger(value.map((w) => w.text), value[0]?.macros ?? new Map());
}

/**
 * The inputs `source`, a vertex shader, declares, in order, or `null` where they cannot be read: `scanGlsl` cannot
 * follow the source, or a declaration's location or array size is not a constant it can work out.
 */
export function vertexInputs(source: string): VertexInput[] | null {
  const tokens = scanGlsl(source);
  if (!tokens) return null;
  const inputs: VertexInput[] = [];
  for (const words of globalStatements(tokens)) {
    let i = 0;
    let location: number | undefined;
    if (words[0]?.text === 'layout' && words[1]?.text === '(') {
      const close = words.findIndex((w) => w.text === ')');
      if (close < 0) return null;
      const found = layoutLocation(words.slice(2, close));
      if (found === null) return null;
      location = found;
      i = close + 1;
    }
    if (words[i]?.text !== 'in') continue;
    i++;
    if (PRECISIONS.has(words[i]?.text ?? '')) i++;
    const columns = MATRIX_COLUMNS.exec(words[i]?.text ?? '');
    const perElement = columns ? Number(columns[1]) : 1;
    i++;
    // One or more names, each with an optional array size, separated by commas.
    while (i < words.length) {
      const name = words[i++].text;
      let count = 1;
      if (words[i]?.text === '[') {
        const close = words.findIndex((w, k) => k > i && w.text === ']');
        if (close < 0) return null;
        const size = glslInteger(words.slice(i + 1, close).map((w) => w.text), words[i].macros);
        if (size === null || size < 1) return null;
        count = size;
        i = close + 1;
      }
      inputs.push({ name, location, slots: perElement * count });
      // A location applies to the first name only; GLSL refuses it on a list, so leave the rest to assignment.
      location = undefined;
      if (words[i]?.text !== ',') break;
      i++;
    }
  }
  return inputs;
}

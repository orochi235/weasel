import { glslInteger, scanGlsl, type GlslToken } from '../shaders/glslSource';

/** One input of a vertex shader: its name, the location its layout fixes, and how many locations it spans. */
export interface VertexInput {
  readonly name: string;
  readonly location: number | undefined;
  readonly slots: number;
}

/** Locations a matrix input spans: one per column. */
const MATRIX_COLUMNS = /^mat([234])(?:x[234])?$/;
const PRECISIONS = new Set(['lowp', 'mediump', 'highp']);

/** Global statements and names used in function bodies, excluding struct members and field selectors. */
function shaderUsage(tokens: readonly GlslToken[]) {
  const statements: GlslToken[][] = [];
  const referenced = new Set<string>();
  let statement: GlslToken[] = [];
  let depth = 0;
  let functionBody = false;
  let structDepth = 0;
  let struct = false;
  let previous = '';
  for (const token of tokens) {
    const { text } = token;
    if (text === '{') {
      if (depth === 0) functionBody = previous === ')';
      depth++;
      if (struct) structDepth = depth;
      struct = false;
    }
    if (depth === 0) {
      if (text === ';') {
        statements.push(statement);
        statement = [];
      } else statement.push(token);
    } else {
      statement = [];
      if (functionBody && structDepth === 0) {
        if (text === 'struct') struct = true;
        else if (previous !== '.' && !struct) referenced.add(text);
      }
    }
    if (text === '}') {
      if (depth === structDepth) structDepth = 0;
      depth--;
    }
    previous = text;
  }
  return { statements, referenced };
}

/** Where the `(` at `open` closes, or `-1`. */
function closingParen(words: readonly GlslToken[], open: number): number {
  let depth = 0;
  return words.findIndex(({ text }, i) => {
    if (i < open) return false;
    if (text === '(') depth++;
    return text === ')' && --depth === 0;
  });
}

/** The location a `layout( … )` qualifier names, `undefined` for none, and `null` where it cannot be read. */
function layoutLocation(words: readonly GlslToken[]): number | undefined | null {
  const at = words.findIndex((w) => w.text === 'location');
  if (at < 0) return undefined;
  if (words[at + 1]?.text !== '=') return null;
  const end = words.findIndex((w, i) => i > at && w.text === ',');
  const value = words.slice(at + 2, end < 0 ? undefined : end);
  return glslInteger(value.map((w) => w.text));
}

/**
 * The active inputs of `source`, a vertex shader, in the order it declares them, or `null` where they cannot be read: `scanGlsl` cannot
 * follow the source, or a declaration's location or array size is not a constant it can work out. An input is active
 * when a function body names it outside a struct and as an identifier rather than a field selector. That counts a local that shadows it and a function
 * nothing calls, as GLSL ES lets a compiler that cannot rule an access out. A GLSL ES 1.00 shader's are its
 * `attribute`s.
 */
export function vertexInputs(source: string): VertexInput[] | null {
  const scan = scanGlsl(source);
  if (!scan) return null;
  const qualifier = scan.version >= 300 ? 'in' : 'attribute';
  const inputs: VertexInput[] = [];
  const { statements, referenced } = shaderUsage(scan.tokens);
  for (const words of statements) {
    let i = 0;
    let location: number | undefined;
    if (words[0]?.text === 'layout' && words[1]?.text === '(') {
      const close = closingParen(words, 1);
      if (close < 0) return null;
      const found = layoutLocation(words.slice(2, close));
      if (found === null) return null;
      location = found;
      i = close + 1;
    }
    if (words[i]?.text !== qualifier) continue;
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
        const size = glslInteger(words.slice(i + 1, close).map((w) => w.text));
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
  return inputs.filter(({ name }) => referenced.has(name));
}

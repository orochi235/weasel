/**
 * The id output every program writes beside its color, for an id frame
 * (`WeaselRenderer.renderIds`).
 *
 * Each program's sources are rewritten at compile time rather than each
 * shader declaring the output itself, so a consumer's custom shader and
 * effect write ids with no change to their source. The user's `main` is
 * renamed and called from a `main` that then writes the id: a `discard`
 * still discards both outputs, and an early `return` still reaches the write.
 *
 * The id is a uniform, `u_weaselId`, its `rgb` the id's three bytes and its
 * `a` the least alpha a fragment claims its pixel with. Inside a group drawn
 * into a buffer of its own, that alpha is the one the group's composite will
 * land it at, which `u_weaselIdMap` gives. A fragment that claims
 * writes `(rgb, 1)` to color attachment 1, one that does not writes zero.
 * Under the renderer's premultiplied blend that is a replace or a no-op, so the
 * one blend state WebGL2 gives every attachment serves both. A draw that carries
 * no id switches attachment 1 off (`GpuDrawState.ids`).
 *
 * Outside an id frame nothing is attached at location 1 and GL drops the write.
 */

import { rewriteFragment } from './glslRewrite';
import { glslInteger, glslNames, scanGlsl, type GlslToken } from './glslSource';

/** The highest id an id frame can carry: three bytes of one RGBA8 texel. */
export const MAX_PICK_ID = 0xffffff;

/** The uniform the id rides. */
export const ID_UNIFORM = 'u_weaselId';

/** The alpha row of the owed color matrix, without its bias. A draw with no owed mapping uses the identity row. */
export const ID_MAP_UNIFORM = 'u_weaselIdMap';

/** The indices of the tokens outside every brace and parenthesis. */
export function globalTokens(tokens: readonly GlslToken[]): number[] {
  const globals: number[] = [];
  let braces = 0;
  let parens = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (!braces && !parens) globals.push(i);
    const { text } = tokens[i];
    if (text === '{') braces++;
    if (text === '}') braces--;
    if (text === '(') parens++;
    if (text === ')') parens--;
  }
  return globals;
}

function entryPoints(tokens: GlslToken[], globals: number[]): GlslToken[] | null {
  const names: GlslToken[] = [];
  let definitions = 0;
  for (const i of globals) {
    if (tokens[i].text !== 'void' || tokens[i + 1]?.text !== 'main' || tokens[i + 2]?.text !== '(') continue;
    const end = tokens[i + 3]?.text === 'void' ? i + 4 : i + 3;
    if (tokens[end]?.text !== ')') continue;
    if (tokens[end + 1]?.text === '{') definitions++;
    else if (tokens[end + 1]?.text !== ';') continue;
    names.push(tokens[i + 1]);
  }
  return definitions === 1 ? names : null;
}

function colorOutput(tokens: GlslToken[], globals: number[]): { color: string; qualifier?: GlslToken } | null {
  const outputs = globals.filter((i) => tokens[i].text === 'out');
  if (outputs.length !== 1) return null;
  const [out] = outputs;
  const qualified = /^(?:lowp|mediump|highp)$/.test(tokens[out + 1]?.text ?? '');
  const type = out + (qualified ? 2 : 1);
  const name = tokens[type + 1]?.text ?? '';
  if (tokens[type]?.text !== 'vec4' || !/^[A-Za-z_]\w*$/.test(name)) return null;
  let end = type + 2;
  let color = name;
  if (tokens[end]?.text === '[') {
    const close = tokens.findIndex((token, i) => i > end && token.text === ']');
    if (close < 0 || glslInteger(tokens.slice(end + 1, close).map((token) => token.text)) !== 1) return null;
    color = `${name}[0]`;
    end = close + 1;
  }
  if (tokens[end]?.text !== ';') return null;
  let start = out;
  while (/^(?:flat|smooth|centroid|invariant)$/.test(tokens[start - 1]?.text ?? '')) start--;
  if (tokens[start - 1]?.text !== ')') return { color, qualifier: tokens[start] };
  const layout = globals[globals.indexOf(start) - 2];
  if (tokens[layout]?.text !== 'layout' || tokens[layout + 2]?.text !== 'location' || tokens[layout + 3]?.text !== '=') return null;
  const location = tokens.slice(layout + 4, start - 1).map(({ text }) => text);
  return glslInteger(location) === 0 ? { color } : null;
}

/** Identify the color output and rename the entry point in the expanded fragment. */
export function wrappableFrag(
  source: string, base: string,
): { frag: string; color: string; main: string; append: (code: string) => string } | null {
  const scan = scanGlsl(source);
  if (!scan) return null;
  const { tokens } = scan;
  const globals = globalTokens(tokens);
  const entries = entryPoints(tokens, globals);
  const output = colorOutput(tokens, globals);
  if (!entries || !output) return null;
  const main = freeName(glslNames(source), base);
  const frag = rewriteFragment(source, scan, new Set(entries), main, output.qualifier);
  if (frag === null) return null;
  return { frag, color: output.color, main, append: (code) => {
    const undef = [...glslNames(code)].filter((name) => scan.macros.get(name)?.definition !== undefined)
      .map((name) => `#undef ${name}\n`).join('');
    return `${frag}\n\n${undef}${code}`;
  } };
}

/** `base`, or `base` numbered, whichever the shader does not already use. */
export function freeName(used: ReadonlySet<string>, base: string): string {
  let name = base;
  for (let k = 1; used.has(name); k++) name = `${base}${k}`;
  return name;
}

/**
 * `vert` and `frag` with the id output added, or `null` where `frag` is not
 * the shape `wrappableFrag` takes. A program built from `null`
 * writes no ids, and an id frame draws it with attachment 1 switched off.
 */
export function withIdOutput(vert: string, source: string): { vert: string; frag: string; uniforms: ReadonlyMap<string, string> } | null {
  const shape = wrappableFrag(source, 'weasel_main');
  if (!shape) return null;
  const { frag, main, color, append } = shape;
  const names = glslNames(vert + '\n\n' + frag);
  const idOut = freeName(names, 'weasel_idOut');
  const id = freeName(names, ID_UNIFORM);
  const map = freeName(names, ID_MAP_UNIFORM);
  const straight = freeName(names, 'weasel_straight');
  return {
    vert,
    uniforms: new Map([[ID_UNIFORM, id], [ID_MAP_UNIFORM, map]]),
    frag: append(`uniform highp vec4 ${id};
uniform highp vec4 ${map};
layout(location = 1) out highp vec4 ${idOut};
void main() {
  ${main}();
  highp vec4 ${straight} = vec4(${color}.rgb / (${color}.a > 0.0 ? ${color}.a : 1.0), ${color}.a);
  ${straight} *= ${map};
  ${idOut} = ${color}.a > 0.0
    && ${straight}.r + ${straight}.g + ${straight}.b + ${straight}.a >= ${id}.a ? vec4(${id}.rgb, 1.0) : vec4(0.0);
}
`),
  };
}

/** The id of paint no group gave one: it leaves the ids beneath it as they were. */
export const NO_PICK_ID = -1;

/** Throws unless `id` is one an id frame can carry. */
export function checkPickId(id: number): void {
  if (!Number.isInteger(id) || id < 0 || id > MAX_PICK_ID) {
    throw new RangeError(`weasel: pickId must be an integer from 0 to ${MAX_PICK_ID}, got ${id}`);
  }
}

/** `id`'s three bytes as the 0–1 channels the uniform carries. */
export function idChannels(id: number): [number, number, number] {
  return [(id & 0xff) / 255, ((id >> 8) & 0xff) / 255, ((id >> 16) & 0xff) / 255];
}

/** The id one RGBA8 texel of an id attachment holds; 0 where nothing claimed it. */
export function idOfTexel(bytes: Uint8Array, i: number): number {
  return bytes[i + 3] >= 128 ? bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) : 0;
}

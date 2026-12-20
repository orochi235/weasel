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

import { stripComments } from './glslSource';

/** The highest id an id frame can carry: three bytes of one RGBA8 texel. */
export const MAX_PICK_ID = 0xffffff;

/** The uniform the id rides. */
export const ID_UNIFORM = 'u_weaselId';

/** What a fragment's straight rgba adds to its alpha before the claim: the alpha row of a color matrix less the
 *  identity's, so a draw that never sets it claims at the alpha painted. */
export const ID_MAP_UNIFORM = 'u_weaselIdMap';

const MAIN = /\bvoid\s+main\s*\(\s*(?:void\s*)?\)/g;
/** Where a global declaration can start: not inside a parameter list, which is the only other place `out` goes, and
 *  not after a layout qualifier, which starts the declaration itself. */
const DECLARATION = String.raw`(?<![(,]\s*)(?<!\blayout\s*\([^)]*\)\s*)(?<![\w.])`;
/** A color output at global scope: `out vec4 name;`, with or without
 *  `layout(location = 0)` and a precision. */
const COLOR_OUT = new RegExp(
  String.raw`${DECLARATION}(layout\s*\(\s*location\s*=\s*0\s*\)\s*)?out\s+((?:lowp|mediump|highp)\s+)?vec4\s+([A-Za-z_]\w*)\s*;`,
  'g',
);
/** Any output at global scope, the color one included. */
const ANY_OUT = new RegExp(String.raw`${DECLARATION}(?:layout\s*\([^)]*\)\s*)?(?:flat\s+|smooth\s+)?out\s+`, 'g');

function count(re: RegExp, src: string): number {
  return src.match(re)?.length ?? 0;
}

/**
 * `source` as a fragment shader the kit can wrap, comments stripped and its color output placed at location 0 under
 * the name `color`, or `null` where it is not that shape: one `main`, one `vec4` output at location 0 or none named,
 * and no other output.
 */
export function wrappableFrag(source: string): { frag: string; color: string } | null {
  const frag = stripComments(source);
  if (count(MAIN, frag) !== 1) return null;
  if (count(COLOR_OUT, frag) !== 1 || count(ANY_OUT, frag) !== 1) return null;
  let color = '';
  const placed = frag.replace(COLOR_OUT, (_m, _layout, precision: string | undefined, name: string) => {
    color = name;
    return `layout(location = 0) out ${precision ?? ''}vec4 ${name};`;
  });
  return { frag: placed, color };
}

/** `base`, or `base` numbered, whichever `src` does not already use as a word. */
export function freeName(src: string, base: string): string {
  const used = new Set(src.match(/[A-Za-z_]\w*/g));
  let name = base;
  for (let k = 1; used.has(name); k++) name = `${base}${k}`;
  return name;
}

/** `frag` with its `main` renamed to a name it does not use, led by `base`, ready for a new `main` that calls it. */
export function renamedMain(frag: string, base: string): { frag: string; main: string } {
  const main = freeName(frag, base);
  return { frag: frag.replace(MAIN, `void ${main}()`), main };
}

/**
 * `vert` and `frag` with the id output added, or `null` where `frag` is not
 * the shape `wrappableFrag` takes. A program built from `null`
 * writes no ids, and an id frame draws it with attachment 1 switched off.
 */
export function withIdOutput(vert: string, source: string): { vert: string; frag: string } | null {
  if (count(MAIN, stripComments(vert)) !== 1) return null;
  const shape = wrappableFrag(source);
  if (!shape || shape.frag.includes(ID_UNIFORM)) return null;
  const { frag, main } = renamedMain(shape.frag, 'weasel_main');
  const { color } = shape;
  const idOut = freeName(frag, 'weasel_idOut');
  return {
    vert,
    frag: `${frag}
uniform highp vec4 ${ID_UNIFORM};
uniform highp vec4 ${ID_MAP_UNIFORM};
layout(location = 1) out highp vec4 ${idOut};
void main() {
  ${main}();
  ${idOut} = ${color}.a > 0.0
    && ${color}.a + dot(${ID_MAP_UNIFORM}, vec4(${color}.rgb / ${color}.a, ${color}.a)) >= ${ID_UNIFORM}.a ? vec4(${ID_UNIFORM}.rgb, 1.0) : vec4(0.0);
}
`,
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

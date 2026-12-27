import { bakeCursor, bakeFallback, bakeSize, quantizeCursorAngle } from './bake';
import type { BakeOptions } from './bake';
import { GLYPHS, MARKS } from './glyphs';
import type { CursorGlyphName, CursorGlyphSelection, CursorMarkName, SlottedCursorGlyphName } from './glyphs';
import { getOwn } from '@weasel-js/registry';
import { markedGlyph } from './mark';
import type { CursorGlyph, CursorMark } from './types';

/** How many baked cursors {@link cursorFor} keeps; past it, the least recently used is dropped. */
export const CURSOR_BAKE_CACHE_LIMIT = 512;

const cache = new Map<string, string>();
const composed = new Map<string, CursorGlyph>();

/** What {@link cursorGlyph} sets in the glyph `Name`: by default, one that can carry a mark. */
export interface CursorGlyphOptions<Name extends CursorGlyphName = SlottedCursorGlyphName> {
  /** A mark set in the glyph's slot: what the tool does, as `mark: 'rect'` on a crosshair. */
  readonly mark?: ([Name] extends [SlottedCursorGlyphName] ? CursorMarkName : never) | undefined;
}

/**
 * A named glyph, carrying a named mark in its slot when `mark` is given, memoized. Throws for a name the set lacks,
 * and for a mark on a glyph with no slot.
 */
export function cursorGlyph<Name extends CursorGlyphName>(name: Name, opts?: CursorGlyphOptions<NoInfer<Name>>): CursorGlyph;
export function cursorGlyph(name: CursorGlyphName, opts: { mark?: CursorMarkName | undefined } = {}): CursorGlyph {
  return namedGlyph(name, opts.mark);
}

function namedGlyph(name: CursorGlyphName, mark: CursorMarkName | undefined): CursorGlyph {
  // Widened deliberately: the key types say these are always defined, but the
  // guard is what makes a bad name from untyped JS throw instead of baking
  // `undefined` into a cursor string that silently does nothing.
  const glyph = getOwn(GLYPHS as Record<string, CursorGlyph>, name);
  if (glyph === undefined) throw new Error(`unknown cursor glyph: ${String(name)}`);
  if (mark === undefined) return glyph;
  const key = `${name}+${mark}`;
  const hit = composed.get(key);
  if (hit) return hit;
  const m = getOwn(MARKS as Record<string, CursorMark>, mark);
  if (m === undefined) throw new Error(`unknown cursor mark: ${String(mark)}`);
  if (!glyph.mark) throw new Error(`cursor glyph ${name} has no slot for a mark`);
  const out = markedGlyph(glyph, m);
  composed.set(key, out);
  return out;
}

/** One cursor a tool can ask for: a glyph, and the mark it carries if any. `key` names it as `glyph+mark`. */
export type CursorVariant = CursorGlyphSelection & { readonly key: string };

/** Every cursor a tool can ask for: each glyph alone, then each glyph that has a slot with each mark. */
export function cursorVariants(): readonly CursorVariant[] {
  const names = Object.keys(GLYPHS) as CursorGlyphName[];
  const marks = Object.keys(MARKS) as CursorMarkName[];
  return [
    ...names.map((glyph) => ({ key: glyph, glyph })),
    ...names
      .filter((glyph): glyph is SlottedCursorGlyphName => 'mark' in getOwn(GLYPHS, glyph)!)
      .flatMap((glyph) => marks.map((mark) => ({ key: `${glyph}+${mark}`, glyph, mark }))),
  ];
}

/** What {@link cursorFor} bakes for the glyph `Name`, by default one that can carry a mark: {@link BakeOptions}, and
 *  that mark. For a glyph with no slot, name it or use {@link BakeOptions}. */
export type CursorForOptions<Name extends CursorGlyphName = SlottedCursorGlyphName> = BakeOptions & CursorGlyphOptions<Name>;

/**
 * The baked cursor string for a named glyph, memoized: the most recent {@link CURSOR_BAKE_CACHE_LIMIT} glyph, mark,
 * size, angle step and fallback combinations are kept, so a size that follows a continuous value stays bounded.
 */
export function cursorFor<Name extends CursorGlyphName>(name: Name, opts?: CursorForOptions<NoInfer<Name>>): string;
export function cursorFor(name: CursorGlyphName, opts: BakeOptions & { mark?: CursorMarkName | undefined } = {}): string {
  // Before the cache, or a name like `pen+add` would find a marked pen's key and skip the check.
  const glyph = namedGlyph(name, opts.mark);
  const size = bakeSize(opts.size);
  const fallback = bakeFallback(opts.fallback);
  // The step index, not the raw angle: the hover pump feeds a continuously
  // varying selection rotation, so a raw-angle key would never hit.
  const step = quantizeCursorAngle(opts.angle ?? 0);
  const key = `${name}${opts.mark === undefined ? '' : `+${opts.mark}`}|${size}|${step}|${fallback}`;
  const hit = cache.get(key);
  if (hit !== undefined) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const css = bakeCursor(glyph, { size, fallback, angle: opts.angle ?? 0 });
  cache.set(key, css);
  if (cache.size > CURSOR_BAKE_CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  return css;
}

/**
 * A run's shaping, laid over its code points.
 *
 * Layout keeps one entry per code point, which carets, wrapping and bidi all
 * index. A shaper answers in clusters instead, any number of glyphs for any
 * number of code points: so the code point opening a cluster draws all of its
 * glyphs, set from that one pen. A cluster spanning several grapheme clusters
 * (a ligature of two letters) splits its advance evenly across them, so a
 * caret can stop inside it; each grapheme's first code point takes a share and
 * the rest take none. Right to left the opening code point is drawn rightmost,
 * so its glyphs shift left by the other shares to land where the shaper put
 * them.
 */
import type { ResolveResult } from '@weasel-js/font';
import type { ResolvedRun } from '../runs/resolveRuns';
import type { ShapedCluster, ShapedGlyph, TextShaper } from './shaperSeam';
import { shapingFace } from './shaperRegistry';
import { joiningContext } from '../joiningRuns';
import { graphemeEnds } from '../measure/graphemes';

/** What one code point of a shaped run takes. */
export interface ShapedSlot {
  /** Null where the shaping kept the code point's own glyph at the pen, which
   *  an atlas draws as it would unshaped text, moving the pen by `advance`. */
  cluster: ShapedCluster | null;
  /** Ems, the shaping's kerning included. */
  advance: number;
}

/** What a code point inside a cluster another one draws holds. */
const NOTHING_DRAWN: ShapedCluster = Object.freeze({ d: null, key: '', glyphs: Object.freeze([]), rtl: false, text: '' });

/** A code point inside a cluster another one draws, opening no grapheme. */
const COVERED: ShapedSlot = Object.freeze({ cluster: NOTHING_DRAWN, advance: 0 });

/** Slots by UTF-16 offset in the run's text: set at every code point a shaped
 *  cluster covers, absent where the face has no glyph and the code point is left to be found on its own. */
export type ShapedRun = readonly (ShapedSlot | undefined)[];

/** One shaping's slots, for as long as the shaper holds the shaping: on an outline face, and on
 *  an atlas face, which draws a cluster that is its code point's own glyph itself. */
type CachedSlots = ShapedRun & {
  text: string;
  shaper: TextShaper;
  face: ArrayBuffer;
};

const slotsOf = new WeakMap<readonly ShapedGlyph[], CachedSlots>();
const atlasSlotsOf = new WeakMap<readonly ShapedGlyph[], CachedSlots>();

const shaperIDs = new WeakMap<TextShaper, number>();
let lastShaperID = 0;

function shaperID(shaper: TextShaper): number {
  const held = shaperIDs.get(shaper);
  if (held !== undefined) return held;
  const id = ++lastShaperID;
  shaperIDs.set(shaper, id);
  return id;
}

const fmt = (v: number): string => String(Math.round(v * 1e5) / 1e5);

/**
 * The shaping of `runs[index]` by `shaper` in the face `resolved` landed on, or null when
 * it is not shaped: no shaper, or a face with no bytes a shaper reads. It is
 * shaped on its own, so no cluster holds two runs' paints, with the letters it
 * joins in the runs around it as context.
 *
 * A cluster holding `.notdef` is left out, so its code points go to the
 * fallback ladder as unshaped text does rather than drawing the face's box.
 * On an atlas or canvas face, a cluster of one code point drawn as that code
 * point's own glyph where the pen is keeps only the advance the shaper gave it.
 */
export function shapeRun(
  runs: readonly ResolvedRun[], index: number, resolved: ResolveResult, shaper: TextShaper | null,
): ShapedRun | null {
  if (shaper === null) return null;
  const embedding = shapingFace(resolved);
  if (embedding === null) return null;
  const face = embedding.sfnt;
  const run = runs[index];
  const glyphs = shaper.shape(face, run.text, run.fontFeatures, run.lang, joiningContext(runs, index));
  const cache = resolved.source === 'outline' ? slotsOf : atlasSlotsOf;
  const held = cache.get(glyphs);
  if (held?.text === run.text && held.shaper === shaper && held.face === face) return held;
  const plain = resolved.source === 'outline' ? null : (cp: number) => embedding.glyphIndexOf(cp);
  const slots = slotsFor(shaper, face, run.text, glyphs, plain) as CachedSlots;
  slots.text = run.text;
  slots.shaper = shaper;
  slots.face = face;
  cache.set(glyphs, slots);
  return slots;
}

function slotsFor(
  shaper: TextShaper, face: ArrayBuffer, text: string, glyphs: readonly ShapedGlyph[],
  plain: ((cp: number) => number | null) | null,
): ShapedRun {
  const slots: (ShapedSlot | undefined)[] = new Array(text.length);
  const ends = graphemeEnds(text);
  const keyPrefix = String(shaperID(shaper));
  let g = 0;
  let i = 0;
  while (i < glyphs.length) {
    const start = glyphs[i].cluster;
    let j = i;
    while (j < glyphs.length && glyphs[j].cluster === start) j++;
    const end = j < glyphs.length ? glyphs[j].cluster : text.length;
    // The graphemes opening inside the cluster, past its own first code point.
    while (g < ends.length && ends[g] <= start) g++;
    let inner = 0;
    for (let k = g; k < ends.length && ends[k] < end; k++) inner++;
    if (plain && isPlain(glyphs[i], j - i, text, start, end, plain)) {
      slots[start] = { cluster: null, advance: glyphs[i].advance };
    } else if (!holdsNotdef(glyphs, i, j)) {
      const total = advanceOf(glyphs, i, j);
      const share = total / (inner + 1);
      const shift = glyphs[i].rtl ? share - total : 0;
      slots[start] = clusterSlot(shaper, face, glyphs, i, j, text.slice(start, end), shift, share, keyPrefix);
      const opens = share === 0 ? COVERED : { cluster: NOTHING_DRAWN, advance: share };
      for (let at = start + 1, k = g; at < end; at++) {
        const opening = k < ends.length && ends[k] === at;
        if (opening) k++;
        slots[at] = opening ? opens : COVERED;
      }
    }
    i = j;
  }
  return slots;
}

/** Whether a cluster of `count` glyphs from `first`, over `text[start, end)`, is one code point
 *  drawn as its own glyph at the pen. */
function isPlain(
  first: ShapedGlyph, count: number, text: string, start: number, end: number, plain: (cp: number) => number | null,
): boolean {
  if (count !== 1 || first.dx !== 0 || first.dy !== 0) return false;
  const cp = text.codePointAt(start)!;
  return end - start === (cp > 0xffff ? 2 : 1) && plain(cp) === first.gid;
}

function advanceOf(glyphs: readonly ShapedGlyph[], from: number, to: number): number {
  let sum = 0;
  for (let k = from; k < to; k++) sum += glyphs[k].advance;
  return sum;
}

function holdsNotdef(glyphs: readonly ShapedGlyph[], from: number, to: number): boolean {
  for (let k = from; k < to; k++) if (glyphs[k].gid === 0) return true;
  return false;
}

/** Glyphs `[from, to)`, one cluster, set from one pen moved by `shift` ems,
 *  its opening code point taking `advance` of the cluster's width. */
function clusterSlot(
  shaper: TextShaper, face: ArrayBuffer, glyphs: readonly ShapedGlyph[], from: number, to: number, text: string,
  shift: number, advance: number, keyPrefix: string,
): ShapedSlot {
  const placed: ShapedCluster['glyphs'][number][] = [];
  let pen = shift;
  let d = '';
  let key = keyPrefix;
  for (let k = from; k < to; k++) {
    const g = glyphs[k];
    const x = pen + g.dx, y = g.dy;
    placed.push({ gid: g.gid, x, y, advance: g.advance });
    d += shaper.glyphD(face, g.gid, x, y) ?? '';
    key += `${k === from ? ':' : ';'}${g.gid}${x === 0 && y === 0 ? '' : `@${fmt(x)},${fmt(y)}`}`;
    pen += g.advance;
  }
  return { cluster: { d: d.length > 0 ? d : null, key, glyphs: placed, rtl: glyphs[from].rtl, text }, advance };
}

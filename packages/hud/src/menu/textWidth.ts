import { cachedFontVariant, faceGeneration, glyphMetricsOf, isDefaultIgnorable } from '@weasel-js/font';
import {
  DEFAULT_TEXT_FILL, DEFAULT_TEXT_STYLE, cachedLayoutRuns, paragraphDirection, resolveRuns, resolveTextStyleInto,
  textEngineGeneration, type LaidOutRuns, type LayoutRunsOptions, type ResolvedTextStyle,
} from '@weasel-js/text';
import { clusterStops } from './segments';

/** Where one code point of a laid-out line sits: the left edge of the room it takes and that room's width, from
 *  the line's left end, and whether it reads right to left. */
export interface TextCell { readonly x: number; readonly width: number; readonly rtl: boolean }

/** Text as the text command lays it out on one line: its width, white space at either end included, whether its
 *  paragraph reads right to left, and a {@link TextCell} for each of its code points, in logical order. */
export interface TextLine {
  readonly width: number;
  readonly rtl: boolean;
  readonly cells: readonly TextCell[];
}

/** A face's slant, as CSS `font-style` names it. */
export type TextFaceStyle = 'normal' | 'italic';

/** How the hud lays out a run of text at `fontSize` in `fontFamily`, `weight` (400 when not given), and `style`
 *  (`'normal'` when not given). */
export type TextMeasure = (text: string, fontSize: number, fontFamily: string, weight?: number, style?: TextFaceStyle) => TextLine;

const STYLE: ResolvedTextStyle = { ...DEFAULT_TEXT_STYLE };
const OPTS: LayoutRunsOptions = { maxWidth: Infinity, lineHeight: 1, align: 'left' };

/** `text` laid out as the renderer lays it out, by the registered bidi engine and shaper, drawing what its face
 *  lacks from the fallback faces; null before the face loads. Read it before the next call into the text caches. */
function laidOut(text: string, fontSize: number, fontFamily: string, weight: number, style: TextFaceStyle): LaidOutRuns | null {
  if (!glyphMetricsOf(cachedFontVariant(fontFamily, weight, style))) return null;
  resolveTextStyleInto(STYLE, { fontFamily, fontSize, fontWeight: weight, fontStyle: style }, { fill: DEFAULT_TEXT_FILL });
  return cachedLayoutRuns(resolveRuns([{ text }], STYLE), OPTS, 'read');
}

/** `text` with each code point a renderer draws counted alike, for a face not loaded yet. */
function estimatedLine(text: string, fontSize: number): TextLine {
  const cells: TextCell[] = [];
  let x = 0;
  for (const ch of text) {
    const width = isDefaultIgnorable(ch.codePointAt(0)!) ? 0 : fontSize * 0.55;
    cells.push({ x, width, rtl: false });
    x += width;
  }
  return { width: x, rtl: false, cells };
}

/** A width for `text` with no face to measure it in. */
export function estimateWidth(text: string, fontSize: number): number {
  return estimatedLine(text, fontSize).width;
}

/** Width of `text` at `fontSize` in `fontFamily`, `weight`, and `style`, as the text command lays it out: shaped by
 *  the registered shaper, with what the face lacks drawn from the fallback faces. A face not loaded yet gives an
 *  estimate; `faceGeneration` moves when it lands. */
export function textWidth(text: string, fontSize: number, fontFamily: string, weight = 400, style: TextFaceStyle = 'normal'): number {
  const key = keyOf(text, fontSize, fontFamily, weight, style);
  const hit = keptAt(key);
  if (hit !== undefined) return hit.width;
  const laid = laidOut(text, fontSize, fontFamily, weight, style);
  let width = 0;
  if (laid === null) width = estimateWidth(text, fontSize);
  else for (const l of laid.lines) width = Math.max(width, l.x1 - l.x0);
  keep(key, { width });
  return width;
}

/** `text` at `fontSize` in `fontFamily`, `weight`, and `style` as the text command lays it out ({@link textWidth}), with
 *  where each code point landed: what a caret, a selection, or a click in drawn text is placed by. A code point
 *  the layout gives no room (a line break) sits at the end of the one before it. */
export const textLine: TextMeasure = (text, fontSize, fontFamily, weight = 400, style = 'normal') => {
  const key = keyOf(text, fontSize, fontFamily, weight, style);
  const hit = keptAt(key)?.line;
  if (hit !== undefined) return hit;
  const line = layLine(text, fontSize, fontFamily, weight, style);
  keep(key, { width: line.width, line });
  return line;
};

/** How many runs of text the hud keeps measured: every label of a large menu, with the prefixes `ellipsize` tries.
 *  Its own store, since the layout cache's structural tier is shared with all other text and holds far fewer, so a
 *  menu redrawn lays out none of its text again. */
const KEPT = 1024;
/** A run measured: its width, the line when one was asked for, and whether it was read since it last came up for
 *  eviction. */
interface Measured { width: number; line?: TextLine; read: boolean }
/** What was measured under {@link keptUnder}, oldest first. */
const kept = new Map<string, Measured>();
const keptUnder = { faces: -1, engines: -1 };

const keyOf = (text: string, fontSize: number, fontFamily: string, weight: number, style: TextFaceStyle) =>
  `${weight}\u0000${style}\u0000${fontSize}\u0000${fontFamily}\u0000${text}`;

/** What is kept at `key`, marked read; nothing once a face, the shaper, or the bidi engine has changed. */
function keptAt(key: string): Measured | undefined {
  const faces = faceGeneration(), engines = textEngineGeneration();
  if (keptUnder.faces !== faces || keptUnder.engines !== engines) {
    kept.clear();
    keptUnder.faces = faces;
    keptUnder.engines = engines;
    return undefined;
  }
  const hit = kept.get(key);
  if (hit !== undefined) hit.read = true;
  return hit;
}

/** Keep `measured` at `key`, making room by the second-chance rule: the oldest entry goes, unless it was read since
 *  it last came up, when it moves to the back unread and the next oldest comes up. */
function keep(key: string, measured: Omit<Measured, 'read'>): void {
  kept.delete(key);
  for (const [k, e] of kept) {
    if (kept.size < KEPT) break;
    kept.delete(k);
    if (e.read) { e.read = false; kept.set(k, e); }
  }
  kept.set(key, { ...measured, read: false });
}

/** {@link textLine}, laid out afresh. */
function layLine(text: string, fontSize: number, fontFamily: string, weight: number, style: TextFaceStyle): TextLine {
  const laid = laidOut(text, fontSize, fontFamily, weight, style);
  if (laid === null) return estimatedLine(text, fontSize);
  // The code point each UTF-16 offset falls in.
  const cpAt = new Array<number>(text.length);
  let n = 0;
  for (let u = 0; u < text.length; n++) {
    const wide = text.codePointAt(u)! > 0xffff;
    cpAt[u] = n;
    if (wide) cpAt[u + 1] = n;
    u += wide ? 2 : 1;
  }
  const cells = new Array<TextCell | undefined>(n);
  let width = 0;
  for (const l of laid.lines) {
    width = Math.max(width, l.x1 - l.x0);
    for (const c of l.cells) {
      const k = cpAt[c.srcIndex]!;
      cells[k] ??= { x: c.x - l.x0, width: c.advance, rtl: c.level % 2 === 1 };
    }
  }
  for (let k = 0; k < n; k++) {
    if (cells[k] !== undefined) continue;
    const p = cells[k - 1];
    cells[k] = p === undefined ? { x: 0, width: 0, rtl: false } : { x: p.rtl ? p.x : p.x + p.width, width: 0, rtl: p.rtl };
  }
  return { width, rtl: paragraphDirection(text) === 'rtl', cells: cells as TextCell[] };
}

const ELLIPSIS = '…';

/** `text` held to one line of `maxWidth` px at `fontSize` in `fontFamily`, as CSS `text-overflow: ellipsis` holds a
 *  label: whole when it fits, else cut at a grapheme cluster and ended with `…`, and empty when not even `…` fits. */
export function ellipsize(text: string, maxWidth: number, fontSize: number, fontFamily: string, measure: TextMeasure = textLine): string {
  const line = measure(text, fontSize, fontFamily);
  if (line.width <= maxWidth) return text;
  if (!(measure(ELLIPSIS, fontSize, fontFamily).width <= maxWidth)) return '';
  // The longest prefix, in whole clusters, that fits with the ellipsis after it. Kerning or shaping against the
  // ellipsis moves a prefix by less than the ellipsis is wide, so a prefix wider than `maxWidth` alone cannot fit,
  // and each one narrower is laid out with its ellipsis, longest first: kerning can let a longer prefix fit where a
  // shorter one does not.
  const chars = Array.from(text);
  const stops = clusterStops(text);
  const before = [0];
  for (const c of line.cells) before.push(before[before.length - 1]! + c.width);
  for (let k = stops.length - 2; k > 0; k--) {
    if (before[stops[k]!]! > maxWidth) continue;
    const cut = chars.slice(0, stops[k]).join('').trimEnd() + ELLIPSIS;
    if (measure(cut, fontSize, fontFamily).width <= maxWidth) return cut;
  }
  return ELLIPSIS;
}

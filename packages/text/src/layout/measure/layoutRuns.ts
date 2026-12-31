/**
 * Runs-aware text layout: wraps `ResolvedRun[]` into lines and places every
 * glyph on them. What to draw for the result — which glyphs share a draw,
 * which tier paints each, where the decoration rules go — is `paintRuns`'.
 * Nothing here reads a run's paint, so recoloring text never lays it out again.
 *
 * A run's `letterSpacing` (world units, so it does not scale with `fontSize`)
 * is added to the advance *after* every grapheme cluster of that run,
 * including the last one on a line — the CSS `letter-spacing` rule. Trailing
 * tracking therefore widens the measured line width and counts toward
 * wrapping. Spaces are tracked like any other character; a newline is not.
 *
 * Word wrap is applied when `maxWidth` is finite, at UAX #14 break
 * opportunities. Forced line breaks are emitted at UAX #14's hard breaks, none
 * of which lays out a cell. Every run on a line shares one baseline, sunk to
 * clear whichever run reaches highest above it, and the line reaches down to
 * clear whichever reaches lowest below it: `fontSize * lineHeight` tall when
 * the line holds one face. A face that states its ascent
 * and descent sits in its line the way CSS sets it — half the leading above the
 * ascent, negative when the face is taller than the line, so its glyphs overflow
 * the box rather than growing it. A run a relative size shrank
 * measures at its `strutSize` for both.
 *
 * `ResolvedRun.baselineShift` displaces a run off that shared baseline. The
 * shift moves the run's glyphs and its own decoration rules together, and does
 * not feed back into the line's baseline or its height.
 *
 * Every coordinate out of here is measured from the text's own top-left: the
 * caller translates. That is what lets a text node be dragged without
 * re-laying out.
 */

import type { BmFont, BmFontChar, GlyphMetrics, ResolveResult } from '@weasel-js/font';
import type { ResolvedRun } from '../../runs/resolveRuns';
import { resolveAlign } from '../../textStyle';
import { analyzeParagraphs, isParagraphSeparator, orderLine, type AnalyzedParagraphs } from '../bidi/bidiLines';
import { dropPartedKerning, settleLineKerning } from '../bidi/bidiKerning';
import { directionOfLevel, warnRtlWithoutEngine } from '../bidi/bidiRegistry';
import { warnShapingWithoutEngine } from '../shaping/shaperRegistry';
import { LayoutColumns } from '../caching/layoutColumns';
import { measureRuns, type Entry } from './layoutEntries';
import type { LangAt } from '../lineBreak/wordBreaks';
import { mirrorEntries } from '../bidi/mirrorEntries';
import {
  breakLines, giveLines, placeLine, takeLines, LAYOUT_SCRATCH_MAX, type BrokenLines, type Line, type LineOptions,
} from './layoutLines';
import { resolveLayoutOpts, type LayoutRunsOptions, type ResolvedLayoutOptions } from './layoutOpts';
import { rejoinSplitPairs } from '../../runs/codePointCuts';
import type { BidiEngine } from '../bidi/bidiSeam';
import type { ShapedCluster } from '../shaping/shaperSeam';

/**
 * One advance cell: a single code point's slot on a line.
 *
 * A cell spans its code point *plus* the kerning that precedes the glyph to
 * its right, so a caret snapped to the midpoint between two `x`s lands where the glyphs
 * were actually painted rather than where an unkerned re-measure would put it.
 */
export interface LaidOutCell {
  /** UTF-16 offset of this code point in the runs' concatenated source text.
   *  Under a length-changing `textTransform` it is the offset of the source
   *  character this one was mapped from, so neighbors can share it — both
   *  `S` cells of an uppercased `ß` do. */
  srcIndex: number;
  /** One past that source character — `srcIndex + 2` for an astral one. */
  srcEnd: number;
  /** The code point drawn: a soft hyphen closing a line the wrap ended there
   *  is the hyphen it draws, U+2010 or U+002D. */
  cp: number;
  /** Left edge of the cell, post-alignment, origin-relative.
   *
   *  **Not monotonic across `cells`** once a bidi engine reorders a line: cells
   *  stay in logical order and their x values do not. Sort on `x` for visual
   *  order; never assume `cells[i + 1].x` is this cell's right edge. */
  x: number;
  /** Width of the cell: its glyph's advance, plus its run's tracking when it
   *  closes a grapheme cluster, plus a justified gap's share of the slack,
   *  plus the kerning before the glyph to its right. A cell ends at its right
   *  neighbor's `x`, except across a combining mark that takes no room: the
   *  mark keeps 0 and the glyph it sits on takes the kerning. */
  advance: number;
  /** Resolved bidi embedding level — even reads left-to-right. 0 with no
   *  engine, which is the same as saying the text was laid out logically. */
  level: number;
  /**
   * Whether this code point can put ink on the page. False for a space and
   * for a code point no tier could serve — each of which still holds its
   * slot. A zero-advance combining mark is `true`: it inks without advancing.
   * An emoji drawn as one color glyph inks from its cluster's closing code
   * point, which holds the whole advance; the ones before it are `false`.
   *
   * A property of the character and the face, not of this call: it does not
   * change when a dynamic bake lands or the outline threshold is crossed. A
   * blank-but-servable glyph (NBSP in a face that has one) reports `true`;
   * read the quad or outline geometry for exact ink extents.
   */
  drawsInk: boolean;
  /**
   * Whether this code point closes a grapheme cluster. A caret stops only
   * after a cell that does: never between a letter and its combining mark,
   * inside a joined emoji, or before a variation selector.
   */
  clusterEnd: boolean;
}

/**
 * One code point where the pen put it, with what a painter needs to draw it:
 * the tier that serves it and its record there. Carries no paint.
 */
export interface PlacedGlyph {
  /** Index of its run in the runs laid out. */
  run: number;
  /** Index in its line's `cells` of the code point it draws. */
  cell: number;
  cp: number;
  /** The glyph's own size, which small caps sets below its run's. */
  fontSize: number;
  /** The tier serving the glyph, which is not its run's own when the code
   *  point escalated to the dynamic tier, and that tier's metrics. */
  resolved: ResolveResult;
  metrics: GlyphMetrics;
  /** The atlas to sample and the glyph's record in it. Both null on the
   *  outline tier and for a slot with nothing to draw. A dynamic glyph's
   *  record gains its atlas rect in place when its bake lands. */
  font: BmFont | null;
  glyph: BmFontChar | null;
  /** What it draws when a shaper shaped its run: its cluster's glyphs, set
   *  from this pen, in place of the glyph its code point maps to. Null or
   *  absent when its run was not shaped. */
  shaped?: ShapedCluster | null;
  /** Pen position: the left edge of the glyph's slot. */
  x: number;
  /** Its line's baseline, raised by its run's `baselineShift`. */
  baselineY: number;
  /** The glyph's own advance. */
  advance: number;
  /** How far the pen moved past it: `advance`, its run's tracking, a
   *  justified gap's share of the slack, and the kerning before the next glyph
   *  along the line. */
  step: number;
  /** Degrees its run turns each glyph, clockwise about `(x, baselineY)`, its
   *  pen on the baseline. 0, or absent on a glyph built by hand, is upright.
   *  The turn moves no pen: the glyphs after it sit where they would. */
  rotate?: number;
}

/**
 * One laid-out line's box.
 *
 * `[x0, x1]` is the line's own advance width *after* alignment — not the
 * wrap box — so a short centered line reports the span it actually occupies.
 * `[y0, y1]` is the full line box: `y0` is the pen's line top, and the box is
 * as tall as its tallest run's `lineHeight` times that run's size, or the
 * larger size a shrunken run inherited. Ink can escape it vertically; this is
 * the typographic box, not an ink bounding box.
 *
 * Emitted for every line including empty ones, so indices line up with the
 * wrap. An empty line has `x0 === x1`.
 */
export interface LaidOutLineBox {
  x0: number; y0: number; x1: number; y1: number;
  /** The line's baseline, for callers placing carets or rules against it. */
  baselineY: number;
  /**
   * One cell per code point on this line, in logical order. Every code point
   * the line covers has exactly one, drawn or not; only a newline has none,
   * since it separates cells rather than being one. The code points are the
   * drawn ones, after `textTransform`, so an uppercased `ß` has two cells.
   *
   * A caret stop is a cell's `x`, and the stop closing the line is `x1` /
   * `srcEnd` — there is one more stop than cell, except that cells sharing a
   * source span have no stop between them.
   */
  cells: LaidOutCell[];
  /** The same code points as placed glyphs, in visual order, left to right. */
  glyphs: PlacedGlyph[];
  /**
   * Source offset just past this line's last cell — the closing caret stop's
   * index, and the only source offset a blank line carries.
   */
  srcEnd: number;
  /** Whether `justify` spread this line's slack across its word gaps — never
   *  for a line closing its paragraph, or one with no gap or no slack. */
  justified: boolean;
}

/** What {@link layoutRuns} returns. Every coordinate is relative to the text's own top-left. */
export interface LaidOutRuns {
  /** Per-line boxes in layout order: where the text actually sits inside its
   *  wrap box. */
  lines: LaidOutLineBox[];
  /** The text's box. `width` is the widest line measured to the farthest
   *  its non-space cells reach — a trailing space hangs past the aligned edge,
   *  so a block wrapped at `maxWidth` never reports wider than it, and a box
   *  this wide wraps no line. `height` is the
   *  line boxes stacked. Not an ink box: a decoration rule, or a run shifted
   *  off the baseline, can fall outside it. */
  bounds: { width: number; height: number };
}

/** What one layout under way measures into and reads back: none of it outlives that layout. */
interface LayoutScratch {
  /** The options, read into locals before anything else runs. */
  readonly opts: ResolvedLayoutOptions;
  /** The entries measured into, the list holding them, and their code points. */
  readonly pool: Entry[];
  readonly entries: Entry[];
  readonly cps: number[];
  /** The runs laid out, which the lines' languages are read from. */
  runs: readonly ResolvedRun[];
  /** The options its lines read, set once measuring is done. */
  readonly lineOpts: LineOptions;
  /** Whether the code point at `i` ends a paragraph. */
  readonly paragraphBreakAt: (i: number) => boolean;
}

const NO_RUNS: readonly ResolvedRun[] = [];

// The closures read the scratch and are built with it: one that captured
// `layoutRuns`' locals made every call allocate the scope they live in.
function layoutScratch(): LayoutScratch {
  const langAt: LangAt = (k) => s.runs[s.entries[k].run]?.lang;
  const s: LayoutScratch = {
    opts: resolveLayoutOpts({ maxWidth: 0, lineHeight: 0, align: 'left' }),
    pool: [], entries: [], cps: [], runs: NO_RUNS,
    lineOpts: { maxWidth: 0.5, alignWidth: 0.5, lineHeight: 0.5, justify: false, langAt },
    paragraphBreakAt: (i) => isParagraphSeparator(s.cps[i]),
  };
  return s;
}

/** The outermost layout's scratch, kept for the next. A layout an engine
 *  starts from inside another finds it taken and builds its own. */
const SCRATCH = layoutScratch();
let scratchTaken = false;

function takeScratch(): LayoutScratch {
  if (scratchTaken) return layoutScratch();
  scratchTaken = true;
  return SCRATCH;
}

function giveScratch(s: LayoutScratch): void {
  if (s !== SCRATCH) return;
  scratchTaken = false;
  s.runs = NO_RUNS;
  if (s.entries.length <= LAYOUT_SCRATCH_MAX) return;
  s.entries.length = 0;
  s.cps.length = 0;
}

function mirrorLine(
  bidi: BidiEngine, entries: readonly Entry[], levels: readonly number[], runs: readonly ResolvedRun[],
): Entry[] {
  return mirrorEntries(entries, levels, (cp) => bidi.mirror(cp), runs);
}

/** The base level of the first line from `from` on that holds text: what the
 *  blank lines opening a text read as. */
function firstBaseLevel(paragraphs: AnalyzedParagraphs, lines: readonly Line[], from: number): number {
  for (let i = from; i < lines.length; i++) if (lines[i].entries.length > 0) return paragraphs.baseLevel(lines[i].start);
  return 0;
}

/**
 * Lay out `authored` into lines of placed glyphs. Wrapping, baselines and
 * tracking follow the rules in this file's module doc. A surrogate pair two
 * runs split is set as one character, in the style of the run holding its
 * high surrogate.
 */
export function layoutRuns(
  authored: readonly ResolvedRun[],
  opts: LayoutRunsOptions,
): LaidOutRuns {
  const runs = rejoinSplitPairs(authored);
  const scratch = takeScratch();
  const broken = takeLines();
  try {
    return layOut(runs, opts, scratch, broken);
  } finally {
    giveLines(broken, scratch.entries.length > LAYOUT_SCRATCH_MAX);
    giveScratch(scratch);
  }
}

function layOut(
  runs: readonly ResolvedRun[], opts: LayoutRunsOptions, scratch: LayoutScratch, into: BrokenLines,
): LaidOutRuns {
  const {
    maxWidth, alignWidth, lineHeight, align, justify, bidi, shaper, direction, tabSize,
  } = resolveLayoutOpts(opts, scratch.opts);
  const entries = measureRuns(runs, tabSize, scratch.pool, scratch.entries, shaper);
  const { cps } = scratch;
  cps.length = entries.length;
  for (let k = 0; k < entries.length; k++) cps[k] = entries[k].cp;
  // Each paragraph is analyzed once; each line then asks for its own range,
  // because L1 resets trailing whitespace against a line's end.
  const paragraphs = bidi
    ? analyzeParagraphs(bidi, cps, scratch.paragraphBreakAt, direction)
    : null;
  if (paragraphs !== null) dropPartedKerning(entries, paragraphs, direction);
  if (!bidi) warnRtlWithoutEngine(cps);
  if (!shaper) warnShapingWithoutEngine(cps);

  const { lineOpts } = scratch;
  lineOpts.maxWidth = maxWidth; lineOpts.alignWidth = alignWidth;
  lineOpts.lineHeight = lineHeight; lineOpts.justify = justify;
  scratch.runs = runs;
  const broken = breakLines(entries, cps, lineOpts, into);
  let size = 0;
  for (let i = 0; i < broken.length; i++) size += broken[i].entries.length;
  const cols = broken.length > 0 ? LayoutColumns.take(size) : null;
  const lines: LaidOutLineBox[] = cols !== null ? cols.boxes : [];
  let y = 0;
  let width = 0;
  let start = 0;
  // A blank line has no text to take a direction from, so it reads as the text before it.
  let level = -1;
  for (let i = 0; i < broken.length; i++) {
    const line = broken[i];
    const order = orderLine(paragraphs, line.start, line.entries.length);
    if (paragraphs !== null) settleLineKerning(line, order);
    // L4, done per line rather than during analysis: the same code point
    // mirrors in one run and not in another, and the level is known only now.
    if (bidi) line.entries = mirrorLine(bidi, line.entries, order.levels, runs);
    if (paragraphs !== null && line.entries.length > 0) level = paragraphs.baseLevel(line.start);
    else if (paragraphs !== null && level < 0) level = firstBaseLevel(paragraphs, broken, i);
    const reads = direction !== 'auto' ? direction : directionOfLevel(Math.max(level, 0));
    const placed = placeLine(
      line, y, order, resolveAlign(align, reads), lineOpts, cols!, start, i,
    );
    start += line.entries.length;
    width = Math.max(width, placed.inkWidth);
    y += line.height;
  }
  lines.length = broken.length;
  if (cols === null) return { lines, bounds: { width, height: y } };
  cols.bounds.width = width;
  cols.bounds.height = y;
  return (cols.laid ??= { lines, bounds: cols.bounds });
}

/** Test helper: how many entries and code points the layout scratch holds. */
export function _layoutScratchForTests(): { entries: number; cps: number } {
  return { entries: SCRATCH.entries.length, cps: SCRATCH.cps.length };
}

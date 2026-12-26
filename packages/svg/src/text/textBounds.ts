/** How far live text inks, for the automatic `viewBox`: its box, its laid-out lines and glyphs, and its stroke. */
import { DEFAULT_MITER_LIMIT, resolveScreenLength, type Stroke } from '@weasel-js/paint';
import { boundsOfPath } from '@weasel-js/core';
import {
  layoutTextPose, resolveTextStyle, TextOutlinesError, textToPathsByPaint, type StyledRun, type TextPoseLayout,
} from '@weasel-js/text';
import { splitAtBreaks } from './hardBreaks';
import { usableLayout, wordStarts } from './laidLines';
import { heldOf } from './textAnchor';
import type { SvgTextNode } from '../types';

/** The lines a text node lays out into, as `SerializeOptions.textLayout` gives them. */
export type TextLayoutOf = (node: SvgTextNode) => TextPoseLayout | null | undefined;

export type Box = { minX: number; minY: number; maxX: number; maxY: number };

/**
 * A chunk of text written at one `x`: a line, or a word of a justified line. Its box, its baseline where a layout
 * placed it there, and what its width is made of, so it can be grown as SVG grows it.
 */
export interface InkLine extends Box {
  /** How many glyphs it sets. */
  glyphs: number;
  /** How many of those take the node's own letter spacing, rather than a run's. */
  tracked: number;
  /** How many of those are spaces, which word spacing widens. */
  spaces: number;
  /** Which point of it, from its left edge at 0 to its right at 1, its `x` anchors, so it stays put as it grows. */
  held: number;
  baseline?: number;
}

/** What live text inks: `box` in its unturned frame, and how far its `{ px }` strokes reach past it in root units. */
export interface TextInk {
  box: Box;
  /** Each line as laid out, less its strokes. */
  lines: InkLine[];
  /** The farthest a glyph inks past its line's box. */
  overhang: number;
  /** How far `box` was grown for its user-unit strokes. */
  reach: number;
  /** A non-scaling stroke reaches as far under any transform, so it grows the box after its frame maps it. */
  pxReach: number;
}

/**
 * `node`'s box in its unturned frame, taking in its lines and glyphs as `textXml` writes them: where `layoutOf` lays
 * them out when it gives a usable layout, else unwrapped from the box top, each line a step of the node's own line
 * height below the last; and grown by the farthest any of its user-unit strokes reaches past a glyph's edge, beside
 * how far its `{ px }` strokes reach, taken at one document unit per pixel, as the root draws without a `width`.
 */
export function textInkBox(node: SvgTextNode, layoutOf?: TextLayoutOf): TextInk {
  const b = { minX: node.x, minY: node.y, maxX: node.x + node.width, maxY: node.y + node.height };
  const given = usableLayout(layoutOf?.(node), node.text);
  const lines: InkLine[] = [];
  let overhang = 0;
  const heldAt = heldOf(node, given !== null);
  for (const [drawn, layout, index] of given ? [[node, given, 0] as const] : writtenLines(node)) {
    const set = chunksOf(drawn, layout, heldAt(index), given !== null);
    lines.push(...set);
    const boxed = set.reduce<Box | null>((all, line) => (all ? union(all, line) : line), null);
    if (boxed) Object.assign(b, union(b, boxed));
    const ink = glyphInk(drawn);
    if (!ink) continue;
    Object.assign(b, union(b, ink));
    if (boxed) overhang = Math.max(overhang, boxed.minX - ink.minX, boxed.minY - ink.minY, ink.maxX - boxed.maxX, ink.maxY - boxed.maxY);
  }
  let reach = 0;
  let pxReach = 0;
  const take = (stroke: Stroke | undefined): void => {
    if (typeof stroke?.width === 'object') pxReach = Math.max(pxReach, strokeReach(stroke));
    else reach = Math.max(reach, strokeReach(stroke));
  };
  take(node.stroke);
  for (const run of node.runs ?? []) take(run.stroke);
  return { box: grown(b, reach), lines, overhang, reach, pxReach };
}

/**
 * Each line of `node` holding text as `textXml` writes it with no layout, as a node of its own beside its layout:
 * unwrapped, top-aligned, and its top a step of the node's font size times line height below the last line's, where
 * a layout of the whole would pitch each line by its tallest run. A line no face measures is left out.
 */
function writtenLines(node: SvgTextNode): (readonly [SvgTextNode, TextPoseLayout, number])[] {
  const resolved = resolveTextStyle(node.style);
  const step = resolved.fontSize * resolved.lineHeight;
  const runs = node.runs && node.runs.length > 0 ? node.runs : [{ text: node.text }];
  const lines: StyledRun[][] = [[]];
  splitAtBreaks(runs.map((r) => r.text)).forEach((split, k) => {
    split.lines.forEach((text, i) => {
      if (i > 0) lines.push([]);
      lines[lines.length - 1]!.push({ ...runs[k]!, text });
    });
  });
  const out: (readonly [SvgTextNode, TextPoseLayout, number])[] = [];
  lines.forEach((line, i) => {
    const text = line.map((r) => r.text).join('');
    if (text.trim() === '') return;
    const drawn: SvgTextNode = {
      ...node, y: node.y + i * step, text, verticalAlign: 'top', style: { ...node.style, wrap: false },
      ...(node.runs && node.runs.length > 0 ? { runs: line } : {}),
    };
    const layout = usableLayout(layoutTextPose(drawn), text);
    if (layout) out.push([drawn, layout, i]);
  });
  return out;
}

/** Characters CSS widens by `word-spacing`: its word-separator characters. */
const WORD_SEPARATOR = /[ \u00a0\u1361]|\u{10100}|\u{10101}|\u{1039f}|\u{1091f}/u;

/**
 * The chunks `layout` sets `drawn` in, each holding the point `held`: a line each, and a word each of a line it
 * justified, which `laidLinesXml` writes at its own `x`; with its baseline where `laid`.
 */
function chunksOf(drawn: SvgTextNode, layout: TextPoseLayout, held: number, laid: boolean): InkLine[] {
  const text = drawn.runs && drawn.runs.length > 0 ? drawn.runs.map((r) => r.text).join('') : drawn.text;
  // Where each run with its own letter spacing starts and ends, whose glyphs the node's spacing does not reach.
  const own: [number, number][] = [];
  let at = 0;
  for (const run of drawn.runs ?? []) {
    if (run.letterSpacing !== undefined) own.push([at, at + run.text.length]);
    at += run.text.length;
  }
  const out: InkLine[] = [];
  for (const line of layout.laid.lines) {
    if (line.cells.length === 0) continue;
    const start = Math.min(...line.cells.map((c) => c.srcIndex));
    const starts = line.justified ? wordStarts(text, start, line.srcEnd) : [start];
    starts.forEach((from, k) => {
      const to = starts[k + 1] ?? line.srcEnd;
      const cells = starts.length === 1 ? line.cells : line.cells.filter((c) => c.srcIndex >= from && c.srcIndex < to);
      if (cells.length === 0) return;
      const [minX, maxX] = starts.length === 1 ? [line.x0, line.x1]
        : [Math.min(...cells.map((c) => c.x)), Math.max(...cells.map((c) => c.x + c.advance))];
      out.push({
        minX: layout.x + minX, minY: layout.y + line.y0, maxX: layout.x + maxX, maxY: layout.y + line.y1,
        glyphs: cells.length,
        tracked: cells.filter((c) => !own.some(([a, b]) => c.srcIndex >= a && c.srcIndex < b)).length,
        spaces: cells.filter((c) => WORD_SEPARATOR.test(String.fromCodePoint(text.codePointAt(c.srcIndex) ?? 0))).length,
        held, ...(laid ? { baseline: layout.y + line.baselineY } : {}),
      });
    });
  }
  return out;
}

/**
 * Where `node`'s glyphs ink in its unturned frame, which a slanted or shifted glyph can put past its line box, or
 * `null` where a face it is set in has no outlines loaded.
 */
function glyphInk(node: SvgTextNode): Box | null {
  let parts: ReturnType<typeof textToPathsByPaint>;
  try {
    parts = textToPathsByPaint(node, { x: node.x, y: node.y, width: node.width, height: node.height });
  } catch (e) {
    if (e instanceof TextOutlinesError) return null;
    throw e;
  }
  let out: Box | null = null;
  for (const part of parts) {
    const r = boundsOfPath(part.path);
    const box = { minX: r.x, minY: r.y, maxX: r.x + r.width, maxY: r.y + r.height };
    out = out ? union(out, box) : box;
  }
  return out;
}

const union = (a: Box, b: Box): Box => ({
  minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY),
});

/** `b` grown by `by` on every side. */
export function grown(b: Box, by: number): Box {
  return { minX: b.minX - by, minY: b.minY - by, maxX: b.maxX + by, maxY: b.maxY + by };
}

/** How far `stroke` paints past the glyph edge it runs along: a miter join, SVG's default, out to its limit, and
 *  a dash's square cap out to its corner, which on a diagonal edge lies past half the width along either axis. */
function strokeReach(stroke: Stroke | undefined): number {
  if (!stroke?.paint) return 0;
  const width = resolveScreenLength(stroke.width ?? 1, 1);
  const side = stroke.align === 'inner' ? 0 : stroke.align === 'outer' ? width : width / 2;
  const join = stroke.join ?? 'miter';
  const joined = join === 'miter' ? side * Math.max(1, stroke.miterLimit ?? DEFAULT_MITER_LIMIT) : side;
  const capped = stroke.cap === 'square' && (stroke.dash?.length ?? 0) > 0 ? side * Math.SQRT2 : side;
  return Math.max(joined, capped);
}

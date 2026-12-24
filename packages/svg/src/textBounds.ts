/** How far live text inks, for the automatic `viewBox`: its box, its laid-out lines and glyphs, and its stroke. */
import { DEFAULT_MITER_LIMIT, resolveScreenLength, type Stroke } from '@weasel-js/paint';
import { boundsOfPath } from '@weasel-js/core';
import {
  layoutTextPose, resolveTextStyle, TextOutlinesError, textToPathsByPaint, type StyledRun, type TextPoseLayout,
} from '@weasel-js/text';
import { splitAtBreaks } from './hardBreaks';
import { usableLayout } from './laidLines';
import type { SvgTextNode } from './types';

/** The lines a text node lays out into, as `SerializeOptions.textLayout` gives them. */
export type TextLayoutOf = (node: SvgTextNode) => TextPoseLayout | null | undefined;

export type Box = { minX: number; minY: number; maxX: number; maxY: number };

/** A line of text: its box, how many glyphs it sets, and its baseline where a layout placed it there. */
export interface InkLine extends Box { glyphs: number; baseline?: number }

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
  for (const [drawn, layout] of given ? [[node, given] as const] : writtenLines(node)) {
    const set = layout.laid.lines.filter((line) => line.cells.length > 0).map((line): InkLine => ({
      minX: layout.x + line.x0, minY: layout.y + line.y0, maxX: layout.x + line.x1, maxY: layout.y + line.y1,
      glyphs: line.cells.length, ...(given ? { baseline: layout.y + line.baselineY } : {}),
    }));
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
function writtenLines(node: SvgTextNode): (readonly [SvgTextNode, TextPoseLayout])[] {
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
  const out: (readonly [SvgTextNode, TextPoseLayout])[] = [];
  lines.forEach((line, i) => {
    const text = line.map((r) => r.text).join('');
    if (text.trim() === '') return;
    const drawn: SvgTextNode = {
      ...node, y: node.y + i * step, text, verticalAlign: 'top', style: { ...node.style, wrap: false },
      ...(node.runs && node.runs.length > 0 ? { runs: line } : {}),
    };
    const layout = usableLayout(layoutTextPose(drawn), text);
    if (layout) out.push([drawn, layout]);
  });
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

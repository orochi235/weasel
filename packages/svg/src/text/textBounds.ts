/** How far live text inks, for the automatic `viewBox`: its box, its laid-out lines and glyphs, and its stroke. */
import { DEFAULT_MITER_LIMIT, resolveScreenLength, type Stroke } from '@weasel-js/paint';
import { boundsOfPath } from '@weasel-js/core';
import {
  layoutTextPose, resolveTextStyle, separatesWords, TextOutlinesError, textToPathsByPaint, type LaidOutCell, type LaidOutLineBox, type StyledRun, type TextPoseLayout,
} from '@weasel-js/text';
import { HARD_BREAKS, splitAtBreaks } from './hardBreaks';
import { usableLayout, wordStarts } from './laidLines';
import { lerp } from '@weasel-js/geom';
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
  advances: readonly InkAdvance[];
  scalableY: readonly [number, number];
  /** Which point of it, from its left edge at 0 to its right at 1, its `x` anchors, so it stays put as it grows. */
  held: number;
  baseline?: number;
}

export interface InkAdvance {
  glyph: number;
  scales: boolean;
  letter: number;
  tracks: boolean;
  word: boolean;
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
export function textInkBox(node: SvgTextNode, layoutOf?: TextLayoutOf, resting?: TextPoseLayout | null): TextInk {
  const b = { minX: node.x, minY: node.y, maxX: node.x + node.width, maxY: node.y + node.height };
  const given = usableLayout(layoutOf?.(node), node.text);
  const lines: InkLine[] = [];
  let overhang = 0;
  const heldAt = heldOf(node, given !== null);
  const written = resting ? onRestingLines(node, resting) : given ? [[node, given, 0] as const] : writtenLines(node);
  for (const [drawn, layout, index] of written) {
    const set = chunksOf(drawn, layout, resting ? heldOf(node, true)(0) : heldAt(index), resting != null || given !== null);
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

const sourceText = (node: SvgTextNode): string => node.runs?.length ? node.runs.map((run) => run.text).join('') : node.text;

/** Ranges written at a single x, with their resting cell positions. */
function chunksIn(line: LaidOutLineBox, text: string) {
  if (line.cells.length === 0) return [];
  const start = Math.min(...line.cells.map((cell) => cell.srcIndex));
  const starts = line.justified ? wordStarts(text, start, line.srcEnd) : [start];
  return starts.flatMap((from, k) => {
    const to = starts[k + 1] ?? line.srcEnd;
    const cells = starts.length === 1 ? line.cells : line.cells.filter((cell) => cell.srcIndex >= from && cell.srcIndex < to);
    if (cells.length === 0) return [];
    const min = Math.min(...cells.map((cell) => cell.x));
    const max = Math.max(...cells.map((cell) => cell.x + cell.advance));
    return [{ from, to, cells, min, max }];
  });
}

function chunksOf(drawn: SvgTextNode, layout: TextPoseLayout, held: number, laid: boolean): InkLine[] {
  const text = sourceText(drawn);
  const style = resolveTextStyle(drawn.style);
  const runs = runRanges(drawn);
  return layout.laid.lines.flatMap((line): InkLine[] => chunksIn(line, text).map(({ cells, min, max }) => ({
    minX: layout.x + min, minY: layout.y + line.y0, maxX: layout.x + max, maxY: layout.y + line.y1,
    advances: [...cells].sort((a, b) => a.x - b.x).map((cell) => advanceOf(cell, runs, style.letterSpacing, text)),
    scalableY: scalableYOf(layout.y, line, cells, runs, style.fontSize, style.lineHeight, laid),
    held, ...(laid ? { baseline: layout.y + line.baselineY } : {}),
  })));
}

function onRestingLines(node: SvgTextNode, resting: TextPoseLayout): (readonly [SvgTextNode, TextPoseLayout, number])[] {
  const source = sourceText(node);
  const runs = runRanges(node);
  const held = heldOf(node, true)(0);
  return resting.laid.lines.flatMap((line) => chunksIn(line, source).flatMap(({ from, to, min, max, cells }) => {
    const hyphen = cells.find((cell) => source[cell.srcIndex] === '\u00ad' && cell.cp !== 0xad);
    const slice = (start: number, end: number) => hyphen && hyphen.srcIndex >= start && hyphen.srcIndex < end
      ? source.slice(start, hyphen.srcIndex) + String.fromCodePoint(hyphen.cp) + source.slice(hyphen.srcIndex + 1, end)
      : source.slice(start, end);
    const text = slice(from, to);
    const drawn: SvgTextNode = {
      ...node, text, verticalAlign: 'top', style: { ...node.style, wrap: false, align: 'left' },
      runs: node.runs?.length ? runs.filter((run) => run.start < to && run.end > from).map(({ run, start, end }) =>
        ({ ...run, text: slice(Math.max(from, start), Math.min(to, end)) })) : undefined,
    };
    const layout = usableLayout(layoutTextPose(drawn), text);
    const measured = layout?.laid.lines[0];
    const chunk = measured && chunksIn(measured, text)[0];
    if (!layout || !measured || !chunk) return [];
    const dx = resting.x + lerp(min, max, held) - layout.x - lerp(chunk.min, chunk.max, held);
    const dy = resting.y + line.baselineY - layout.y - measured.baselineY;
    return [[{ ...drawn, x: drawn.x + dx, y: drawn.y + dy }, { ...layout, x: layout.x + dx, y: layout.y + dy }, 0] as const];
  }));
}

export function estimatedLines(node: SvgTextNode): InkLine[] {
  const heldAt = heldOf(node, false);
  const style = resolveTextStyle(node.style);
  const runs = runRanges(node);
  let at = 0;
  return node.text.split(new RegExp(`(${HARD_BREAKS.source})`, 'u')).flatMap((line, i) => {
    const start = at;
    at += line.length;
    if (i % 2 !== 0) return [];
    let offset = start;
    const parts = Array.from(line, (char) => {
      const run = runAt(runs, offset);
      offset += char.length;
      return {
        size: resolveScreenLength(run?.fontSize ?? style.fontSize, 1),
        scales: run?.fontSize === undefined,
        letter: resolveScreenLength(run?.letterSpacing ?? style.letterSpacing, 1),
        tracks: run?.letterSpacing === undefined,
        word: separatesWords(char.codePointAt(0)!),
      };
    });
    const sizeSum = parts.reduce((sum, part) => sum + part.size, 0);
    const advanceSum = Math.max(0, node.width - parts.reduce((sum, part) => sum + part.letter, 0));
    return [{
      minX: node.x, minY: node.y, maxX: node.x + node.width, maxY: node.y + node.height,
      advances: parts.map(({ size, ...part }) => ({ ...part, glyph: sizeSum > 0 ? advanceSum * size / sizeSum : 0 })),
      scalableY: [node.y, node.y + (parts.some(({ scales }) => scales) ? node.height : 0)] as const, held: heldAt(i / 2),
    }];
  });
}

function runRanges(node: SvgTextNode) {
  let end = 0;
  return (node.runs ?? []).map((run) => ({ run, start: end, end: end += run.text.length }));
}

function runAt(runs: ReturnType<typeof runRanges>, offset: number): StyledRun | undefined {
  return runs.find(({ start, end }) => offset >= start && offset < end)?.run;
}

function advanceOf(cell: LaidOutCell, runs: ReturnType<typeof runRanges>, spacing: number, text: string): InkAdvance {
  const run = runAt(runs, cell.srcIndex);
  const tracked = cell.clusterEnd !== false;
  const letter = tracked ? resolveScreenLength(run?.letterSpacing ?? spacing, 1) : 0;
  return {
    glyph: cell.advance - letter, scales: run?.fontSize === undefined, letter,
    tracks: tracked && run?.letterSpacing === undefined,
    word: separatesWords(text.codePointAt(cell.srcIndex) ?? 0),
  };
}

function scalableYOf(
  y: number, line: LaidOutLineBox, cells: readonly LaidOutCell[], runs: ReturnType<typeof runRanges>,
  size: number, lineHeight: number, laid: boolean,
): [number, number] {
  const anchor = laid ? line.baselineY : line.y0;
  const inherits = (cell: LaidOutCell) => runAt(runs, cell.srcIndex)?.fontSize === undefined;
  if (!cells.some(inherits)) return [y + anchor, y + anchor];
  let top = line.y0;
  let bottom = line.y1;
  if (line.cells.some((cell) => !inherits(cell)) && line.glyphs?.length) {
    const glyphs = line.glyphs.filter((glyph) => cells.includes(line.cells[glyph.cell]) && inherits(line.cells[glyph.cell]));
    if (glyphs.length > 0) {
      const bounds = glyphs.map(({ metrics, baselineY }) => {
        const scale = size / metrics.size;
        const ascent = metrics.ascent * scale;
        const leading = metrics.descent === undefined ? 0 : (size * lineHeight - ascent - metrics.descent * scale) / 2;
        return baselineY - ascent - leading;
      });
      top = Math.min(...bounds);
      bottom = Math.max(...bounds) + size * lineHeight;
    }
  }
  return [y + top, y + bottom];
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

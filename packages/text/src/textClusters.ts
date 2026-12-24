/**
 * A text line as its grapheme clusters, each one's outlines set at its own
 * origin with the slot it takes on the line — the pieces a caller lays out
 * one by one, as text along a path does.
 */
import { faceMetricsOf, glyphGeneration } from '@weasel-js/font';
import { joinPaths, type PolygonPath } from '@weasel-js/geom';
import type { Fill, Stroke } from '@weasel-js/paint';
import { assertOutlinable, assertRunsMeasurable, paintsOf, placedGlyphOutline } from './glyphOutlines';
import { lineDecorations, type DecorationKind, type DecorationRule } from './layout/decorationMetrics';
import { layoutRuns, type PlacedGlyph } from './layout/layoutRuns';
import { textEngineGeneration } from './layout/engineGeneration';
import { isHardLineBreak } from './layout/lineBreak/lineBreaks';
import type { ResolvedRun } from './runs/resolveRuns';
import { rulePaintOf, runFaces } from './layout/paintRuns';
import {
  outlineLayoutInput, type TextOutlineSource, type TextPaintPath, type TextToPathOptions,
} from './textToPath';

/** One grapheme cluster of a text line: its slot and its outlines. */
export interface TextCluster {
  /** Its slot's leading edge, from the node box's left, the line's alignment included. */
  x: number;
  /** The slot's width: its cells' advances, kerning and tracking included. Negative where tracking pulls
   *  the next cluster back past this one's advance. */
  advance: number;
  /** Outlines with the slot's left edge at x = 0 and the baseline at y = 0, y down, one per paint; empty for a
   *  space or a color glyph. */
  paths: TextPaintPath[];
  /** Height of the x-height's middle above the line's baseline, where `paths` set the glyph, its run's
   *  `baselineShift` included. */
  middle: number;
  /** The decoration rules crossing the slot, cut to it, in the frame `paths` use; underline, then strikethrough, then
   *  overline. A rule running on into the next slot ends at `advance` here and starts at 0 there. An unfilled run
   *  draws none. */
  rules: TextClusterRule[];
}

/** The stretch of one decoration rule inside a cluster's slot. */
export interface TextClusterRule {
  kind: DecorationKind;
  /** Its ends along the slot, 0..`advance`. */
  x0: number;
  x1: number;
  /** Its top and bottom edges, y down from the baseline. */
  y0: number;
  y1: number;
  /** Its run's fill, which a rule wears alone, as the renderer draws it. */
  fill: Fill | null;
  /** @deprecated Never set: a rule is filled, never stroked. It goes at the next major. */
  stroke?: Stroke;
}

/** Options for {@link textClusters}. */
export interface TextClustersOptions extends TextToPathOptions {
  /** The node's box width, which a `wrap` style wraps at and `align` aligns
   *  in, as the node's own layout does. Default `Infinity`: one line per
   *  paragraph. */
  width?: number;
  /** The node's box height, which a `fit: 'shrink'` node shrinks to fit as its
   *  own layout does. Default `Infinity`: it shrinks to `width` alone. */
  height?: number;
}

// Where a face reports no x-height: half of a typical 0.5 em one.
const MIDDLE_FALLBACK = 0.25;

/**
 * The first laid line of `data` as its grapheme clusters, in visual order,
 * laid at the node's box origin with no pose applied; the lines after it are
 * dropped. A ligature spanning several grapheme clusters is one cluster,
 * since its outline is one glyph. The slots tile the
 * line: each cluster's `advance` runs to the next one's `x`, so the kerning
 * between two clusters belongs to the left one. A decoration rule is cut into
 * the slots it crosses (`rules`), each stretch of it in one slot only, the
 * first to reach it, where tracking sets a slot back over the one before.
 *
 * Requires font metrics before the first hard break and outlines for runs
 * that ink the first laid line. A color
 * glyph, or one drawn by a fallback face with no outlines, keeps its slot
 * with no `paths`. Only a code point that inks its slot is drawn, so a color
 * cluster's leading code points stay blank too.
 *
 * Remembered per `data` object: the same `data`, `width`, `height` and `scale` hand
 * back the same array until a face or glyph, or the registered bidi engine or
 * shaper, changes, so treat `data` as
 * immutable and don't mutate the result. A throw is not remembered.
 */
export function textClusters(data: TextOutlineSource, opts: TextClustersOptions = {}): TextCluster[] {
  const width = opts.width ?? Infinity;
  const height = opts.height ?? Infinity;
  const scale = opts.scale ?? 1;
  const generation = glyphGeneration();
  const engines = textEngineGeneration();
  const hit = remembered.get(data);
  if (hit && hit.width === width && hit.height === height && hit.scale === scale && hit.generation === generation
    && hit.engines === engines) return hit.clusters;
  const clusters = clustersOf(data, width, height, scale);
  remembered.set(data, { width, height, scale, generation, engines, clusters });
  return clusters;
}

// One slot per data object: a resize drag replaces it rather than piling up a width per frame.
const remembered = new WeakMap<TextOutlineSource, {
  width: number; height: number; scale: number; generation: number; engines: number; clusters: TextCluster[];
}>();

type Interval = { x0: number; x1: number };

function uncovered(covered: readonly Interval[], left: number, right: number): Interval[] {
  const gaps: Interval[] = [];
  for (const { x0, x1 } of covered) {
    if (x0 >= right) break;
    if (x0 > left) gaps.push({ x0: left, x1: x0 });
    left = Math.max(left, x1);
    if (left >= right) break;
  }
  if (left < right) gaps.push({ x0: left, x1: right });
  return gaps;
}

function coverSlot(covered: readonly Interval[], left: number, right: number, floor: number): Interval[] {
  const next: Interval[] = [];
  left = Math.max(left, floor);
  for (const range of covered) {
    if (range.x1 <= floor) continue;
    if (right <= left || range.x1 < left) {
      next.push({ x0: Math.max(range.x0, floor), x1: range.x1 });
    } else if (range.x0 > right) {
      next.push({ x0: left, x1: right }, range);
      left = right;
    } else {
      left = Math.min(left, Math.max(range.x0, floor));
      right = Math.max(right, range.x1);
    }
  }
  if (left < right) next.push({ x0: left, x1: right });
  return next;
}

/** Cuts each rule into the first visual slots that cover it, keeping pieces in rule order. */
function ruleCutter(rules: readonly DecorationRule[], slots: readonly { left: number }[]):
(left: number, right: number, index: number) => RulePiece[] {
  const byStart = rules.map((_, i) => i).sort((a, b) => rules[a]!.x0 - rules[b]!.x0);
  const futureLeft: number[] = [];
  for (let i = slots.length - 1; i >= 0; i--) {
    futureLeft[i] = Math.min(slots[i]!.left, futureLeft[i + 1] ?? Infinity);
  }
  let next = 0;
  let active: number[] = [];
  let covered: Interval[] = [];
  return (left, right, index) => {
    const pieces: RulePiece[] = [];
    const floor = futureLeft[index + 1] ?? Infinity;
    if (right > left) {
      const gaps = uncovered(covered, left, right);
      while (next < byStart.length && rules[byStart[next]!]!.x0 < right) active.push(byStart[next++]!);
      active.sort((a, b) => a - b);
      for (const i of active) {
        const rule = rules[i]!;
        for (const gap of gaps) {
          const x0 = Math.max(rule.x0, gap.x0);
          const x1 = Math.min(rule.x1, gap.x1);
          if (x1 > x0) pieces.push({ rule, x0, x1 });
        }
      }
    }
    covered = coverSlot(covered, left, right, floor);
    active = active.filter((i) => {
      const { x0, x1 } = rules[i]!;
      return x1 > floor && uncovered(covered, Math.max(x0, floor), x1).length > 0;
    });
    return pieces;
  };
}

interface RulePiece { rule: DecorationRule; x0: number; x1: number }

/** The source offset of the first hard line break in `runs`, which no glyph of the first line reaches past;
 *  `Infinity` for text with none. */
function firstBreakAt(runs: readonly ResolvedRun[]): number {
  let base = 0;
  for (const { text, srcMap } of runs) {
    for (let at = 0; at < text.length; at++) {
      if (isHardLineBreak(text.charCodeAt(at))) return base + (srcMap ? srcMap.starts[at]! : at);
    }
    base += srcMap ? srcMap.length : text.length;
  }
  return Infinity;
}

/** The item of `items`, which has one, that `key` puts first. */
function minBy<T>(items: readonly T[], key: (item: T) => number): T {
  let best = items[0] as T;
  for (const item of items) if (key(item) < key(best)) best = item;
  return best;
}

function clustersOf(data: TextOutlineSource, width: number, height: number, scale: number): TextCluster[] {
  const opts = { scale };
  const box = { x: 0, y: 0, width, height };
  const { runs, opts: layoutOpts } = outlineLayoutInput(data, box, opts);
  // Checked before layout, which warns of a face it cannot measure.
  assertRunsMeasurable(runs, firstBreakAt(runs), 'textClusters');
  const line = layoutRuns(runs, layoutOpts).lines[0];
  if (!line || line.cells.length === 0) return [];
  const inkingRuns = new Set(line.glyphs.filter((g) => line.cells[g.cell].drawsInk).map((g) => g.run));
  for (const run of inkingRuns) assertOutlinable(runs[run]!, 'textClusters');
  const { paints, paintOf } = paintsOf(runs);
  const deco = lineDecorations(runs, runFaces(runs), rulePaintOf(runs));
  for (const g of line.glyphs) deco.add(g);
  const lineRules = deco.end();

  const glyphOf: PlacedGlyph[] = new Array(line.cells.length);
  const visualAt = new Map<PlacedGlyph, number>();
  line.glyphs.forEach((g, k) => { glyphOf[g.cell] = g; visualAt.set(g, k); });

  const groups: PlacedGlyph[][] = [];
  let open: PlacedGlyph[] = [];
  line.cells.forEach((cell, i) => {
    const g = glyphOf[i]!;
    // A grapheme inside a ligature another one opens shares that one's slot, which places the ligature whole.
    if (open.length === 0 && groups.length > 0 && g.shaped?.text === '') open = groups.pop()!;
    open.push(g);
    if (cell.clusterEnd || i === line.cells.length - 1) { groups.push(open); open = []; }
  });

  // Visual order is the glyphs' own, not their pens': tracking tighter than a cluster's advance sets the next
  // one's pen left of it, and a slot opens at the pen of its own first glyph.
  const slots = groups
    .map((glyphs) => {
      const first = minBy(glyphs, (g) => visualAt.get(g)!);
      return { glyphs, left: first.x, at: visualAt.get(first)! };
    })
    .sort((a, b) => a.at - b.at);
  // The first slot opens the line even where tracking sets a pen before the line's start.
  if (slots.length > 0) slots[0]!.left = line.x0;
  const cut = ruleCutter(lineRules, slots);
  return slots.map(({ glyphs, left }, i): TextCluster => {
    const right = i + 1 < slots.length ? slots[i + 1]!.left : line.x1;
    const parts = new Map<number, PolygonPath[]>();
    for (const g of glyphs) {
      if (g.glyph?.color || !line.cells[g.cell]!.drawsInk) continue;
      const outline = placedGlyphOutline(g, -left, -line.baselineY, 'textClusters', true);
      if (!outline) continue;
      const paint = paintOf[g.run]!;
      const bucket = parts.get(paint);
      if (bucket) bucket.push(outline);
      else parts.set(paint, [outline]);
    }
    const paths: TextPaintPath[] = [...parts]
      .sort(([a], [b]) => a - b)
      .map(([paint, paths]) => ({ ...paints[paint]!, path: joinPaths(paths) }));
    const rules = cut(left, right, i).map(({ rule: r, x0, x1 }): TextClusterRule => ({
      kind: r.kind, x0: x0 - left, x1: x1 - left, y0: r.y0 - line.baselineY, y1: r.y1 - line.baselineY,
      fill: runs[r.run]!.fill,
    }));
    const first = glyphs[0]!;
    const xHeight = faceMetricsOf(first.resolved)?.xHeight;
    return {
      x: left,
      advance: right - left,
      paths,
      // Raised with the glyph by its run's baseline shift.
      middle: (xHeight === undefined ? MIDDLE_FALLBACK : xHeight / 2) * first.fontSize + line.baselineY - first.baselineY,
      rules,
    };
  });
}

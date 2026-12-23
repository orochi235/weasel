/** `kit:text`'s representations by on-screen size: its backdrop alone, gray bars for its lines, then its glyphs. */
import { faceGeneration } from '@weasel-js/font';
import { DEFAULT_TEXT_STYLE, resolveAlign, textEngineGeneration, verticalAlignOffset } from '@weasel-js/text';
import { commandFill, type DrawCommand } from '@weasel-js/renderer';
import { resolveFill, type PaintedFill } from '@weasel-js/paint';
import { nodeMemo, type InheritedPaint, type Ladder, type RectPose } from '@weasel-js/core';
import type { TextNodeData } from './textPainter';
import { textBackdropOf, textBoxOf } from './textFrame';
import { greekSetOf, greekSizesOf, type GreekSet } from './greekLines';

/** Below this many device pixels of font size a text node draws its background, edge, and shadow, and no lines. */
export const TEXT_GREEK_FROM_PX = 3;
/** From this many device pixels of font size its glyphs are laid out; below, its lines are bars. */
export const TEXT_FULL_FROM_PX = 6;

const GREEK_FILL: PaintedFill = { paint: { kind: 'solid', color: 'rgba(0,0,0,1)' } };
const GREEK_ALPHA = 0.35;
const SLOT = 'shape:text-greek';
const SET_SLOT = 'shape:text-greek-set';
const BACKDROP_SLOT = 'shape:text-backdrop';
/** A bar's height, as a fraction of the font size. */
const BAR_HEIGHT = 0.6;
/** The share of a line's slack in its box that falls on its left. */
const ALIGN_SHARE = { left: 0, center: 0.5, right: 1 } as const;

/** `node`'s greek lines in its box at `pose`, memoized beside its bars. */
function greekSetAt(node: { data?: unknown }, pose: RectPose): GreekSet {
  const d = node.data as TextNodeData;
  // A script's size is its face's, and a line's direction the engine's.
  return nodeMemo(node, SET_SLOT, pose, () => greekSetOf(d, textBoxOf(d, pose)), faceGeneration() + textEngineGeneration());
}

/** A node's bars, and the lines and inherited paint they were drawn from. */
interface HeldBars { set: GreekSet; inherited: InheritedPaint | undefined; cmds: DrawCommand[] }

/** The largest font size `d` sets in world units, its style's or a run's, its runs' relative sizes and scripts
 *  included, or `Infinity` when any is sized in screen pixels, which is the same on screen at every zoom. */
export function textFontSizeOf(d: Pick<TextNodeData, 'style' | 'runs'>): number {
  const base = d.style?.fontSize ?? DEFAULT_TEXT_STYLE.fontSize;
  if (typeof base !== 'number') return Infinity;
  if ((!d.runs || d.runs.length === 0) && !d.style?.script) return base;
  return greekSizesOf(d).runs.reduce((most, size) => Math.max(most, size), 0);
}

/** One bar per line, as wide as its characters would roughly set, at the line pitch. No
 *  glyph is laid out: the bars stand in for text too small to read. */
export function paintGreekText(node: { data?: unknown }, pose: RectPose, inherited?: InheritedPaint): DrawCommand[] {
  const d = node.data as TextNodeData;
  const set = greekSetAt(node, pose);
  const held = nodeMemo(node, SLOT, pose, (): HeldBars => ({ set, inherited, cmds: greekCommands(d, pose, set, inherited) }));
  if (held.set !== set || held.inherited !== inherited) {
    held.set = set;
    held.inherited = inherited;
    held.cmds = greekCommands(d, pose, set, inherited);
  }
  return held.cmds;
}

function greekCommands(d: TextNodeData, pose: RectPose, { lines, scale: k }: GreekSet, inherited: InheritedPaint | undefined): DrawCommand[] {
  const box = textBoxOf(d, pose);
  const lineHeight = d.style?.lineHeight ?? DEFAULT_TEXT_STYLE.lineHeight;
  const align = d.style?.align ?? 'left';
  const fill = resolveFill(d.fill, inherited?.fill ?? null) ?? GREEK_FILL;
  const clip = d.overflow === 'clip';
  let height = 0;
  for (const l of lines) height += l.strut * k * lineHeight;
  let top = box.y + verticalAlignOffset(d.verticalAlign, box.height, height);
  const bars: DrawCommand[] = [];
  for (const line of lines) {
    const em = line.em * k;
    const pitch = line.strut * k * lineHeight;
    const barTop = top + (pitch - em * BAR_HEIGHT) / 2;
    const barBottom = barTop + em * BAR_HEIGHT;
    top += pitch;
    if (clip && barBottom <= pose.y) continue;
    if (clip && barTop >= pose.y + pose.height) break;
    if (line.width === 0) continue;
    // Past the box where the line is wider than it, on the side the full rung runs over.
    const set = (line.indent + line.width) * k;
    const start = box.x + (box.width - set) * ALIGN_SHARE[resolveAlign(align, line.direction)];
    const left = line.direction === 'rtl' ? start : start + line.indent * k;
    const right = left + line.width * k;
    const x = clip ? Math.max(left, pose.x) : left;
    const width = (clip ? Math.min(right, pose.x + pose.width) : right) - x;
    if (width <= 0) continue;
    const y = clip ? Math.max(barTop, pose.y) : barTop;
    const bottom = clip ? Math.min(barBottom, pose.y + pose.height) : barBottom;
    const rect = { x, y, width, height: bottom - y };
    const f = commandFill(fill, rect);
    bars.push({ kind: 'path', path: { kind: 'rect', ...rect }, ...(f ? { fill: f } : {}) });
  }
  const out = textBackdropOf(d, pose);
  if (bars.length > 0) out.push({ kind: 'group', alpha: GREEK_ALPHA, children: bars });
  return out;
}

/** `node`'s background, edge, and shadow without its lines: a sticky note stays on the board when
 *  its text is too small to show even as bars. Nothing for a node with no background. */
function paintTextBackdrop(node: { data?: unknown }, pose: RectPose): DrawCommand[] {
  return nodeMemo(node, BACKDROP_SLOT, pose, () => textBackdropOf(node.data as TextNodeData, pose));
}

/** `kit:text`'s ladder: its `backdrop` alone below 3 px of its largest font size, after any shrink,
 *  `greek` bars to 6 px, glyphs from there. */
export const TEXT_LADDER: Ladder<unknown, RectPose> = {
  rungs: [
    { id: 'backdrop', fromPx: 0, children: 'skip', paint: (node, pose) => paintTextBackdrop(node, pose) },
    { id: 'greek', fromPx: TEXT_GREEK_FROM_PX, paint: (node, pose, ctx) => paintGreekText(node, pose, ctx?.inherited) },
    { id: 'full', fromPx: TEXT_FULL_FROM_PX },
  ],
  sizeOf: (node, pose) => {
    const d = node.data as TextNodeData;
    const size = textFontSizeOf(d);
    return d.fit === 'shrink' && Number.isFinite(size) ? size * greekSetAt(node, pose).scale : size;
  },
};

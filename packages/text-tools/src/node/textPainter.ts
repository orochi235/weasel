import {
  boundsOfPath,
  poseFrameOf,
  PathBuilder,
  pathThroughPoseFrame,
  type PolygonPath,
  type Rect,
  unionRects,
} from '@weasel-js/geom';
import type { Stroke, Fill, Inherit } from '@weasel-js/paint';
import type { StyledRun, TextFit, TextPose, TextStyle, TextVerticalAlign } from '@weasel-js/text';
import { textEngineGeneration, textLineBounds, textLineBoxes, type TextBoundsPose, type TextOutlineSource } from '@weasel-js/text';
import { faceGeneration } from '@weasel-js/font';
import type { PathInWorldPose } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';
import { textEffectItems } from './textItems';
import { TEXT_LADDER } from './textLadder';
import { clippedOutline, textOutlineOf } from './textOutline';
import { textCommandFromPose, type DrawCommand } from '@weasel-js/renderer';
import { INHERIT, resolveFill, resolveStroke, type PaintedStroke } from '@weasel-js/paint';
import { textBackdropOf, textBoxOf, textShadowBox, type TextEdge, type TextShadow } from './textFrame';
import { inkReach, nodeMemo, paintsPose, strokeOutsetPerAxis, type InheritedPaint, type NodeShapeEntry, type RectPose } from '@weasel-js/core';

/** The `data` a `kit:text` node carries. */
export interface TextNodeData {
  text: string;
  style?: TextStyle;
  runs?: readonly StyledRun[];
  fill?: Fill | Inherit | null;
  stroke?: Stroke | Inherit | null;
  verticalAlign?: TextVerticalAlign;
  /** Paint for the whole pose box, drawn under the glyphs. `fill` is the
   *  glyphs' own paint, so a box behind them needs a key of its own. */
  background?: Fill | null;
  /** World units between the pose box and the box the text lays out in, on
   *  every side. */
  padding?: number;
  /** What happens to text that runs past the pose box: `'visible'` (the
   *  default) draws it there, `'clip'` cuts it at the box's edge. */
  overflow?: TextOverflow;
  /** `'shrink'` sets the text at the largest size, at most its own, whose
   *  lines fit the box inside `padding`. Default `'none'`. */
  fit?: TextFit;
  /** A rule just inside the box in a shade of `background`. Needs a solid background. */
  edge?: TextEdge;
  /** The shadow `background` casts. Needs a background. */
  shadow?: TextShadow;
}

/** What a text node draws its glyphs and box from, every field but its paint, and a note's `minSize`
 *  (`stickyData`), which sizes the box. */
const TEXT_CONTENT_KEYS: readonly string[] = [
  'text', 'style', 'runs', 'verticalAlign', 'background', 'padding', 'overflow', 'fit', 'edge', 'shadow', 'minSize',
] satisfies readonly (keyof TextNodeData | 'minSize')[];

/** How a text node treats lines that run past its box. */
export type TextOverflow = 'visible' | 'clip';


export { textBoxOf } from './textFrame';

/** `cmd` cut to `box`: a group whose clip is the box as a rect, which the
 *  renderer cuts on the CPU when the frame keeps it axis-aligned. */
export function clippedToBox(cmd: DrawCommand, box: Rect): DrawCommand {
  return {
    kind: 'group',
    clip: { kind: 'rect', x: box.x, y: box.y, width: box.width, height: box.height },
    children: [cmd],
  };
}

/** A `kit:text` node as the `TextPose` every text consumer reads, in the box
 *  {@link textBoxOf} insets. The stroke goes through the same resolver every
 *  other node kind's does, so one carrying no paint is dropped here rather
 *  than throwing in the renderer. */
export function textPoseOf(d: TextNodeData, p: RectPose, inherited?: InheritedPaint): TextPose {
  return {
    ...textBoxOf(d, p),
    text: d.text,
    runs: d.runs as StyledRun[] | undefined,
    style: d.style,
    fill: d.fill === INHERIT ? resolveFill(d.fill, inherited?.fill) : d.fill,
    stroke: resolveStroke(d.stroke, inherited?.stroke) ?? undefined,
    verticalAlign: d.verticalAlign,
    fit: d.fit,
  };
}

const NO_INDEX_OVERFLOW = Object.freeze({});

/** The node shape that paints a text node: one whose data carries a `text` string, drawn at its box pose. */
export const TEXT_PAINTER: NodeShapeEntry<unknown, RectPose> = {
  id: 'kit:text',
  drawsLabel: true,
  snapsToBox: true,
  overflowBounds: (node, pose, ctx) => {
    const d = node.data as TextNodeData;
    if (d.overflow === 'clip') return null;
    const past = overflowOf(d, pose, textLayoutScale(d, ctx?.scale));
    return past && { x: pose.x + past.x, y: pose.y + past.y, width: past.width, height: past.height };
  },
  indexOverflowBounds: (node, pose) => {
    const data = node.data as TextNodeData;
    if (data.overflow === 'clip') return NO_INDEX_OVERFLOW;
    // Screen-sized text can reflow as the view scale changes, including through a registered layout engine.
    if (hasScreenText(data)) return null;
    const past = overflowOf(data, pose, 1);
    if (!past) return NO_INDEX_OVERFLOW;
    const world = { x: pose.x + past.x, y: pose.y + past.y, width: past.width, height: past.height };
    return { world: poseFrameOf(pose) ? boundsOfPath(pathThroughPoseFrame({ kind: 'rect', ...world }, pose)) : world };
  },
  ladder: TEXT_LADDER,
  matches: (node) => {
    if (!paintsPose(node.pose)) return false;
    const d = node.data as { text?: string } | null;
    return d?.text != null;
  },
  // Memoized because the renderer's layout cache keys on the `ResolvedRun[]` array
  // identity: a fresh runs array per frame would leave that cache missing on every
  // draw. `fit: 'shrink'` measures, so the faces and layout engines are in the key
  // beside `(data, pose)` and the view scale for `{ px }` text.
  paint: (node, pose, ctx) => {
    const d = node.data as TextNodeData;
    const inherited = ctx?.inherited;
    const scale = textLayoutScale(d, ctx?.scale);
    const layout = layoutGeneration();
    const held = nodeMemo(node, scale === 1 ? PAINT_SLOT : SCREEN_PAINT_SLOT, pose,
      (): HeldPaint => ({ scale, inherited, layout, cmds: paintText(d, pose, inherited, scale) }));
    if (held.scale !== scale || held.inherited !== inherited || held.layout !== layout) {
      held.scale = scale;
      held.inherited = inherited;
      held.layout = layout;
      held.cmds = paintText(d, pose, inherited, scale);
    }
    return held.cmds;
  },
  // The pose is a layout box, not a bounding box: the union of the line boxes is what
  // the node actually covers, so picking, lasso, and clipping stop grabbing blank space.
  //
  // `null` rather than an empty path when there are no non-blank lines: a caller
  // reading "no silhouette" falls back to the pose rect, which keeps an empty text
  // node pickable.
  //
  // A background is ink across the whole box, so a node with one is its box and
  // the lines that run out of it. A clipped node's lines are cut to the box, as they are drawn.
  silhouette: (node, pose, ctx) => {
    const d = node.data as TextNodeData;
    const backed = Boolean(resolveFill(d.background));
    const box: Rect = { x: pose.x, y: pose.y, width: pose.width, height: pose.height };
    if (backed && d.overflow === 'clip') return { kind: 'rect', ...box };
    const scale = textLayoutScale(d, ctx?.scale);
    const near = backed ? textLineBounds(boundsPoseOf(d, pose), scale) : null;
    if (near && holds(box, near)) return { kind: 'rect', ...box };
    const lines = textLineBoxes(textPoseOf(d, pose), { scale });
    if (backed) {
      const past = lines.filter((l) => !holds(box, l));
      return past.length === 0 ? { kind: 'rect', ...box } : rectsToPath([upright(box), ...past]);
    }
    const boxes = d.overflow === 'clip' ? cutRects(lines, pose) : lines;
    if (boxes.length === 0) return null;
    return rectsToPath(boxes);
  },
  // `filled` is unconditional, `data.fill: null` included: the silhouette above is line
  // boxes, not glyph ink, so reporting outline-only text as unfilled would leave it
  // grabbable within a stroke width of a box edge and nowhere near the letters.
  ink: (node, _pose, ctx) => {
    const { stroke: own, runs, overflow } = node.data as TextNodeData;
    // A clipped node's stroke is cut at its box, which a reach outward from its lines would pass.
    if (overflow === 'clip' || (own == null && runs === undefined)) return UNSTROKED;
    const reach = { outset: 0, inset: 0, outsetPx: 0, insetPx: 0 };
    for (const stroke of strokesOf(node.data as TextNodeData, ctx?.inherited)) {
      const r = inkReach(stroke, ctx?.scale);
      reach.outset = Math.max(reach.outset, r.outset);
      reach.inset = Math.max(reach.inset, r.inset);
      reach.outsetPx = Math.max(reach.outsetPx, r.outsetPx ?? 0);
      reach.insetPx = Math.max(reach.insetPx, r.insetPx ?? 0);
    }
    const { outsetPx, insetPx, ...world } = reach;
    return { filled: true, ...world, ...(outsetPx || insetPx ? { outsetPx, insetPx } : {}) };
  },
  drawnBounds: (node, pose, ctx) => {
    const d = node.data as TextNodeData;
    // Clipped text puts nothing past the pose box, stroke included.
    const strokes = d.overflow === 'clip' ? [] : strokesOf(d, ctx?.inherited);
    const reach = { x: 0, y: 0 };
    for (const stroke of strokes) {
      const r = strokeOutsetPerAxis(stroke, ctx);
      reach.x = Math.max(reach.x, r.x);
      reach.y = Math.max(reach.y, r.y);
    }
    const lines = strokes.length > 0
      ? strokedLinesBox(pose, textLineBoxes(textPoseOf(d, pose, ctx?.inherited), { scale: textLayoutScale(d, ctx?.scale) }), reach)
      : null;
    const shadow = textShadowBox(d, pose);
    return shadow ? unionRects([lines ?? pose, shadow]) : lines;
  },
  outline: (node, pose, ctx) => {
    const d = node.data as TextNodeData;
    const outline = textOutlineOf(d, { ...pose, ...textBoxOf(d, pose) }, ctx?.inherited);
    if (d.overflow !== 'clip') return outline;
    const clip = pathThroughPoseFrame({ kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height }, pose);
    return clippedOutline(outline, clip);
  },
  contentKeys: TEXT_CONTENT_KEYS,
  // Line boxes and glyphs follow the faces and the registered layout engines.
  geometryGeneration: () => layoutGeneration(),
  silhouetteKey: (node, ctx) => textLayoutScale(node.data as TextNodeData, ctx?.scale),
  effectItems: (node, pose) => {
    const d = node.data as TextNodeData;
    return textEffectItems(d as TextOutlineSource, { ...pose, ...textBoxOf(d, pose) } as PathInWorldPose);
  },
};

/** The view scale `d` lays out at: `scale` when its style or a run sizes
 *  something in `{ px }`, else 1, so world-sized text keeps its memo through a zoom. */
export function textLayoutScale(d: Pick<TextNodeData, 'style' | 'runs'>, scale: number | undefined): number {
  if (scale === undefined || scale === 1) return 1;
  return hasScreenText(d) ? scale : 1;
}

const hasScreenText = (d: Pick<TextNodeData, 'style' | 'runs'>): boolean =>
  sizedOnScreen(d.style) || (d.runs?.some(sizedOnScreen) ?? false);

const sizedOnScreen = (s: Pick<TextStyle, 'fontSize' | 'letterSpacing'> | undefined): boolean =>
  typeof s?.fontSize === 'object' || typeof s?.letterSpacing === 'object';

/** A `{ px }` text node's commands and the scale and inherited paint they were laid out under. */
interface HeldPaint { scale: number; inherited: InheritedPaint | undefined; layout: number; cmds: DrawCommand[] }

const layoutGeneration = (): number => faceGeneration() + textEngineGeneration();

const PAINT_SLOT = 'shape:paint:text';
const SCREEN_PAINT_SLOT = 'shape:paint:text-screen';

/** `y` is the top of the first line box, not a baseline — see `TextDrawCommand.y`. */
function paintText(d: TextNodeData, pose: RectPose, inherited: InheritedPaint | undefined, scale: number): DrawCommand[] {
  const laid = textCommandFromPose(textPoseOf(d, pose, inherited), scale);
  const text = d.overflow === 'clip' ? clippedToBox(laid, pose) : laid;
  const out = textBackdropOf(d, pose);
  out.push(text);
  return out;
}

/** The ink of text with no stroke: its line boxes and nothing past them. */
const UNSTROKED = Object.freeze({ filled: true, outset: 0, inset: 0 });

/** What of `d` its lines' bounds are read from, in the box {@link textBoxOf} insets. */
function boundsPoseOf(d: TextNodeData, pose: RectPose): TextBoundsPose {
  const { x, y, width, height } = d.padding ? textBoxOf(d, pose) : pose;
  return {
    x, y, width, height, text: d.text, style: d.style, verticalAlign: d.verticalAlign, fit: d.fit,
    runs: d.runs as StyledRun[] | undefined,
  };
}

/** Where each text's lines can reach past its box, from the box's corner, and what that was found under. A pick
 *  asks it of every text it misses, and the text is read once for all of them, wherever the node is moved. */
const overflowPart = createPart((_d: TextNodeData): { layout: number; scale: number; width: number; height: number; past: Rect | null } => (
  { layout: -1, scale: 0, width: 0, height: 0, past: null }
));

function overflowOf(d: TextNodeData, pose: RectPose, scale: number): Rect | null {
  const part = overflowPart(d);
  const layout = layoutGeneration();
  const { width, height } = pose;
  if (part.layout !== layout || part.scale !== scale || part.width !== width || part.height !== height) {
    part.layout = layout; part.scale = scale; part.width = width; part.height = height;
    const at = { x: 0, y: 0, width, height };
    const bounds = lineBoundsOf(d, at, scale);
    part.past = bounds === null || holds(at, bounds) ? null : bounds;
  }
  return part.past;
}

/** A box holding `d`'s line boxes, found without a layout where it can be; `null` for text with none. */
function lineBoundsOf(d: TextNodeData, pose: RectPose, scale: number): Rect | null {
  return textLineBounds(boundsPoseOf(d, pose), scale) ?? unionRects(textLineBoxes(textPoseOf(d, pose), { scale }));
}

/** `r` with its sides positive, so its contour winds as every other's does. */
const upright = (r: Rect): Rect =>
  ({ x: Math.min(r.x, r.x + r.width), y: Math.min(r.y, r.y + r.height), width: Math.abs(r.width), height: Math.abs(r.height) });

/** Whether `r` lies within `box`, less the rounding of a layout that fills it exactly. */
function holds(box: Rect, r: Rect): boolean {
  const b = upright(box);
  const e = 1e-6 * (1 + b.width + b.height);
  return r.x >= b.x - e && r.y >= b.y - e && r.x + r.width <= b.x + b.width + e && r.y + r.height <= b.y + b.height + e;
}

/** Each of `rects` cut to `box`, leaving out any it does not overlap. */
function cutRects(rects: readonly Rect[], box: Rect): Rect[] {
  const out: Rect[] = [];
  for (const r of rects) {
    const x0 = Math.max(r.x, box.x);
    const y0 = Math.max(r.y, box.y);
    const x1 = Math.min(r.x + r.width, box.x + box.width);
    const y1 = Math.min(r.y + r.height, box.y + box.height);
    if (x1 > x0 && y1 > y0) out.push({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 });
  }
  return out;
}

/** Every stroke `d` draws: its own, and each run's, which overrides it over that run. */
function strokesOf(d: TextNodeData, inherited: InheritedPaint | undefined): PaintedStroke[] {
  const out: PaintedStroke[] = [];
  // Text draws no marker heads, so only a stroke that paints its line reaches past the glyphs.
  const own = resolveStroke(d.stroke, inherited?.stroke);
  if (own?.paint) out.push(own as PaintedStroke);
  for (const r of d.runs ?? []) {
    const s = r.stroke === undefined ? null : resolveStroke(r.stroke, inherited?.stroke);
    if (s?.paint) out.push(s as PaintedStroke);
  }
  return out;
}

/**
 * The layout box grown where a stroked line reaches it: each line box, cut to
 * the layout box, then outset by the stroke's reach. A line that overflows the
 * layout box is left to it — the layout box is what a text node claims.
 */
function strokedLinesBox(pose: RectPose, lines: readonly Rect[], reach: { x: number; y: number }): Rect | null {
  if (!(reach.x > 0 || reach.y > 0)) return null;
  let x0 = pose.x, y0 = pose.y, x1 = pose.x + pose.width, y1 = pose.y + pose.height;
  for (const l of lines) {
    const lx0 = Math.max(l.x, pose.x), ly0 = Math.max(l.y, pose.y);
    const lx1 = Math.min(l.x + l.width, pose.x + pose.width), ly1 = Math.min(l.y + l.height, pose.y + pose.height);
    if (lx1 <= lx0 || ly1 <= ly0) continue;
    x0 = Math.min(x0, lx0 - reach.x); y0 = Math.min(y0, ly0 - reach.y);
    x1 = Math.max(x1, lx1 + reach.x); y1 = Math.max(y1, ly1 + reach.y);
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/**
 * Union of axis-aligned rects as one multi-contour `PolygonPath`.
 *
 * Every contour winds the same way, so `'nonzero'` reads overlapping rects as
 * covered rather than punching a hole where two lines happen to overlap —
 * which they do the moment `lineHeight` drops below 1.
 */
export function rectsToPath(rects: readonly Rect[]): PolygonPath {
  const b = new PathBuilder();
  for (const { x, y, width: w, height: h } of rects) {
    b.moveTo(x, y).lineTo(x + w, y).lineTo(x + w, y + h).lineTo(x, y + h).lineTo(x, y).close();
  }
  return b.build();
}

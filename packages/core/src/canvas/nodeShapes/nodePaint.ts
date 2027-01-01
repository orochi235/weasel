import { pathColorsOrBase } from 'canvas/nodeDraw/paintOverrides';
import type { Stroke, Fill, Inherit, MarkerRef } from '@weasel-js/paint';
import { resolveScreenLength, resolveFill, resolveStroke, strokeHasInk, strokeTrimKey } from '@weasel-js/paint';
import type { NodeInk, NodeInkCtx, NodePaintCtx } from 'canvas/shapeTrait/NodeShape';
import { boundsOfPath, countPathAnchors, type Path } from '@weasel-js/geom';
import { markerReach, quantizeStrokeScale, strokeMetricOf } from '@weasel-js/stroke';
import { widthHasInk, widestStrokeWidth } from '@weasel-js/stroke';
import type { DrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import { commandFill, commandStroke, paintDrawKindRegistry } from '@weasel-js/renderer';
import { bumpNodeMemoGeneration } from 'core/scene/nodeState/nodeMemo';
import type { InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';

// The painters memoize a node's paint and resolve a fill's frame inside the
// memo, so the kind set is ambient state that memo cannot see change.
paintDrawKindRegistry.subscribe(bumpNodeMemoGeneration);

/** Per-side grab reach for a resolved stroke: world units for what the
 *  renderer builds in world, screen pixels for what it builds on screen — a
 *  `{ px }` width, and each head by its own size's units. */
export function inkReach(
  stroke: Stroke | null,
  scale: number | undefined,
): Pick<NodeInk, 'outset' | 'inset' | 'outsetPx' | 'insetPx'> {
  const width = stroke?.width ?? 1;
  // No width draws nothing, heads and per-vertex widths included.
  if (stroke === null || !widthHasInk(typeof width === 'object' ? width.px : width)) return { outset: 0, inset: 0 };
  // A marker paints past the path's own end, and the kit's rule is that
  // visible chrome is hittable — so the reach has to cover it.
  const heads = markerReach(stroke, scale ?? 1);
  // A stroke with no paint draws its heads alone, so its line reaches nowhere.
  const line = stroke.paint == null ? 0 : 1;
  const sides = (full: number, headReach: number) => {
    const width = full * line;
    switch (stroke.align ?? 'center') {
      case 'inner': return { outset: headReach, inset: width };
      case 'outer': return { outset: width + headReach, inset: 0 };
      default: return { outset: width / 2 + headReach, inset: width / 2 };
    }
  };
  // Per-vertex widths are world units even on a `{ px }` stroke.
  const worldWidth = widestStrokeWidth(typeof width === 'object' ? 0 : resolveScreenLength(width, scale ?? 1), stroke.vertexWidths);
  const world = sides(worldWidth, heads.world);
  if (typeof width !== 'object' && !(heads.px > 0)) return world;
  const px = sides(typeof width === 'object' ? width.px : 0, heads.px);
  return { outset: world.outset, inset: world.inset, outsetPx: px.outset, insetPx: px.inset };
}

/** `stroke` as {@link NodeInk} carries it, for a painter whose silhouette is
 *  the outline the stroke is drawn along. */
export function inkStroke(stroke: Stroke | null): Pick<NodeInk, 'stroke'> {
  return stroke === null ? {} : { stroke };
}

/** How far `stroke` reaches outside its outline on every side, world units at
 *  `scale`: {@link inkReach}'s outset with its screen part resolved. */
export function strokeOutset(stroke: Stroke | null, scale: number): number {
  const r = inkReach(stroke, scale);
  // A mirrored view (negative scale) is as many pixels per unit as its magnitude.
  const k = Math.abs(scale);
  return r.outset + (r.outsetPx ?? 0) / (k > 0 && Number.isFinite(k) ? k : 1);
}

function snappedStroke(stroke: Stroke, scale: number): Stroke {
  const snap = (px: number): number => px * scale / quantizeStrokeScale(px, scale);
  const marker = (ref: MarkerRef | undefined): MarkerRef | undefined =>
    typeof ref === 'object' && typeof ref.size === 'object' ? { ...ref, size: { px: snap(ref.size.px) } } : ref;
  if (!(scale > 0) || !Number.isFinite(scale)) return stroke;
  return {
    ...stroke,
    ...(typeof stroke.width === 'object' ? { width: { px: snap(stroke.width.px) } } : {}),
    markerStart: marker(stroke.markerStart),
    markerMid: marker(stroke.markerMid),
    markerEnd: marker(stroke.markerEnd),
  };
}

/** {@link strokeOutset} per axis of the frame `ctx.screen` maps from: `x` past
 *  the left and right sides, `y` past the top and bottom. A `{ px }` reach
 *  is a disk on screen, and its extent along each axis of that frame is the
 *  support of the disk pulled back through the map. */
export function strokeOutsetPerAxis(stroke: Stroke | null, ctx: NodeInkCtx | undefined): { x: number; y: number } {
  const scale = ctx?.scale ?? 1;
  const screen = ctx?.screen;
  const metricScale = screen ? strokeMetricOf(...screen).scale : Math.abs(scale);
  const sized = stroke && snappedStroke(stroke, metricScale);
  if (!screen) {
    const r = strokeOutset(sized, scale);
    return { x: r, y: r };
  }
  const r = inkReach(sized, scale);
  const px = r.outsetPx ?? 0;
  if (px === 0) return { x: r.outset, y: r.outset };
  const [a, b, c, d] = screen;
  const det = Math.abs(a * d - b * c);
  if (!(det > 0)) return { x: r.outset, y: r.outset };
  return { x: r.outset + (px * Math.hypot(c, d)) / det, y: r.outset + (px * Math.hypot(a, b)) / det };
}

/** Apply {@link NodePaintCtx.vertexColors} to a path painter's body — its first
 *  command. Applied outside the paint memo, whose key
 *  cannot see an override: `cmds` comes back as-is when nothing changes, and
 *  otherwise as a copy, since a memoized list is not ours to edit. Colors whose
 *  length does not match the path's anchors are dropped. */
export function withAnimatedVertexColors(
  cmds: DrawCommand[], ctx: NodePaintCtx | undefined, resolveFill = true, resolveStroke = true,
): DrawCommand[] {
  const resolve = ctx?.vertexColors;
  const body = cmds[0];
  if (resolve === undefined || body?.kind !== 'path') return cmds;
  const expected = 4 * countPathAnchors(body.path);
  const paint = body.fill?.paint;
  const fill = resolveFill && paint !== undefined
    ? pathColorsOrBase(resolve('fill', body.vertexColors), expected, body.vertexColors) : body.vertexColors;
  const baseStroke = body.stroke?.vertexColors;
  const stroke = resolveStroke && body.stroke ? pathColorsOrBase(resolve('stroke', baseStroke), expected, baseStroke) : baseStroke;
  const fillChanged = paint !== undefined && fill !== body.vertexColors;
  const strokeChanged = stroke !== baseStroke;
  if (!fillChanged && !strokeChanged) return cmds;
  const { vertexColors: _oldFill, ...plain } = body;
  const next: PathDrawCommand = fillChanged
    ? fill !== undefined && paint !== undefined
      ? { ...plain, fill: { ...body.fill, paint }, vertexColors: fill as number[] }
      : plain
    : { ...body };
  if (strokeChanged && body.stroke) {
    const { vertexColors: _oldStroke, ...rest } = body.stroke;
    next.stroke = stroke === undefined ? rest : { ...rest, vertexColors: stroke as number[] };
  }
  return [next, ...cmds.slice(1)];
}

/** `cmd` with {@link NodePaintCtx.trim} applied to its stroke: `cmd` itself
 *  when nothing overrides it or the trim comes back the same, otherwise a
 *  copy. A command with no stroke has nothing to trim. */
export function withAnimatedStrokeTrim(cmd: DrawCommand, ctx: NodePaintCtx | undefined): DrawCommand {
  const resolve = ctx?.trim;
  if (resolve === undefined || cmd.kind !== 'path' || !cmd.stroke) return cmd;
  const base = cmd.stroke.trim;
  const trim = resolve(base);
  if (trim === base || strokeTrimKey(trim) === strokeTrimKey(base)) return cmd;
  const { trim: _old, ...rest } = cmd.stroke;
  return { ...cmd, stroke: trim === undefined ? rest : { ...rest, trim } };
}

/** Apply {@link NodePaintCtx.trim} to a path painter's body, its first
 *  command, outside the paint memo as {@link withAnimatedVertexColors} is. */
export function withAnimatedTrim(cmds: DrawCommand[], ctx: NodePaintCtx | undefined): DrawCommand[] {
  const body = cmds[0];
  if (ctx?.trim === undefined || body === undefined) return cmds;
  const next = withAnimatedStrokeTrim(body, ctx);
  return next === body ? cmds : [next, ...cmds.slice(1)];
}

/** The paint a path node wears, resolved: what an action that turns ink into
 *  geometry reads from a node and tells a consumer to put on a result. */
export interface PathPaint {
  /** `null` is no fill. */
  fill: Fill | null;
  /** Absent for no stroke. */
  stroke?: Stroke;
}

/** Whether `stroke` covers anything to outline: whether it draws a line, as `strokeHasInk` answers. */
export function hasStroke(stroke: Stroke | null | undefined): boolean {
  return strokeHasInk(stroke);
}

/** {@link PathPaint} of a node that keeps its paint in `data.fill` and
 *  `data.stroke`, as the built-in path painter draws it: a fill with no `paint`
 *  is none, and so is a stroke with no `paint` unless it carries a marker; an
 *  `'inherit'` one is `inherited`'s. */
export function pathPaintOf(
  data: { fill?: Fill | Inherit | null; stroke?: Stroke | Inherit | null },
  inherited?: InheritedPaint,
): PathPaint {
  const stroke = resolveStroke(data.stroke, inherited?.stroke);
  const fill = resolveFill(data.fill, inherited?.fill);
  return stroke !== null ? { fill, stroke } : { fill };
}

/** The command painting `path` in a resolved `fill` and `stroke`, whose box-relative paints are baked onto `box`:
 *  the path's own bounds unless given. The kit's path painters all build their command here. */
export function pathCommand(
  path: Path,
  fill: Fill | null,
  stroke: Stroke | null | undefined,
  vertexColors: readonly number[] | undefined,
  box: Parameters<typeof commandFill>[1] = boundsOfPath(path),
): DrawCommand {
  const drawnFill = fill && commandFill(fill, box);
  const drawnStroke = stroke && commandStroke(stroke, box);
  const command = { kind: 'path' as const, path, ...(drawnStroke ? { stroke: drawnStroke } : {}) };
  return drawnFill?.paint !== undefined && vertexColors
    ? { ...command, fill: { ...drawnFill, paint: drawnFill.paint }, vertexColors: vertexColors as number[] }
    : { ...command, ...(drawnFill ? { fill: drawnFill } : {}) };
}

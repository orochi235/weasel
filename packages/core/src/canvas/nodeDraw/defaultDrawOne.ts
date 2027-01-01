/**
 * The kit's default per-node draw function, kept apart from `SceneCanvas.tsx` so non-React
 * callers (headless rasterization via `renderSceneToPixels`) can use it without importing the
 * React component tree.
 *
 * To teach the kit about a new kind of shape, register a painter (`registerNodeShape`) — do not
 * override `drawOne`. Override `drawOne` only for cross-cutting decoration.
 */
import type { Node } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import type { DrawCommand } from '@weasel-js/renderer';
import { commandsBox, textCommandFromRuns } from '@weasel-js/renderer';
import { wrapNodeOutput } from '../sceneSlot/wrapNodeOutput';
import { findNodeShape, findShapeBounds, type NodePaintCtx } from '../shapeTrait/NodeShape';
import type { NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import type { PaintBoundsFn } from './paintCull';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { kitLabel, overChildren } from '../sceneSlot/overChildren';
import { overlaidLabelOf } from '../shapeTrait/overlaidLabel';
import { INHERIT } from '@weasel-js/paint';
import { boundsOfPath, poseFrameOf, unionRects } from '@weasel-js/geom';
import { isPathLike } from 'core/geometry/autoPoseDescriptor';
import { pixelScaleCtx } from '../headless/pixelScale';
import { groupBoxBounds, paintGroupBox } from '../nodeShapes/groupBoxPainter';
import { poseBoxBounds } from '../nodeShapes/poseBox';
import { readingBounds } from '../reach/boundsProbe';
import { lodBoxBounds, paintLodBox } from '../lod/lodBox';

/** What a rung that paints nothing reaches: no area, which a union of rungs' bounds is not widened by. */
const NOTHING: Bounds = { x: 0, y: 0, width: 0, height: 0 };

// `globalThis`, not `window`: a render worker has no window, and sets the density it paints at here.
const ambientDpr = (): number => globalThis.devicePixelRatio || 1;

/** `ctx` filled from `filled`, the view's: a caller's own `scale` stays, and with it the caller's `viewScale`
 *  or none, never the view's axes beside another view's mean. */
function withViewScales(ctx: NodePaintCtx, filled: NodePaintCtx): NodePaintCtx {
  if (ctx.scale === undefined) return { ...ctx, ...filled };
  const { viewScale: _view, ...rest } = { ...ctx, ...filled, scale: ctx.scale };
  return ctx.viewScale ? { ...rest, viewScale: ctx.viewScale } : rest;
}

/** Paint one node the way the kit does by default: dispatch to the first
 *  registered node-shape painter that matches, then draw its `data.label` on
 *  top when it has one and the painter does not draw it itself (`drawsLabel`): on top of a
 *  container's children too. A group paints only its box, from `data.background` and
 *  `data.border` (`GroupBoxData`). Consumers replace or wrap this via `drawOne`. */
export function defaultDrawOne<TData, TLayer extends string, TPose>(
  node: Node<TData, TLayer, TPose>,
  pose: TPose,
  view?: View,
  ctx?: NodePaintCtx,
): DrawCommand[] {
  const painter = painterOf(node, ctx?.shapes);
  // A frame builder that knows the density it paints at fills `pixelScale`; the window's is the fallback.
  const paintCtx = !view || ctx?.pixelScale !== undefined
    ? ctx
    : ctx ? withViewScales(ctx, pixelScaleCtx(view, ambientDpr())) : pixelScaleCtx(view, ambientDpr());
  const rung = ctx?.rung;
  if (rung !== undefined && rung !== 'full') {
    if (rung === 'box') return paintLodBox(node, pose, ctx?.inherited);
    // A group paints itself, but its ladder is the one its own kind's painter declares.
    const own = (painter ?? findNodeShape(node, ctx?.shapes))?.ladder?.rungs.find((r) => r.id === rung);
    if (rung === 'none') return [];
    if (own?.paint) {
      const drawn = own.paint(node, pose, paintCtx) as DrawCommand[];
      // A group's own box is its, at every rung: what the rung draws goes over it.
      const box = node.kind === 'group' ? paintGroupBox(node, pose) : [];
      return box.length === 0 ? drawn : [...box, ...drawn];
    }
  }
  const primary = painter ? painter.paint(node, pose, paintCtx) : node.kind === 'group' ? paintGroupBox(node, pose) : [];

  const label = painter?.drawsLabel || (rung !== undefined && rung !== 'full') ? null : labelCommand(node, pose);
  if (label !== null) return [...primary, overChildren([kitLabel(label, node, pose)])];

  // Rotation and per-node alpha are applied OUTSIDE this function, by `wrapNodeOutput` in
  // the scene walks and the preview-ghost layer, so that consumer-supplied painters get
  // them too.
  return primary;
}

/** The painter {@link defaultDrawOne} paints `node` with. No painter claims a group: its data's
 *  `fill`, `stroke`, `path` or `shape` are its children's. */
function painterOf(node: Node<unknown, string, unknown>, shapes: NodeShapes | undefined) {
  return node.kind === 'group' ? undefined : findNodeShape(node, shapes);
}

function labelCommand(node: Node<unknown, string, unknown>, pose: unknown): DrawCommand | null {
  const text = overlaidLabelOf(node);
  const p = text ? labelAnchorOf(pose) : null;
  return text && p ? textCommandFromRuns(
    p.x + 6,
    p.y + 14,
    [{ text, fill: { paint: { kind: 'solid', color: 'rgba(0,0,0,0.7)' } } }],
    { fontFamily: 'sans-serif', fontSize: 11 },
  ) : null;
}

export function defaultLabelBounds(node: Node<unknown, string, unknown>, pose: unknown, shapes?: NodeShapes): Bounds | null {
  if (overlaidLabelOf(node) === undefined || painterOf(node, shapes)?.drawsLabel) return null;
  const label = labelCommand(node, pose);
  return label === null ? null : commandsBox(wrapNodeOutput([label], pose, 1));
}

/** Where a label's box starts: the pose's own `x`/`y`, or a `Path` pose's bounds' corner.
 *  `null` for a pose with neither, which gets no label rather than one at NaN. */
function labelAnchorOf(pose: unknown): { x: number; y: number } | null {
  const r = pose as { x?: unknown; y?: unknown } | null;
  if (r && typeof r === 'object' && typeof r.x === 'number' && typeof r.y === 'number') return { x: r.x, y: r.y };
  return isPathLike(pose) ? boundsOfPath(pose) : null;
}

/**
 * The box {@link defaultDrawOne}'s output for `node` fits in — the matched
 * painter's `bounds` — or `null` when it has none, or when the kit's `data.label`
 * overlay adds text nothing bounds cheaply, or an inherited stroke with no
 * `ctx.inherited` to say what it takes. The scene slot's `cull` reads it to
 * skip painting nodes the view cannot see.
 */
export function defaultPaintBounds<TData, TLayer extends string, TPose>(
  node: Node<TData, TLayer, TPose>,
  pose: TPose,
  view: View,
  ctx?: Pick<NodePaintCtx, 'inherited' | 'shapes' | 'derivedPath' | 'rung'>,
): Bounds | null {
  const reach = readingBounds(view);
  const scaleView = reach?.view ?? view;
  const rung = ctx?.rung;
  if (rung !== undefined && rung !== 'full') {
    // As `defaultDrawOne` paints each: the pose box, nothing, a rung's own paint by its own bounds, and the full
    // paint for a rung of a ladder that paints nothing of its own, or a name no ladder knows.
    if (rung === 'box') return lodBoxBounds(pose);
    if (rung === 'none') {
      const at = lodBoxBounds(pose);
      return at ? { x: at.x, y: at.y, width: 0, height: 0 } : NOTHING;
    }
    const own = findNodeShape(node, ctx?.shapes)?.ladder?.rungs.find((r) => r.id === rung);
    if (own?.paint) {
      const scales = screenScalesOf(scaleView, pose);
      const context = { ...scales, inherited: ctx?.inherited, shapes: ctx?.shapes, derivedPath: ctx?.derivedPath };
      const drawn = own.bounds?.(node as never, pose, reach ? reach.context(context, own.boundsShrinkWithZoom) : context) ?? null;
      const box = node.kind === 'group' && drawn !== null ? groupBoxBounds(node.data, pose, scales) : null;
      return box === null || drawn === null ? drawn : unionRects([drawn, box]);
    }
  }
  const data = node.data as { stroke?: unknown } | null;
  if (overlaidLabelOf(node) !== undefined && !painterOf(node, ctx?.shapes)?.drawsLabel) return null;
  const inherited = ctx?.inherited;
  if (node.kind === 'group') return groupBoxBounds(node.data, pose, screenScalesOf(scaleView, pose));
  if (data?.stroke === INHERIT && inherited === undefined) return null;
  const context = { ...screenScalesOf(scaleView, pose), inherited, shapes: ctx?.shapes, derivedPath: ctx?.derivedPath };
  if (!reach) return findShapeBounds(node, pose, context);
  const painter = findNodeShape(node, ctx?.shapes);
  return painter?.bounds?.(node, pose, reach.context(context, painter.boundsShrinkWithZoom)) ?? null;
}

/** How the view, after the pose's own frame, scales the frame the painter draws in: the geometric mean of its
 *  stretches, and the least, which a `{ px }` stroke is widest at. A frame that squashes an axis widens a
 *  screen-sized stroke along it as much as zooming out would. */
function screenScalesOf(view: View, pose: unknown): { scale: number; leastScale: number } {
  const sx = view.scale.x, sy = view.scale.y;
  const f = poseFrameOf(pose);
  if (f === null) return { scale: Math.sqrt(Math.abs(sx * sy)), leastScale: Math.min(Math.abs(sx), Math.abs(sy)) };
  const a = sx * f[0], b = sy * f[1], c = sx * f[2], d = sy * f[3];
  const det = Math.abs(a * d - b * c);
  const sum = a * a + b * b + c * c + d * d;
  const most = Math.sqrt((sum + Math.sqrt(Math.max(0, sum * sum - 4 * det * det))) / 2);
  return { scale: Math.sqrt(det), leastScale: most > 0 ? det / most : 0 };
}

/**
 * {@link defaultPaintBounds}, or for a group that paints nothing of its own, its box: a
 * visibility index places such a group there rather than everywhere, since it paints nowhere.
 */
export function defaultReachBounds<TData, TLayer extends string, TPose>(
  node: Node<TData, TLayer, TPose>,
  pose: TPose,
  view: View,
  ctx?: Pick<NodePaintCtx, 'inherited' | 'shapes' | 'derivedPath' | 'rung'>,
): Bounds | null {
  const b = defaultPaintBounds(node, pose, view, ctx);
  if (b !== null || node.kind !== 'group') return b;
  const rung = ctx?.rung;
  if (rung !== undefined && rung !== 'full' && rung !== 'box' && rung !== 'none'
    && findNodeShape(node, ctx?.shapes)?.ladder?.rungs.some((r) => r.id === rung && r.paint !== undefined)) return null;
  const data = node.data as { label?: string; text?: string } | null;
  return data?.label && data.text == null ? null : poseBoxBounds(pose, null, undefined);
}

/**
 * `defaultPaintBounds` when `drawOne` is `defaultDrawOne`, and nothing
 * otherwise: a painter's box says nothing about what a replacement
 * `drawOne` paints.
 */
export function paintBoundsFor<TData, TLayer extends string, TPose>(
  drawOne: unknown,
): typeof defaultPaintBounds<TData, TLayer, TPose> | undefined {
  return drawOne === defaultDrawOne ? defaultPaintBounds : undefined;
}

const UNBOUNDED = (): null => null;

/** What bounds a tiled layer's paint: the painter's own `paintBounds`, the default painter's, or nothing, so that
 *  an edit under a painter that does not say where it reaches bakes every tile again. */
export function tilePaintBounds<TData, TLayer extends string, TPose>(
  drawOne: unknown, paintBounds: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose> | undefined,
): PaintBoundsFn<Node<TData, TLayer, TPose>, TPose> {
  return paintBounds ?? paintBoundsFor<TData, TLayer, TPose>(drawOne) ?? UNBOUNDED;
}

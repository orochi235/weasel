import { boundsOfPath, isPathMove, pathMapFor, PATH_C, PATH_Q, resolveCorners, type Path } from '@weasel-js/geom';
import { resolveScreenLength, type Stroke } from '@weasel-js/paint';
import {
  alignedRibbonStroke, markerGeneration, markerHeads, markerOf, markerPolylines, markerReach, paintedMarkerParts, strokeMetricOf, ribbonAligns, strokeInsets,
  strokePolylines, tessellateStroke, widthHasInk,
  type InsetLength, type ScreenSpace, type StrokeSpaces,
} from '@weasel-js/stroke';
import { worldFlattenTolerance, resolveStrokeLengths, type GlMat3, type StrokedPathCommand } from '@weasel-js/renderer';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { nodeMemo } from 'core/scene/nodeState/nodeMemo';
import type { NodeInkCtx } from 'canvas/shapeTrait/NodeShape';
import { strokeOutsetPerAxis } from './nodePaint';

/**
 * The box `stroke` covers along `path`, from the ribbon the renderer draws:
 * joins, caps, dashes, and per-vertex widths as tessellated, and marker heads.
 * An inner stroke stays inside the path, and one with no paint covers only the
 * heads with a paint of their own. An outer one is measured along the shifted
 * rect where the renderer strokes that, and as the centered ribbon twice as
 * wide it is cut from elsewhere. `null` when the stroke paints nothing.
 *
 * With `screen` (see `NodeInkCtx.screen`), each screen-sized part is built the
 * way the renderer builds it under that map, so a `{ px }` stroke is exact in
 * every direction; without, it is resolved at `scale`.
 */
export function strokedBounds(path: Path, stroke: Stroke, scale: number, screen?: ScreenMap): Bounds | null {
  const { sized, spaces } = onScreen(path, stroke, screen ?? [scale, 0, 0, scale]);
  const width = resolveScreenLength(sized.width ?? 1, 1);
  if (!widthHasInk(width)) return null;
  const box = new Box();
  const align = stroke.align ?? 'center';
  const tolerance = flattenFor(path, scale, screen, stroke);
  if (align !== 'inner' && stroke.paint != null) {
    const insets = strokeInsets(sized, width);
    const mesh = tessellateStroke(
      path,
      ribbonAligns(path, sized, spaces.ribbon?.metric) ? sized : alignedRibbonStroke(sized),
      {
        flattenTolerance: tolerance.flatten,
        startInset: insetIn(insets.start, spaces.start, spaces.ribbon),
        endInset: insetIn(insets.end, spaces.end, spaces.ribbon),
        ...(spaces.ribbon ? { metric: spaces.ribbon.metric } : {}),
      },
    );
    const v = mesh.vertices;
    const ox = mesh.origin?.x ?? 0, oy = mesh.origin?.y ?? 0;
    for (let i = 0; i + 1 < v.length; i += 2) box.add(v[i]! + ox, v[i + 1]! + oy, tolerance.pad);
  }
  for (const { entry, path: head, size, space } of markerHeads(path, sized, width, tolerance.flatten, spaces)) {
    const parts = paintedMarkerParts(entry, stroke);
    if (!parts.fill && !parts.outline) continue;
    const b = boundsOfPath(head);
    const pad = parts.outline && entry.outline ? (entry.outline.width * size) / 2 : 0;
    const metric = space?.metric;
    const padX = metric ? pad * Math.hypot(metric.r, metric.q) : pad;
    const padY = metric ? pad * Math.hypot(metric.q, metric.p) : pad;
    box.add(b.x, b.y, padX, padY);
    box.add(b.x + b.width, b.y + b.height, padX, padY);
  }
  return box.bounds();
}

/** Below this fraction of a coordinate's magnitude, float32 has no more to say: half its 24-bit significand's last place. */
const FINEST = 2 ** -24;

/**
 * The tolerance to flatten `path` to for its box, and how far to grow the box
 * so a coarser one still holds every point it would have. A curve with
 * coordinates near 1e30 flattened to a pixel split as finely as flattening
 * goes, tens of thousands of pieces each, to place points far finer than its
 * own float32 coordinates are.
 */
function flattenFor(path: Path, scale: number, screen: ScreenMap | undefined, stroke: Stroke): { flatten: number; pad: number } {
  // Match the renderer's tolerance at device pixel ratio 1.
  const view = worldFlattenTolerance(undefined, screenMatrix(screen ?? [scale, 0, 0, scale]));
  const local = path.kind === 'polygon' && path.origin ? { ...path, origin: { x: 0, y: 0 } } : path;
  const b = boundsOfPath(local);
  const size = Math.max(Math.abs(b.x), Math.abs(b.y), Math.abs(b.x + b.width), Math.abs(b.y + b.height));
  const finest = size * FINEST;
  if (!Number.isFinite(finest) || finest <= view) return { flatten: view, pad: 0 };
  const rounded = stroke.cap === 'round' || stroke.join === 'round';
  return { flatten: finest, pad: rounded || hasCurves(local) ? finest : 0 };
}

function hasCurves(path: Path): boolean {
  return path.kind === 'polygon' && resolveCorners(path).commands.some((command) => command === PATH_C || command === PATH_Q);
}

/** `[a, b, c, d]`: a frame's linear map to screen pixels. */
export type ScreenMap = readonly [number, number, number, number];

function screenMatrix([a, b, c, d]: ScreenMap): GlMat3 {
  return new Float32Array([a, b, 0, c, d, 0, 0, 0, 1]) as GlMat3;
}

function onScreen(path: Path, stroke: Stroke, screen: ScreenMap): { sized: Stroke; spaces: StrokeSpaces } {
  const { cmd, spaces } = resolveStrokeLengths(screenMatrix(screen), { kind: 'path', path, stroke } as StrokedPathCommand);
  return { sized: cmd.stroke as Stroke, spaces };
}

/** `length`, measured in `head`'s space, as the tessellator reads it. */
function insetIn(length: number, head: ScreenSpace | undefined, ribbon: ScreenSpace | undefined): InsetLength {
  return head?.metric === ribbon?.metric ? length : { length, metric: head?.metric ?? null };
}

class Box {
  private x0 = Infinity;
  private y0 = Infinity;
  private x1 = -Infinity;
  private y1 = -Infinity;
  add(x: number, y: number, padX: number, padY = padX): void {
    this.x0 = Math.min(this.x0, x - padX);
    this.y0 = Math.min(this.y0, y - padY);
    this.x1 = Math.max(this.x1, x + padX);
    this.y1 = Math.max(this.y1, y + padY);
  }
  bounds(): Bounds | null {
    return this.x0 === Infinity ? null : { x: this.x0, y: this.y0, width: this.x1 - this.x0, height: this.y1 - this.y0 };
  }
}

const DRAWN_SLOT = 'shape:drawn';

interface StrokeBoundsKey {
  stroke: Stroke | null;
  scale: number;
  screen: ScreenMap | undefined;
  generation: number;
}

function strokeBoundsKey(stroke: Stroke, scale: number, screen: ScreenMap | undefined): StrokeBoundsKey {
  return { stroke, scale, screen, generation: markerGeneration() };
}

function sameStrokeBoundsKey(a: StrokeBoundsKey | undefined, b: StrokeBoundsKey): boolean {
  return a !== undefined && a.stroke === b.stroke && a.scale === b.scale
    && a.generation === b.generation && sameMap(a.screen, b.screen);
}

interface DrawnRecord {
  width: number;
  height: number;
  key?: StrokeBoundsKey;
  /** Relative to the pose's top-left, so a move reuses it. */
  box: Bounds | null;
}

/** How an outline inscribed in its pose box meets the box: a rect's sides lie on it, an ellipse's curve
 *  touches it, and a `'sharp'` outline (a polygon, a star) has corners sharper than a right angle. */
export type PoseOutline = 'rect' | 'ellipse' | 'sharp';

/**
 * The box `stroke` covers along an `outline` inscribed in the pose box, `pathAt(pose)`: the pose box grown by
 * an even outset where that is exact, and measured from the ribbon where something sticks out of it.
 */
export function poseOutlineDrawnBounds(
  node: { data?: unknown },
  pose: Bounds,
  stroke: Stroke | null,
  ctx: NodeInkCtx | undefined,
  outline: PoseOutline,
  pathAt: (pose: Bounds) => Path,
): Bounds {
  if (stroke === null) return normalized(pose);
  const box = outline === 'sharp' || reachesUnevenly(stroke)
    ? strokedPoseBox(node, pose, stroke, ctx, pathAt)
    : outsetPoseBox(pose, stroke, ctx);
  if (stroke.cap !== 'square') return box;
  if (reachesUnevenly(stroke) || outline === 'sharp') return box;
  if (outline === 'rect' && perpendicularStrokeAxes(stroke, ctx?.screen)) return box;
  return union(box, capReach(pathAt(pose), stroke, ctx));
}

function perpendicularStrokeAxes(stroke: Stroke, screen: ScreenMap | undefined): boolean {
  if (!screen || typeof stroke.width !== 'object') return true;
  const [a, b, c, d] = screen;
  return Math.abs(a * c + b * d) <= Number.EPSILON * Math.hypot(a, b) * Math.hypot(c, d);
}

/**
 * The box every round or square cap a trim could open on `path` stays inside: an animated trim is never seen here.
 * A round cap is a disc of the ribbon's reach, which a beveled corner stands inside of; a square cap's corner stands
 * half the width along the tangent past the ribbon's edge, so √2 times the ribbon's reach.
 * A rect's caps stay inside its even outset when its sides are perpendicular in stroke space.
 */
function capReach(path: Path, stroke: Stroke, ctx: NodeInkCtx | undefined): Bounds {
  const { markerStart: _s, markerMid: _m, markerEnd: _e, ...line } = stroke;
  const r = variableCapOutset(path, line, ctx) ?? strokeOutsetPerAxis(line, ctx);
  const b = boundsOfPath(path);
  const k = stroke.cap === 'square' ? Math.SQRT2 : 1;
  const x = r.x * k, y = r.y * k;
  return { x: b.x - x, y: b.y - y, width: b.width + 2 * x, height: b.height + 2 * y };
}

function variableCapOutset(path: Path, stroke: Stroke, ctx: NodeInkCtx | undefined): { x: number; y: number } | null {
  const screen = ctx?.screen;
  if (!screen || typeof stroke.width !== 'object' || !stroke.vertexWidths?.length) return null;
  const { sized, spaces } = onScreen(path, stroke, screen);
  const ribbon = spaces.ribbon;
  if (!ribbon) return null;
  const { metric } = ribbon;
  const width = resolveScreenLength(sized.width ?? 1, 1);
  const { polylines } = strokePolylines(path, sized, width, flattenFor(path, ctx.scale ?? 1, screen, stroke).flatten, metric);
  let reach = 0;
  for (const line of polylines) {
    if (!line.widths) reach = Math.max(reach, width / 2);
    else {
      for (let i = 0; i < line.widths.length; i++) {
        reach = Math.max(reach, line.widths[i]! / 2 + Math.abs(line.offsets?.[i] ?? 0));
      }
    }
  }
  const radius = reach * (stroke.align === 'outer' ? 2 : 1);
  return { x: radius * Math.hypot(metric.r, metric.q), y: radius * Math.hypot(metric.q, metric.p) };
}

function union(a: Bounds, b: Bounds): Bounds {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
}

/** Whether `stroke`'s reach past a smooth closed outline is uneven: a marker head, a width that varies along it
 *  or, from a nib, with its direction, a dash, or a square cap on an end a trim opens. */
function reachesUnevenly(stroke: Stroke): boolean {
  if (stroke.markerStart !== undefined || stroke.markerMid !== undefined || stroke.markerEnd !== undefined) return true;
  if (stroke.nib !== undefined || (stroke.vertexWidths?.length ?? 0) > 0) return true;
  return (stroke.dash?.length ?? 0) > 0 || (stroke.cap === 'square' && stroke.trim !== undefined);
}

/** The pose box grown by a uniform stroke outset: exact for a rect or an
 *  ellipse, whose stroke reaches the same distance past the box on every side. */
export function outsetPoseBox(pose: Bounds, stroke: Stroke | null, ctx: NodeInkCtx | undefined): Bounds {
  const box = normalized(pose);
  if (!stroke) return box;
  const r = strokeOutsetPerAxis(stroke, ctx);
  return { x: box.x - r.x, y: box.y - r.y, width: box.width + 2 * r.x, height: box.height + 2 * r.y };
}

/**
 * The pose box together with what `stroke` covers along `pathAt(pose)`,
 * memoized per node on the pose's size, the stroke and the view scale: a drag that only
 * moves the node does not stroke it again.
 */
export function strokedPoseBox(
  node: { data?: unknown },
  pose: Bounds,
  stroke: Stroke | null,
  ctx: NodeInkCtx | undefined,
  pathAt: (pose: Bounds) => Path,
): Bounds {
  const box = normalized(pose);
  if (stroke === null) return box;
  const scale = ctx?.scale ?? 1;
  const screen = ctx?.screen;
  const key = strokeBoundsKey(stroke, scale, screen);
  const held = nodeMemo(node, DRAWN_SLOT, undefined, (): DrawnRecord => ({ width: NaN, height: NaN, box: null }));
  if (held.width !== pose.width || held.height !== pose.height || !sameStrokeBoundsKey(held.key, key)) {
    const at = { x: 0, y: 0, width: pose.width, height: pose.height };
    held.width = pose.width;
    held.height = pose.height;
    held.key = key;
    held.box = drawnStrokeBounds(pathAt(at), stroke, scale, screen);
  }
  if (held.box === null) return box;
  const x0 = Math.min(box.x, pose.x + held.box.x);
  const y0 = Math.min(box.y, pose.y + held.box.y);
  const x1 = Math.max(box.x + box.width, pose.x + held.box.x + held.box.width);
  const y1 = Math.max(box.y + box.height, pose.y + held.box.y + held.box.height);
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** The envelope of the heads a trim can slide along the outline. A mid head stays at its own anchor. */
function endMarkerEnvelope(path: Path, stroke: Stroke, scale: number, screen?: ScreenMap): Bounds | null {
  const width = stroke.width ?? 1;
  if (!widthHasInk(typeof width === 'object' ? width.px : width)) return null;
  const visible = (ref: Stroke['markerEnd']) => {
    const entry = markerOf(ref);
    if (entry === undefined) return undefined;
    const { fill, outline } = paintedMarkerParts(entry, stroke);
    return fill || outline ? ref : undefined;
  };
  const markerStart = visible(stroke.markerStart);
  const markerEnd = visible(stroke.markerEnd);
  if (markerStart === undefined && markerEnd === undefined) return null;
  const [a, b, c, d] = screen ?? [scale, 0, 0, scale];
  const metric = strokeMetricOf(a, b, c, d);
  const { world, px } = markerReach({ ...stroke, markerStart, markerMid: undefined, markerEnd }, metric.scale);
  const det = Math.abs(a * d - b * c);
  const padX = world + (det > 0 ? px * Math.hypot(c, d) / det : 0);
  const padY = world + (det > 0 ? px * Math.hypot(a, b) / det : 0);
  const tolerance = flattenFor(path, scale, screen, stroke).flatten;
  const runs = markerPolylines(path, stroke, resolveScreenLength(width, metric.scale), tolerance);
  const envelope = new Box();
  const pad = hasCurves(path) ? tolerance : 0;
  for (const { closed, points, origin } of runs) {
    if (closed || points.length < 4) continue;
    for (let i = 0; i < points.length; i += 2) {
      envelope.add(points[i]! + (origin?.x ?? 0), points[i + 1]! + (origin?.y ?? 0), padX + pad, padY + pad);
    }
  }
  return envelope.bounds();
}

/** The whole ribbon and the envelope of the caps and heads a trim can move along it. */
function drawnStrokeBounds(path: Path, stroke: Stroke, scale: number, screen: ScreenMap | undefined): Bounds | null {
  const { trim: _trim, ...whole } = stroke;
  const wholeBox = strokedBounds(path, whole, scale, screen);
  const headBox = endMarkerEnvelope(path, stroke, scale, screen);
  const box = wholeBox && headBox ? union(wholeBox, headBox) : wholeBox ?? headBox;
  const capped = stroke.cap === 'round' || stroke.cap === 'square';
  if (box === null || !capped || stroke.paint == null || stroke.align === 'inner') return box;
  return union(box, capReach(path, stroke, { scale, ...(screen ? { screen } : {}) }));
}

interface PathStrokedRecord {
  key: StrokeBoundsKey;
  box: Bounds | null;
}

const PATH_STROKED = new WeakMap<Path, PathStrokedRecord>();

/**
 * The box `stroke` can cover along `path` under any trim, kept per path, which is immutable, on the stroke, the
 * scale and the screen map: a snap reads the drawn box of every candidate on each pointer move, and a node that
 * stays put keeps its path.
 */
export function strokedPathBounds(path: Path, stroke: Stroke, scale: number, screen?: ScreenMap): Bounds | null {
  const key = strokeBoundsKey(stroke, scale, screen);
  const held = PATH_STROKED.get(path);
  if (held && sameStrokeBoundsKey(held.key, key)) return held.box;
  const box = drawnStrokeBounds(path, stroke, scale, screen);
  PATH_STROKED.set(path, { key, box });
  return box;
}

const MOVED_SLOT = 'shape:posed-path-stroked';

/** The last path a node was posed as whose stroked box was measured, and what it was measured with. */
interface MeasuredPath {
  path: Path | null;
  key?: StrokeBoundsKey;
  box: Bounds | null;
}

/**
 * {@link strokedPathBounds} for `path`, the outline `node` is posed as: when it is a move of the last
 * one measured, under the same stroke, scale and screen map, that box is moved with it rather than
 * stroked again, so a drag of many paths measures none of them per frame.
 */
export function strokedPosePathBounds(
  node: { data?: unknown }, path: Path, stroke: Stroke, scale: number, screen?: ScreenMap,
): Bounds | null {
  const key = strokeBoundsKey(stroke, scale, screen);
  const held = PATH_STROKED.get(path);
  if (held && sameStrokeBoundsKey(held.key, key)) return held.box;
  const last = nodeMemo(node, MOVED_SLOT, undefined, (): MeasuredPath => ({ path: null, box: null }));
  if (last.path && sameStrokeBoundsKey(last.key, key)) {
    const m = pathMapFor(last.path, path);
    if (m && isPathMove(m)) {
      const box = last.box && { ...last.box, x: last.box.x + m[4], y: last.box.y + m[5] };
      PATH_STROKED.set(path, { key, box });
      return box;
    }
  }
  const box = strokedPathBounds(path, stroke, scale, screen);
  Object.assign(last, { path, key, box });
  return box;
}

function sameMap(m: ScreenMap | undefined, n: ScreenMap | undefined): boolean {
  if (m === n) return true;
  return !!m && !!n && m[0] === n[0] && m[1] === n[1] && m[2] === n[2] && m[3] === n[3];
}

function normalized(pose: Bounds): Bounds {
  return {
    x: Math.min(pose.x, pose.x + pose.width),
    y: Math.min(pose.y, pose.y + pose.height),
    width: Math.abs(pose.width),
    height: Math.abs(pose.height),
  };
}

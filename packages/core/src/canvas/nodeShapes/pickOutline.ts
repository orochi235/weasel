/**
 * Whether one painted outline covers a world point: its fill, and its
 * stroke's reach, over only the stretch a trim draws.
 */
import {
  defaultOpenFill, asPolygonPath, pathContainsPoint, pathThroughPoseFrame, poseFrameOf, strokeHitTest,
  type Affine, type CurveSpan, type Path, type Scale2,
} from '@weasel-js/geom';
import { resolveScreenLength, type Stroke, type StrokeTrim } from '@weasel-js/paint';
import { markerGeneration, markerPlacements, paintedMarkerParts, trimSpan } from '@weasel-js/stroke';
import { hasSlop, slopForStrokeHit, widenSlop, type PickSlop } from 'core/viewport/screenSlop';
import { strokePartsOfLocal, strokeRegionOfLocal } from 'domains/paths/strokeRegion';
import type { NodeInk } from '../shapeTrait/nodeShapeTypes';

/** A trimmed stroke's outline in world, and the stretch of it that is drawn; `span` null draws nothing. */
export interface TrimmedOutline {
  drawn: Path;
  span: CurveSpan | null;
}

/** What a pick reads besides the point. */
export interface PickReach {
  tolerance?: PickSlop;
  scale?: number;
}

/**
 * Where `trim` draws along `local`, the outline as the painter strokes it, once
 * the pose frame carries it to `world`. The ribbon measures before the frame,
 * so the span is resolved on `local`; its curve positions name the same points
 * on the world outline, which the frame carries command for command, rounding
 * corners first wherever it does not keep their shape.
 */
export function trimmedOutline(local: Path, world: Path, pose: unknown, trim: StrokeTrim): TrimmedOutline {
  // A rect goes through as a polygon: a mirrored rect would come out restarted.
  const drawn = poseFrameOf(pose) === null && local.kind !== 'rect' ? world : pathThroughPoseFrame(asPolygonPath(local), pose);
  return { drawn, span: trimSpan(local, trim) };
}

/**
 * Does the outline `fill` (world), inked as `ink`, cover (x, y)? The stroke
 * reaches a different distance on each side, so which side the point is on
 * picks the reach; `tolerance` also makes a filled shape grabbable a few
 * pixels outside its edge. `trimmed` limits the stroke's reach to its span.
 */
export function inkCovers(
  fill: Path, ink: NodeInk, trimmed: TrimmedOutline | undefined, x: number, y: number, opts: PickReach,
): boolean {
  if (!ink.filled && !inkReaches(ink)) return false;
  const inside = pathContainsPoint(fill, x, y);
  if (ink.filled && inside) return true;
  // A stroke with no paint draws only its heads, so only they are grabbable.
  if (ink.stroke && ink.stroke.paint == null) {
    return headsCover(trimmed?.drawn ?? fill, ink.stroke, ink, x, y, opts)
      || (ink.filled && outlineWithin(fill, x, y, 0, opts.tolerance));
  }
  const slop = widenSlop(opts.tolerance, (inside ? ink.insetPx : ink.outsetPx) ?? 0, opts.scale);
  const reach = inside ? ink.inset : ink.outset;
  if (trimmed === undefined) return outlineWithin(fill, x, y, reach, slop);
  if (trimmed.span && outlineWithin(trimmed.drawn, x, y, reach, slop, trimmed.span)) return true;
  // A fill's edge is grabbable by the tolerance alone, all the way round.
  return ink.filled && outlineWithin(fill, x, y, 0, opts.tolerance);
}

/** Whether a fill or its edge is inside point-pick tolerance. */
export function fillCovers(fill: Path, x: number, y: number, tolerance: PickSlop | undefined): boolean {
  return pathContainsPoint(fill, x, y) || outlineWithin(fill, x, y, 0, tolerance);
}

/** The painted dash region, with pick slop around its boundary and any fill. */
export function dashedInkCovers(
  region: () => Path, fill: Path, ink: NodeInk, x: number, y: number, opts: PickReach,
): boolean {
  if (ink.filled && fillCovers(fill, x, y, opts.tolerance)) return true;
  const drawn = region();
  return pathContainsPoint(drawn, x, y) || outlineWithin(drawn, x, y, 0, opts.tolerance);
}

/** The view scale a stroke's region is built at: a screen tolerance's own, else `opts.scale`. */
export function dashScaleOf(opts: PickReach): DashScale {
  const slop = opts.tolerance;
  return typeof slop === 'object' ? (slop.toScreen ? { toScreen: slop.toScreen } : slop.scale) : opts.scale;
}
export type DashScale = number | Scale2 | { toScreen: Affine } | undefined;

/** Whether two such scales build the same region. */
export function sameDashScale(a: DashScale, b: DashScale): boolean {
  if (typeof a === 'object' && typeof b === 'object') {
    if ('toScreen' in a) {
      if (!('toScreen' in b)) return false;
      const [ax, ay, bx, by] = a.toScreen;
      return ax === b.toScreen[0] && ay === b.toScreen[1] && bx === b.toScreen[2] && by === b.toScreen[3];
    }
    return !('toScreen' in b) && a.x === b.x && a.y === b.y;
  }
  return a === b;
}

/** The ambient geometry settings shared by cached dashed stroke regions. */
export function dashRegionGeneration(): number {
  return markerGeneration() * 2 + Number(defaultOpenFill() === 'close');
}

/** The world region `stroke` paints along `local` under `pose`'s frame, at the view scale `scale`. */
function strokeScale(scale: DashScale) {
  return typeof scale === 'object' && 'toScreen' in scale ? scale : { scale };
}

export function dashedRegion(local: Path, pose: unknown, stroke: Stroke, scale: DashScale): Path {
  return strokeRegionOfLocal(local, stroke, poseFrameOf(pose), strokeScale(scale));
}

/** The world regions of the heads that paint themselves, all a `stroke` with no paint of its own draws. */
export function headRegions(local: Path, pose: unknown, stroke: Stroke, scale: DashScale): Path[] {
  return strokePartsOfLocal(local, stroke, poseFrameOf(pose), strokeScale(scale)).flatMap((p) => (p.paint === 'line' ? [] : [p.path]));
}

/** Test marker outlines in the same affine metric as the copied stroke. */
export function copiedHeadsCover(
  local: Path, pose: unknown, stroke: Stroke, ink: NodeInk, x: number, y: number, opts: PickReach,
): boolean {
  const fill = pathThroughPoseFrame(local, pose);
  if (ink.filled && fillCovers(fill, x, y, opts.tolerance)) return true;
  return headRegions(local, pose, stroke, dashScaleOf(opts)).some((head) =>
    pathContainsPoint(head, x, y) || outlineWithin(head, x, y, 0, opts.tolerance));
}

/** Whether `ink` puts anything down along the outline. */
export function inkReaches(ink: NodeInk): boolean {
  return ink.outset > 0 || ink.inset > 0 || (ink.outsetPx ?? 0) > 0 || (ink.insetPx ?? 0) > 0;
}

function outlineWithin(
  path: Path, x: number, y: number, reach: number, slop: PickSlop | undefined, span?: CurveSpan,
): boolean {
  const { extra, opts: hit } = slopForStrokeHit(slop);
  const r = reach + extra;
  return (r > 0 || hasSlop(slop)) && strokeHitTest(path, x, y, r, span ? { ...hit, span } : hit);
}

/** Whether (x, y) is within the heads' reach of one of `stroke`'s painted heads on `path`. */
function headsCover(path: Path, stroke: Stroke, ink: NodeInk, x: number, y: number, opts: PickReach): boolean {
  const scale = opts.scale ?? 1;
  const w = stroke.width ?? 1;
  const width = typeof w === 'object' ? w.px / (Math.abs(scale) > 0 ? Math.abs(scale) : 1) : resolveScreenLength(w, scale);
  const sites = markerPlacements(path, stroke, width, undefined).filter(({ entry }) => {
    const parts = paintedMarkerParts(entry, stroke);
    return parts.fill || parts.outline;
  });
  if (sites.length === 0) return false;
  const origin = path.kind === 'polygon' ? path.origin : undefined;
  const slop = widenSlop(opts.tolerance, ink.outsetPx ?? 0, opts.scale);
  return sites.some((at) => {
    const dx = x - (at.x + (origin?.x ?? 0)), dy = y - (at.y + (origin?.y ?? 0));
    if (typeof slop === 'object') {
      const s = slop.scale;
      return Math.hypot(dx * s.x, dy * s.y) <= slop.px + ink.outset * Math.min(Math.abs(s.x), Math.abs(s.y));
    }
    return Math.hypot(dx, dy) <= ink.outset + (slop ?? 0);
  });
}

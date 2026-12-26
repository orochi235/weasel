/**
 * `kneadPath` — one dab of the Knead brush: the outline under a round brush
 * moved along the brush's motion, most at its center and not at all at its rim.
 */
import { nearestOnCubic, nearestOnSegment } from '../nearest';
import type { PolygonPath } from '../path';
import { insertAnchorOnSegment, translateAnchorBy, type AnchorSet } from './anchorEdits';
import { editAnchorSetTracked, type PointOrigin } from './anchorOrigins';
import { anchorOriginsOf, pointOriginsOf } from './anchorValues';
import { countPathAnchors, isStraightSegment, segmentEnds, type PenAnchor } from './anchors';
import { anchorRange, carryCorners } from './cornerCarry';
import { CORNER_RESTORE_TOLERANCE, cornerTraces, onTrace, restoreCornersTracked } from './cornerRestore';
import { cornerCuts, cornerFrames, resolveCornersWithSources } from './corners';
import type { Point } from './cubicMath';

/** Options for {@link kneadPath}. */
export interface KneadPathOptions {
  /** The brush's center before this dab's motion. */
  center: Point;
  /** How far the brush moved. */
  delta: Point;
  /** The brush's radius, in the path's units; its reach along x when `radiusY` is given. */
  radius: number;
  /** The brush's reach along y, for a brush that is round on a view scaling y apart from x. Default `radius`. */
  radiusY?: number;
  /** How much of `delta` a point under the brush's center moves: `1` all of it. Default 1. */
  strength?: number;
  /**
   * The longest a segment under the brush may be before an anchor is added at its
   * middle, in the path's units, so the brush has points to move where it needs
   * them. Default a third of the smaller of `radius` and `radiusY`; `Infinity` adds none.
   */
  detail?: number;
}

/** Most anchors a single dab may add. */
const MAX_ADDED = 512;

/**
 * `path` with the outline under the brush pushed along `delta`. A point at distance
 * `d` from `center` moves by `delta × strength × (1 − (d/radius)²)²`, and an anchor's
 * handles move with it, so a smooth anchor stays smooth; with `radiusY`, `(d/radius)²` is
 * `(dx/radius)² + (dy/radiusY)²`. First, every segment that
 * passes under the brush and is longer than `detail` is split at its middle until it
 * is not, so a long straight edge bends where the brush meets it. The brush meets the
 * outline as drawn, its corners cut: a corner it pushes, or whose edge it bends right up to
 * the cut, becomes plain curves and loses its live radius, and every other corner keeps its
 * spec. Returns `path` itself when no drawn outline is under the brush. {@link kneadPathTracked} also answers where
 * each point came from.
 */
export function kneadPath(path: PolygonPath, opts: KneadPathOptions): PolygonPath {
  return kneadPathTracked(path, opts).path;
}

/**
 * {@link kneadPath}, answering also where each point of the result came from, as `editAnchorSetTracked` answers for
 * an edit: a point of `path`, or for an anchor the brush added, a blend along the segment it split, marked `made`. A
 * point a corner's cut draws comes from the corner's anchor, so `anchorDataPatch` carries per-anchor widths and colors
 * through it. `origins` names each point of `path` itself when nothing moved.
 */
export function kneadPathTracked(path: PolygonPath, opts: KneadPathOptions): { path: PolygonPath; origins: (PointOrigin | null)[] } {
  const unmoved = () => ({ path, origins: Array.from({ length: path.coords.length >> 1 }, (_, a) => ({ a, b: a, t: 0 })) });
  const { center, delta } = opts;
  const radius = { x: opts.radius, y: opts.radiusY ?? opts.radius };
  const strength = opts.strength ?? 1;
  if (!(radius.x > 0) || !(radius.y > 0) || strength === 0 || (delta.x === 0 && delta.y === 0)) return unmoved();
  const detail = opts.detail ?? Math.min(radius.x, radius.y) / 3;
  const disturbed: Point[] = [];
  const { path: drawn, sources } = drawnOutline(path);
  const pushed = editAnchorSetTracked(drawn, (set) => {
    refine(set, center, radius, detail);
    const weights = set.anchors.map((sub) => sub.map((a) => weight(a, center, radius) * strength));
    set.anchors.forEach((sub, s) => disturbed.push(...dropDisturbedSpecs(sub, set.closed[s], weights[s])));
    weights.flat().forEach((w, flat) => {
      if (w !== 0) translateAnchorBy(set, flat, delta.x * w, delta.y * w);
    });
    return disturbed.length > 0;
  });
  if (!pushed) return unmoved();
  const whole = cornerTraces(path).filter((t) => !disturbed.some((p) => onTrace(p, t, CORNER_RESTORE_TOLERANCE)));
  const restored = restoreCornersTracked(pushed.path, whole);
  // Per anchor, back through each step: the corners folded back, the push and refine, then the corners cut.
  const pushedFrom = anchorOriginsOf(drawn, pushed.path, pushed.origins);
  const ofSource = (k: number) => sources?.[k] ?? k;
  const anchors = (restored.sources ?? pushedFrom.map((_, k) => k)).map((k): PointOrigin | null => {
    const o = pushedFrom[k];
    if (!o) return null;
    const a = ofSource(o.a), b = ofSource(o.b);
    return { ...o, a, b, t: a === b ? 0 : o.t };
  });
  return { path: restored.path, origins: pointOriginsOf(path, restored.path, anchors) };
}

/** `path` with its corners cut as it draws them, and for each of its anchors the anchor of `path` it belongs to (null
 *  where each is its own). A spec that cuts nothing, as on a smooth anchor, stays on its anchor. */
function drawnOutline(path: PolygonPath): { path: PolygonPath; sources: Uint32Array | null } {
  const { path: drawn, anchorSources } = resolveCornersWithSources(path);
  if (!path.corners) return { path: drawn, sources: anchorSources };
  const uncut = [...path.corners];
  for (const { index, alias, trim } of cornerFrames(path)) {
    if (trim <= 0) continue;
    uncut[index] = null;
    if (alias !== undefined) uncut[alias] = null;
  }
  const carried = carryCorners({ ...path, corners: uncut }, drawn, anchorSources ?? anchorRange(0, countPathAnchors(drawn)));
  // A neighbor's cut that takes the whole edge can leave a turn at the anchor, where the spec would start cutting.
  return { path: cornerCuts(carried).length === 0 ? carried : drawn, sources: anchorSources };
}

/** Take the corner spec off each anchor of `sub` that moves or has a segment to one that does, answering where
 *  those anchors are. */
function dropDisturbedSpecs(sub: readonly PenAnchor[], closed: boolean, weights: readonly number[]): Point[] {
  const n = sub.length;
  const moves = (i: number) => (closed ? weights[(i + n) % n] : weights[i] ?? 0) !== 0;
  return sub.filter((_a, i) => moves(i - 1) || moves(i) || moves(i + 1)).map((a) => {
    delete a.corner;
    return { x: a.x, y: a.y };
  });
}

/** `p` in brush units: measured from `c`, the rim at distance 1. */
const brushPoint = (p: Point, c: Point, radius: Point): Point => ({ x: (p.x - c.x) / radius.x, y: (p.y - c.y) / radius.y });

/** The brush's falloff at `p`: 1 at its center, 0 at its rim and beyond. */
function weight(p: Point, c: Point, radius: Point): number {
  const u = brushPoint(p, c, radius);
  const u2 = u.x * u.x + u.y * u.y;
  return u2 >= 1 ? 0 : (1 - u2) ** 2;
}

/** Split the segments under the brush at their middles until none is longer than
 *  `detail`, adding at most {@link MAX_ADDED} anchors. */
function refine(set: AnchorSet, c: Point, radius: Point, detail: number): void {
  if (!Number.isFinite(detail) || detail <= 0) return;
  let added = 0;
  for (let sub = 0; sub < set.anchors.length; sub++) {
    // Back to front, so a split does not shift the segments still to visit; a
    // split segment's first half is visited again at the same index.
    for (let seg = set.anchors[sub].length - 1; seg >= 0 && added < MAX_ADDED; seg--) {
      const ends = segmentEnds(set.anchors, set.closed, sub, seg);
      if (!ends) continue;
      const hit = nearestBrushPoint(ends.a, ends.b, c, radius);
      if (!hit) continue;
      if (controlLength(ends.a, ends.b) > detail) {
        insertAnchorOnSegment(set, { sub, segIdx: seg, t: 0.5 });
        added++;
        seg += 2;
      } else if (hit.t > 0 && hit.t < 1 && weight(ends.a, c, radius) === 0 && weight(ends.b, c, radius) === 0) {
        // A grazing dab can touch a short span while missing both anchors.
        insertAnchorOnSegment(set, { sub, segIdx: seg, t: hit.t });
        added++;
      }
    }
  }
}

const controls = (a: PenAnchor, b: PenAnchor): [Point, Point, Point, Point] =>
  [a, a.outHandle ?? a, b.inHandle ?? b, b];

/** The length of the segment's control polygon, which is never shorter than the segment. */
function controlLength(a: PenAnchor, b: PenAnchor): number {
  const [p0, p1, p2, p3] = controls(a, b);
  return Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(p2.x - p1.x, p2.y - p1.y)
    + Math.hypot(p3.x - p2.x, p3.y - p2.y);
}

/** Nearest point under the brush, after rejecting control boxes that miss it. Measured in brush units, where the
 *  brush is the unit circle, since scaling each axis maps a segment's control points to the scaled segment's. */
function nearestBrushPoint(a: PenAnchor, b: PenAnchor, c: Point, radius: Point): { t: number } | null {
  const [p0, p1, p2, p3] = controls(a, b).map((p) => brushPoint(p, c, radius)) as [Point, Point, Point, Point];
  const xs = [p0.x, p1.x, p2.x, p3.x];
  const ys = [p0.y, p1.y, p2.y, p3.y];
  if (Math.min(...xs) >= 1 || Math.max(...xs) <= -1 || Math.min(...ys) >= 1 || Math.max(...ys) <= -1) return null;
  const hit = isStraightSegment(a, b)
    ? nearestOnSegment(0, 0, p0.x, p0.y, p3.x, p3.y)
    : nearestOnCubic(0, 0, p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
  return hit.distance < 1 ? hit : null;
}

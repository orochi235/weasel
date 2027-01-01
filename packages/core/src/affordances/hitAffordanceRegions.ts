/**
 * The one affordance hit-test walk: an affordance's `regions()` is the single
 * source of truth for where its chrome is and what a press on it means.
 */

import type { View } from 'core/viewport/view';
import {
  lerp, multiply, pathDistanceToPoint, rectContainsPoint, scale, scaleDelta, screenAngleOf, standoff, strokeHitTest,
  transformPath, translate,
} from '@weasel-js/geom';
import type { ChromeState } from 'core/selection/chromeState';
import {
  angleOf, IDENTITY_TARGET, localToWorld, normalToWorld, pxExtentIn, targetTransformOf, worldToLocal,
  type TargetTransform,
} from 'core/geometry/targetFrame';
import type { Affordance, AffordanceBinding, AffordanceRegion, AnnulusRegionShape, PointRegionShape } from './types';
import type { CursorSpec } from '@weasel-js/cursor';
import { edgeHandlesFit } from 'interactions/gestures/resizeHandles';

/** What the walk found: the region, plus the ids needed to describe it. */
export interface AffordanceRegionHit {
  /** `Affordance.id` — also the chrome-caps visibility id. */
  affordanceId: string;
  /** `AffordanceRegion.id`. */
  regionId: string;
  /** The region itself, so callers can read `hitKind`. */
  region: AffordanceRegion;
  /** The region's cursor at the hit point. */
  cursor?: CursorSpec;
  /** Result of the region's `bind()`, called exactly once. */
  binding: AffordanceBinding;
}

/**
 * Walk affordances for a world-space hit, topmost first.
 *
 * **Across affordances**: order mirrors paint. Affordances are drawn first →
 * last (bottom → top), so the walk runs last → first and stops at the first
 * one that claims the point. Layering wins outright — a nearer region on a
 * lower affordance does not beat a farther one on top of it.
 *
 * **Within an affordance**: the *nearest* hit region wins, ties going to the
 * later-declared one. Regions overlap: the four corner handles of a selection
 * smaller than the hit radius all contain the same click.
 *
 * `isVisible` (when supplied) gates by the same chrome id used at paint time,
 * so chrome that isn't drawn can't be hit either.
 */
export function hitAffordanceRegions(
  affordances: readonly Affordance[],
  wx: number,
  wy: number,
  state: ChromeState,
  view: View,
  isVisible?: (id: string) => boolean,
  ownsVisibleLayer?: (affordanceId: string) => boolean,
): AffordanceRegionHit | null {
  for (let i = affordances.length - 1; i >= 0; i--) {
    const a = affordances[i];
    if (ownsVisibleLayer?.(a.id) === false || isVisible?.(a.id) === false) continue;
    const regions = a.regionsAt ? a.regionsAt(state, wx, wy, view) : a.regions(state, view);
    let best: { region: AffordanceRegion; xf: TargetTransform; d2?: number } | null = null;
    for (let j = 0; j < regions.length; j++) {
      const region = regions[j];
      if (!regionShown(region, isVisible)) continue;
      const xf = transformOf(state, region.targetId);
      if (!hitRegion(region, wx, wy, xf, view)) continue;
      if (best === null) {
        best = { region, xf };
        continue;
      }
      best.d2 ??= regionDistance2(best.region, wx, wy, best.xf, view);
      const d2 = regionDistance2(region, wx, wy, xf, view);
      // `<=` so a later-declared region wins an exact tie, preserving the
      // "later is on top" reading of declaration order.
      if (d2 <= best.d2) best = { region, xf, d2 };
    }
    if (best) {
      const { cursor } = best.region;
      const at = typeof cursor === 'function' ? cursor({ x: wx, y: wy }, view) : cursor;
      return {
        affordanceId: a.id,
        regionId: best.region.id,
        region: best.region,
        ...(at !== undefined ? { cursor: at } : {}),
        binding: best.region.bind(),
      };
    }
  }
  return null;
}

/** Whether a region's own `chromeId` leaves it shown; paint and hit both ask. */
export function regionShown(region: AffordanceRegion, isVisible: ((id: string) => boolean) | null | undefined): boolean {
  return !isVisible || !region.chromeId || isVisible(region.chromeId);
}

/** Squared screen distance from the point to a region's center, or to the
 *  nearest point of an outline, used only to rank regions that all already
 *  contain the point. */
function regionDistance2(
  region: AffordanceRegion,
  wx: number,
  wy: number,
  xf: TargetTransform,
  view: View,
): number {
  const s = region.shape;
  if (s.kind === 'outline') {
    // Carried to the screen about the pointer, so float32 coordinates keep their precision near it.
    const toScreen = multiply(scale(view.scale.x, view.scale.y), multiply(translate(-wx, -wy), xf.toWorld));
    return pathDistanceToPoint(transformPath(s.path, toScreen, { expandCorners: true }), 0, 0) ** 2;
  }
  const w = s.kind === 'point'
    ? pointRegionAnchor(s, xf, view)
    : s.kind === 'annulus'
      ? localToWorld(xf, s.cx, s.cy)
      : localToWorld(xf, s.x + s.width / 2, s.y + s.height / 2);
  // On screen, as the hit squares are tested: a world distance misranks under non-uniform zoom.
  const d = scaleDelta(w.x - wx, w.y - wy, view.scale);
  return d.x * d.x + d.y * d.y;
}

// ─── Transform helpers ──────────────────────────────────────────────────────

export { angleOf, localToWorld, type TargetTransform };

/** The frame `targetId`'s bounds are drawn in; identity for no target. */
export function transformOf(state: ChromeState, targetId: string | null): TargetTransform {
  if (targetId === null) return IDENTITY_TARGET;
  return targetTransformOf(state.boundsOf(targetId));
}

// ─── Shape resolution ───────────────────────────────────────────────────────

/** Where a point region sits: its center in world coords, its turn on screen, the half-extent `half` of its square,
 *  and `area`, the convex part of that square that takes a press, as screen offsets from the center: all of it unless
 *  `cornerOf` cuts it. `half` defaults to the hit radius; paint passes its own. */
export function pointRegionFrame(
  shape: PointRegionShape,
  xf: TargetTransform,
  view: View,
  half: number = shape.hitRadiusPx,
): { x: number; y: number; angle: number; half: number; area: { x: number; y: number }[] } {
  const a = pointRegionAnchor(shape, xf, view);
  const angle = shape.turned ? screenAngleOf(angleOf(xf), view.scale) : 0;
  const c = Math.cos(angle), sn = Math.sin(angle);
  let area = [[-half, -half], [half, -half], [half, half], [-half, half]].map(([u, v]) => ({
    x: c * u - sn * v,
    y: sn * u + c * v,
  }));
  const normals = cutNormals(shape, xf, view);
  if (normals.length) {
    const corner = shape.standoff ? localToWorld(xf, shape.x, shape.y) : a;
    const offset = scaleDelta(corner.x - a.x, corner.y - a.y, view.scale);
    for (const n of normals) area = outwardOf(area, n, offset);
  }
  return { x: a.x, y: a.y, angle, half, area };
}

/** The outward screen normals of the body edges a `cornerOf` point is cut along: one per axis the body is small on. */
function cutNormals(shape: PointRegionShape, xf: TargetTransform, view: View): { x: number; y: number }[] {
  const body = shape.cornerOf;
  if (!body) return [];
  // The body in local units that spans four hit radii on screen, per axis.
  const floor = pxExtentIn(SMALL_BODY_RADII * shape.hitRadiusPx, view.scale, xf);
  const onScreen = (local: { x: number; y: number }) => {
    const { nx, ny } = standoff({ x: 0, y: 0 }, normalToWorld(xf, local), 0, view.scale);
    return { x: nx, y: ny };
  };
  return [
    ...(body.width < floor.x ? [onScreen({ x: body.outward.x, y: 0 })] : []),
    ...(body.height < floor.y ? [onScreen({ x: 0, y: body.outward.y })] : []),
  ];
}

/** The part of the convex `area` on the side of the line through the body corner that `n` points to. */
function outwardOf(area: readonly { x: number; y: number }[], n: { x: number; y: number }, offset: { x: number; y: number }): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  area.forEach((p, i) => {
    const q = area[(i + 1) % area.length]!;
    const dp = (p.x - offset.x) * n.x + (p.y - offset.y) * n.y;
    const dq = (q.x - offset.x) * n.x + (q.y - offset.y) * n.y;
    if (dp >= 0) out.push(p);
    if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
      const t = dp / (dp - dq);
      out.push({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });
    }
  });
  return out;
}

/** Slack on an area's edges, in pixels: a press exactly on one, the center of a cut corner included, is in. */
const EDGE_SLACK_PX = 1e-9;

/** Whether the convex `area`, wound as {@link pointRegionFrame} winds it, holds (x, y). */
function areaHolds(area: readonly { x: number; y: number }[], x: number, y: number): boolean {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (let i = 0; i < area.length; i++) {
    const p = area[i]!, q = area[(i + 1) % area.length]!;
    const ex = q.x - p.x, ey = q.y - p.y;
    if (ex * (y - p.y) - ey * (x - p.x) < -EDGE_SLACK_PX * Math.hypot(ex, ey)) return false;
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.min(top, p.y);
    bottom = Math.max(bottom, p.y);
  }
  return x >= left - EDGE_SLACK_PX && x <= right + EDGE_SLACK_PX &&
    y >= top - EDGE_SLACK_PX && y <= bottom + EDGE_SLACK_PX;
}

/** Whether a point region is live in `view`: false for an edge handle whose
 *  body is too small on screen to have room for one (`edgeOf`). A region that
 *  is not live is neither hit nor painted. */
export function pointRegionLive(shape: PointRegionShape, xf: TargetTransform, view: View): boolean {
  return !shape.edgeOf || edgeHandlesFit(shape.edgeOf, xf, view.scale, shape.hitRadiusPx);
}

/** A body under this many hit radii across gives up the part of each corner's
 *  hit square over it, so there is somewhere on it that is not a handle. */
const SMALL_BODY_RADII = 4;

/** A point region's hit area as screen-space corners, around its world center
 *  carried to the screen by `toScreen`. */
export function pointRegionScreenArea(
  shape: PointRegionShape,
  xf: TargetTransform,
  view: View,
  toScreen: (x: number, y: number) => [number, number],
): { x: number; y: number }[] {
  const f = pointRegionFrame(shape, xf, view);
  const [cx, cy] = toScreen(f.x, f.y);
  return f.area.map((p) => ({ x: cx + p.x, y: cy + p.y }));
}

/** A point region's anchor in world coords, its `standoff` applied. */
export function pointRegionAnchor(
  shape: PointRegionShape,
  xf: TargetTransform,
  view: View,
): { x: number; y: number } {
  const a = localToWorld(xf, shape.x, shape.y);
  if (!shape.standoff) return a;
  return standoff(a, normalToWorld(xf, shape.standoff.normal), shape.standoff.px, view.scale);
}

/**
 * An annulus region's effective outer semi-axes, in world units, with the
 * screen-space `minBandPx` floor on band thickness applied. Paint calls it
 * too, so the visible ring and the hoverable ring are the same ring.
 */
export function annulusSemiAxes(
  shape: AnnulusRegionShape,
  view: View,
  /** The target's frame, which decides what a screen pixel is along each of
   *  its axes. */
  xf: TargetTransform = IDENTITY_TARGET,
): { rx: number; ry: number } {
  const bandPx = shape.minBandPx ?? 0;
  if (bandPx === 0) return { rx: shape.rx, ry: shape.ry };
  const band = pxExtentIn(bandPx, view.scale, xf);
  // The band is floored past the inner rect's edge farthest from the center.
  const reachX = Math.max(shape.cx - shape.innerX, shape.innerX + shape.innerWidth - shape.cx);
  const reachY = Math.max(shape.cy - shape.innerY, shape.innerY + shape.innerHeight - shape.cy);
  return {
    rx: Math.max(shape.rx, reachX + band.x),
    ry: Math.max(shape.ry, reachY + band.y),
  };
}

// ─── Per-shape hit-test ─────────────────────────────────────────────────────

export function annulusHasCutout(shape: AnnulusRegionShape): boolean {
  return shape.innerX + shape.innerWidth > shape.innerX && shape.innerY + shape.innerHeight > shape.innerY;
}

export function regionLive(shape: AffordanceRegion['shape'], xf: TargetTransform, view: View): boolean {
  return shape.kind === 'point' ? pointRegionLive(shape, xf, view) : xf.toLocal !== null;
}

function hitRegion(
  region: AffordanceRegion,
  wx: number,
  wy: number,
  xf: TargetTransform,
  view: View,
): boolean {
  if (!regionLive(region.shape, xf, view)) return false;
  if (region.shape.kind === 'point') {
    // Square hit, not circular: the handle a `point` region paints is a
    // square, and a circle leaves its corners unclickable.
    //
    // Compared in screen space: testing it in the target's local frame would
    // stretch it under non-uniform zoom.
    const f = pointRegionFrame(region.shape, xf, view);
    const d = scaleDelta(wx - f.x, wy - f.y, view.scale);
    return areaHolds(f.area, d.x, d.y);
  }
  const local = worldToLocal(xf, wx, wy);
  if (!local) return false;
  if (region.shape.kind === 'outline') {
    const s = region.shape;
    return strokeHitTest(s.path, local.x, local.y, 0, {
      slop: { px: s.hitRadiusPx, transform: multiply(scale(view.scale.x, view.scale.y), xf.toWorld) },
    });
  }
  if (region.shape.kind === 'annulus') {
    const s = region.shape;
    // Outside the inner-rect cutout?
    const insideInner = annulusHasCutout(s) &&
      local.x >= s.innerX && local.x <= s.innerX + s.innerWidth &&
      local.y >= s.innerY && local.y <= s.innerY + s.innerHeight;
    if (insideInner) return false;
    // Inside the outer ellipse? `((x-cx)/rx)² + ((y-cy)/ry)² ≤ 1`.
    const { rx, ry } = annulusSemiAxes(s, view, xf);
    if (rx <= 0 || ry <= 0) return false;
    const ex = (local.x - s.cx) / rx;
    const ey = (local.y - s.cy) / ry;
    return ex * ex + ey * ey <= 1;
  }
  // rect: axis-aligned in local frame.
  const r = region.shape;
  return rectContainsPoint(r, local.x, local.y);
}

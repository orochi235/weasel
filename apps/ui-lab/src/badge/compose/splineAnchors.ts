import { clamp, lerp } from '@weasel-js/geom';
import type { BadgeBase, BadgeOctantSplineBaseParams } from '@weasel-js/ui/components/Badge';
import {
  type BadgeSplineAnchor as Anchor, OCTANT_SPLINE_DEFAULTS, OCTANT_SPLINE_MAX_ANCHORS, OCTANT_SPLINE_MIN_ANCHORS,
  octantBSplineRadius, octantSplineRadius,
} from '@weasel-js/ui/components/Badge/geometry';
import type { Params } from '../params';
import { heldR, snapBetween } from './splineGeometry';

export type SplineAnchor = Anchor;
export type SplineMode = 'octant' | 'quadrant';
type SplineParams = Params;

/** The closest two anchors may sit along the curve when one is inserted between them. */
const INSERT_GAP = 0.01;

function slot(params: SplineParams, axis: 's' | 'r' | 'w', i: number): number {
  return Number(params[`${axis}${i}`] ?? OCTANT_SPLINE_DEFAULTS[`${axis}${i}` as keyof BadgeOctantSplineBaseParams]);
}

export function anchorCount(params: SplineParams): number {
  return clamp(Math.floor(Number(params.count ?? OCTANT_SPLINE_DEFAULTS.count)), OCTANT_SPLINE_MIN_ANCHORS, OCTANT_SPLINE_MAX_ANCHORS);
}

export function splineMode(params: SplineParams): SplineMode {
  return params.mode === 'quadrant' ? 'quadrant' : 'octant';
}

/**
 * `params` with its active slots in order along the curve, as the base sorts them before drawing, so an anchor's
 * index is its slot; `params` itself when they already are.
 */
function inOrder(params: SplineParams): SplineParams {
  const count = anchorCount(params);
  const slots = Array.from({ length: count }, (_, i) => ({
    s: slot(params, 's', i), r: slot(params, 'r', i), w: slot(params, 'w', i),
  }));
  const at = (k: number) => clamp(slots[k]!.s, 0, 1);
  if (slots.every((_, k) => k === 0 || at(k - 1) <= at(k))) return params;
  const sorted = slots.map((anchor, k) => ({ anchor, key: at(k) })).sort((a, b) => a.key - b.key);
  const next: SplineParams = { ...params };
  sorted.forEach(({ anchor }, i) => {
    next[`s${i}`] = anchor.s;
    next[`r${i}`] = anchor.r;
    next[`w${i}`] = anchor.w;
  });
  return next;
}

/**
 * The active anchors in order along the curve, with the two ends pinned to s = 0 and s = 1. In quadrant mode the far
 * end takes the first's radius and weight, whatever its own slots hold, since the base draws it so.
 */
export function readAnchors(bag: SplineParams): SplineAnchor[] {
  const params = inOrder(bag);
  const count = anchorCount(params);
  const quadrant = splineMode(params) === 'quadrant';
  return Array.from({ length: count }, (_, i) => {
    const from = quadrant && i === count - 1 ? 0 : i;
    return {
      s: i === 0 ? 0 : i === count - 1 ? 1 : clamp(slot(params, 's', i), 0, 1),
      r: Math.max(0, slot(params, 'r', from)),
      w: clamp(slot(params, 'w', from), 0, 3),
    };
  });
}

/** The weight between the two of `anchors` either side of `s`, in proportion to where `s` falls between them. */
function weightAt(anchors: readonly SplineAnchor[], s: number): number {
  const k = Math.max(1, anchors.findIndex((anchor) => anchor.s >= s));
  const a = anchors[k - 1]!;
  const b = anchors[k] ?? a;
  const t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
  return Math.round(lerp(a.w, b.w, t) * 10) / 10;
}

/**
 * A new anchor count, with the active anchors spread evenly along the curve and the far end's radius and weight kept
 * in the last slot. Growing, each slot that becomes interior takes the radius `base` draws the current curve at its new
 * position, and the weight its old neighbors have there.
 */
export function withAnchorCount(bag: SplineParams, newCount: number, base: BadgeBase): SplineParams {
  const params = inOrder(bag);
  const n = clamp(Math.floor(newCount), OCTANT_SPLINE_MIN_ANCHORS, OCTANT_SPLINE_MAX_ANCHORS);
  const next: SplineParams = { ...params, count: n };
  for (let i = 0; i < n; i++) next[`s${i}`] = i / (n - 1);
  const end = anchorCount(params) - 1;
  if (end === n - 1) return next;
  next[`r${n - 1}`] = slot(params, 'r', end);
  next[`w${n - 1}`] = slot(params, 'w', end);
  const old = readAnchors(params);
  const radius = splineEvaluator(base, old, splineMode(params));
  for (let i = end; i < n - 1; i++) {
    next[`r${i}`] = heldR(radius(i / (n - 1)));
    next[`w${i}`] = weightAt(old, i / (n - 1));
  }
  return next;
}

/**
 * Anchor `idx` moved to `anchor`. In quadrant mode the two ends are the same
 * point under the 4-fold rotation, so an edit to either one's radius or weight
 * is mirrored to the other.
 */
export function withAnchor(bag: SplineParams, idx: number, anchor: SplineAnchor): SplineParams {
  const params = inOrder(bag);
  const next: SplineParams = { ...params, [`s${idx}`]: anchor.s, [`r${idx}`]: anchor.r, [`w${idx}`]: anchor.w };
  if (splineMode(params) !== 'quadrant') return next;
  const last = anchorCount(params) - 1;
  if (idx === 0) {
    next[`r${last}`] = anchor.r;
    next[`w${last}`] = anchor.w;
  } else if (idx === last) {
    next.r0 = anchor.r;
    next.w0 = anchor.w;
  }
  return next;
}

/** Interior anchor `idx` removed; `params` itself when it is an end or the curve is at its minimum. */
export function withoutAnchor(bag: SplineParams, idx: number): SplineParams {
  const count = anchorCount(bag);
  if (count <= OCTANT_SPLINE_MIN_ANCHORS || idx === 0 || idx === count - 1) return bag;
  const params = inOrder(bag);
  const next: SplineParams = { ...params };
  for (let i = idx; i < count - 1; i++) {
    next[`s${i}`] = slot(params, 's', i + 1);
    next[`r${i}`] = slot(params, 'r', i + 1);
    next[`w${i}`] = slot(params, 'w', i + 1);
  }
  next.count = count - 1;
  return next;
}

/** An anchor inserted at `s` with radius `r`; `params` itself when the curve is full or has no room there. */
export function withInsertedAnchor(bag: SplineParams, s: number, r: number): SplineParams {
  const count = anchorCount(bag);
  if (count >= OCTANT_SPLINE_MAX_ANCHORS) return bag;
  const params = inOrder(bag);
  const anchors = readAnchors(params);
  let at = 1;
  while (at < count && anchors[at].s < s) at++;
  if (at >= count) at = count - 1;
  const placed = snapBetween(s, anchors[at - 1].s + INSERT_GAP, anchors[at].s - INSERT_GAP);
  if (placed === null) return bag;
  const next: SplineParams = { ...params };
  for (let i = count; i > at; i--) {
    next[`s${i}`] = slot(params, 's', i - 1);
    next[`r${i}`] = slot(params, 'r', i - 1);
    next[`w${i}`] = slot(params, 'w', i - 1);
  }
  next[`s${at}`] = placed;
  next[`r${at}`] = r;
  next[`w${at}`] = 1;
  next.count = count + 1;
  return next;
}

/**
 * Whether the named base bends its curve by its end anchors' weights. The B-spline does; the interpolating spline
 * solves both ends flat, which leaves an end's weight nothing to bend.
 */
export const weighsEnds = (base: BadgeBase): boolean => base === 'octant-bspline';

/** r(s) as the named base draws it through `anchors` in `mode`. */
export function splineEvaluator(base: BadgeBase, anchors: SplineAnchor[], mode: SplineMode = 'octant'): (s: number) => number {
  return base === 'octant-bspline' ? octantBSplineRadius(anchors, mode) : octantSplineRadius(anchors);
}

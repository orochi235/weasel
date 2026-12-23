import type { Bounds } from '@weasel-js/core';
import type { SpacingGap } from '../types';
import { isFiniteBox } from './finite';
import type { SpacingEdge, SpacingMatchResult } from './types';
import { maxOf, minOf } from '@weasel-js/geom';

const EPS = 1e-6;
type Axis = 'x' | 'y';

const lo = (b: Bounds, a: Axis): number => (a === 'x' ? b.x : b.y);
const hi = (b: Bounds, a: Axis): number => (a === 'x' ? b.x + b.width : b.y + b.height);
const cross = (a: Axis): Axis => (a === 'x' ? 'y' : 'x');

type Range = [min: number, max: number];
const rangeOf = (b: Bounds, a: Axis): Range => [lo(b, a), hi(b, a)];

/** What two ranges share, or null when they share nothing. Ranges with extent must share some of it, not merely
 *  touch; one with none, a line across the axis, shares its point with a range that holds it. */
function sharedRange(a: Range, b: Range): Range | null {
  const min = Math.max(a[0], b[0]);
  const max = Math.min(a[1], b[1]);
  if (max - min > EPS) return [min, max];
  const flat = a[1] - a[0] <= EPS || b[1] - b[0] <= EPS;
  return flat && max - min >= -EPS ? [min, Math.max(min, max)] : null;
}

/** The shared range of two boxes on `axis`. */
const overlap = (a: Bounds, b: Bounds, axis: Axis): Range | null => sharedRange(rangeOf(a, axis), rangeOf(b, axis));

function gapBetween(a: Bounds, b: Bounds, axis: Axis): SpacingGap | null {
  const shared = overlap(a, b, cross(axis));
  if (shared === null) return null;
  return { axis, min: hi(a, axis), max: lo(b, axis), at: (shared[0] + shared[1]) / 2 };
}

/** Whether `b` covers any of the strip a gap marks out. */
function hitsStrip(g: SpacingGap, b: Bounds, span: Range): boolean {
  return lo(b, g.axis) < g.max - EPS && hi(b, g.axis) > g.min + EPS && sharedRange(span, rangeOf(b, cross(g.axis))) !== null;
}

/**
 * The visible gaps between neighboring boxes along `axis`: for `'x'`, each box
 * and the nearest box to its right that shares some of its vertical range
 * (every one tied for nearest), as long as no third box stands in the strip
 * between them, each gap once. These are the gaps an
 * equal-spacing snap can reproduce. A box with a coordinate that is not
 * finite has no gaps.
 */
export function measureGaps(targets: readonly Bounds[], axis: 'x' | 'y'): SpacingGap[] {
  return measureGapSpans(targets, axis).map((m) => m.gap);
}

/** A measured gap, and the stretch of the other axis its two boxes share. */
export interface MeasuredGap { gap: SpacingGap; span: Range }

/** `measureGaps`, keeping each gap's shared span: what `referenceGaps`
 *  filters. Quadratic in `targets`, so a caller matching every frame keeps
 *  the result while the targets stand still. */
export function measureGapSpans(targets: readonly Bounds[], axis: Axis): MeasuredGap[] {
  const finite = targets.filter(isFiniteBox);
  const out: MeasuredGap[] = [];
  for (const a of finite) {
    const ahead = finite.filter((c) => c !== a && lo(c, axis) >= hi(a, axis) + EPS && overlap(a, c, cross(axis)) !== null);
    // Every box tied for nearest, so the gaps found never depend on the order the boxes come in.
    const near = minOf(ahead, (c) => lo(c, axis));
    for (const next of ahead.filter((c) => lo(c, axis) <= near + EPS)) {
      const gap = gapBetween(a, next, axis)!;
      const span = overlap(a, next, cross(axis))!;
      if (finite.some((t) => t !== a && t !== next && hitsStrip(gap, t, span))) continue;
      out.push({ gap, span });
    }
  }
  return distinctGaps(out.sort((p, q) => p.gap.min - q.gap.min || p.gap.at - q.gap.at), (m) => m.gap);
}

const sameGap = (g: SpacingGap, h: SpacingGap): boolean =>
  Math.abs(g.min - h.min) <= EPS && Math.abs(g.max - h.max) <= EPS && Math.abs(g.at - h.at) <= EPS;

/** `sorted`, ordered by gap `min`, less each gap a kept one already marks: identical boxes stacked in place give
 *  one gap, not one per copy. */
function distinctGaps<T>(sorted: readonly T[], gapOf: (item: T) => SpacingGap): T[] {
  const kept: T[] = [];
  for (const item of sorted) {
    const g = gapOf(item);
    let dup = false;
    for (let i = kept.length - 1; i >= 0 && gapOf(kept[i]!).min >= g.min - EPS; i--) {
      if (sameGap(gapOf(kept[i]!), g)) { dup = true; break; }
    }
    if (!dup) kept.push(item);
  }
  return kept;
}

/** A placement on one axis: the move that gives an equal gap of `size`. */
export interface SpacingOffer { delta: number; size: number }

/** Every equal-spacing placement on one axis, unfiltered by reach: each
 *  reference gap reproduced beside a neighbor, and centering between the two
 *  neighbors. A gap counts only where the box stands inside it neither at `b`
 *  nor where it is placed. */
export function spacingOffers(
  b: Bounds,
  axis: Axis,
  edge: SpacingEdge,
  targets: readonly Bounds[],
  measured: readonly MeasuredGap[],
): SpacingOffer[] {
  const bLo = lo(b, axis);
  const bHi = hi(b, axis);
  const size = bHi - bLo;
  const center = (bLo + bHi) / 2;
  let left: Bounds | null = null;
  let right: Bounds | null = null;
  for (const t of targets) {
    if (overlap(t, b, cross(axis)) === null) continue;
    if (hi(t, axis) <= center && (left === null || hi(t, axis) > hi(left, axis))) left = t;
    if (lo(t, axis) >= center && (right === null || lo(t, axis) < lo(right, axis))) right = t;
  }
  const sizes = [...new Set(referenceGaps(b, measured).map((g) => g.max - g.min))];

  const out: SpacingOffer[] = [];
  const moving = { x: axis === 'x' ? edge : null, y: axis === 'y' ? edge : null };
  // Only where the placed box really has the gap: no sibling, one overlapping it included, blocks it.
  const offer = (delta: number, gap: number): void => {
    if (gap > EPS && hasGap(applyEdges(b, axis === 'x' ? delta : 0, axis === 'y' ? delta : 0, moving), axis, gap, targets, measured)) {
      out.push({ delta, size: gap });
    }
  };

  const L = left === null ? null : hi(left, axis);
  const R = right === null ? null : lo(right, axis);
  if (edge === 'both') {
    for (const g of sizes) {
      if (L !== null && (R === null || L + g + size <= R + EPS)) offer(L + g - bLo, g);
      if (R !== null && (L === null || R - g - size >= L - EPS)) offer(R - g - size - bLo, g);
    }
    if (L !== null && R !== null) {
      const g = (R - L - size) / 2;
      offer(L + g - bLo, g);
    }
  } else if (edge === 'max' && R !== null) {
    const own = fixedSideGaps(b, axis, targets, 'before');
    for (const g of new Set([...sizes, ...own])) if (R - g > bLo + EPS) offer(R - g - bHi, g);
  } else if (edge === 'min' && L !== null) {
    const own = fixedSideGaps(b, axis, targets, 'after');
    for (const g of new Set([...sizes, ...own])) if (L + g < bHi - EPS) offer(L + g - bLo, g);
  }
  return out;
}

/** The sizes of a resized box's own gaps on the side that stays put, to the neighbors `ownGaps` finds there: what
 *  the moving side can match. */
function fixedSideGaps(b: Bounds, axis: Axis, targets: readonly Bounds[], side: 'before' | 'after'): number[] {
  return ownGaps(b, axis, targets)
    .filter((g) => (side === 'before' ? g.max <= lo(b, axis) + EPS : g.min >= hi(b, axis) - EPS))
    .map((g) => g.max - g.min);
}

/** The nearest equal-spacing placement on one axis within `tol`, or null; none within a `tol` that is not a length. */
function bestAxis(
  b: Bounds,
  axis: Axis,
  edge: SpacingEdge,
  targets: readonly Bounds[],
  measured: readonly MeasuredGap[],
  tol: number,
): SpacingOffer | null {
  let best: SpacingOffer | null = null;
  for (const o of spacingOffers(b, axis, edge, targets, measured)) {
    if (!(Math.abs(o.delta) <= tol)) continue;
    if (best === null || Math.abs(o.delta) < Math.abs(best.delta)) best = o;
  }
  return best;
}

/** Every gap of `size` on `axis` once the box sits at `b`: the matching
 *  measured gaps it does not stand inside (`referenceGaps`), plus the box's own gaps to its two neighbors; none when
 *  the box has no gap of that size, or when it is the only gap of that size,
 *  which spaces nothing equally. */
export function equalGaps(
  b: Bounds,
  axis: Axis,
  size: number,
  targets: readonly Bounds[],
  measured: readonly MeasuredGap[],
): SpacingGap[] {
  const eq = (g: SpacingGap) => Math.abs(g.max - g.min - size) < 1e-3;
  const own = ownGaps(b, axis, targets).filter(eq);
  // A box sitting exactly on a target has that target's gaps as its own: one gap, not two.
  const all = distinctGaps(
    [...referenceGaps(b, measured).filter(eq), ...own].sort((g, h) => g.min - h.min || g.at - h.at),
    (g) => g,
  );
  // Equal to nothing the box has, the reference gaps would mark a spacing it does not keep.
  return own.length === 0 || all.length < 2 ? [] : all;
}

/** Whether the box at `b` keeps an equal spacing of `size` on `axis`. */
function hasGap(b: Bounds, axis: Axis, size: number, targets: readonly Bounds[], measured: readonly MeasuredGap[]): boolean {
  return equalGaps(b, axis, size, targets, measured).length > 0;
}

/** The box's gaps to its neighbors on `axis`, the nearest sharing some of its
 *  cross range on each side (every one tied), where no other box stands in
 *  the strip between: the neighbors `spacingOffers` places it against. */
function ownGaps(b: Bounds, axis: Axis, targets: readonly Bounds[]): SpacingGap[] {
  const c = cross(axis);
  const beside = targets.filter((t) => t !== b && overlap(t, b, c) !== null);
  const before = beside.filter((t) => hi(t, axis) <= lo(b, axis) - EPS);
  const after = beside.filter((t) => lo(t, axis) >= hi(b, axis) + EPS);
  const L = maxOf(before, (t) => hi(t, axis));
  const R = minOf(after, (t) => lo(t, axis));
  const pairs: [Bounds, Bounds][] = [
    ...before.filter((t) => hi(t, axis) >= L - EPS).map((t): [Bounds, Bounds] => [t, b]),
    ...after.filter((t) => lo(t, axis) <= R + EPS).map((t): [Bounds, Bounds] => [b, t]),
  ];
  const out: SpacingGap[] = [];
  for (const [p, q] of pairs) {
    const gap = gapBetween(p, q, axis)!;
    const span = overlap(p, q, c)!;
    if (!targets.some((t) => t !== p && t !== q && hitsStrip(gap, t, span))) out.push(gap);
  }
  return distinctGaps(out.sort((g, h) => g.min - h.min || g.at - h.at), (g) => g);
}

/** The measured gaps a box at `bounds` can reproduce: all but those it
 *  stands inside. */
export function referenceGaps(bounds: Bounds, measured: readonly MeasuredGap[]): SpacingGap[] {
  return measured.filter((m) => !hitsStrip(m.gap, bounds, m.span)).map((m) => m.gap);
}

/**
 * Match a box against the gaps between `targets` for equal spacing:
 * on each axis, find where the box's gap to a neighbor equals a gap that
 * already exists between two other boxes, or where it sits centered between
 * its two neighbors. `moving` says which edges move on each axis — `'both'`
 * for a translate, `'min'`/`'max'` for a resize dragging that edge, `null` to
 * leave the axis alone. Default `'both'` on each axis.
 *
 * Targets should exclude the box itself; one with a coordinate that is not
 * finite counts for nothing. A reference gap the box stands inside where
 * it lands does not count, and no placement is offered across a gap another
 * box blocks. A snap on one axis that the other's carries away from the gap
 * it reproduced is dropped, so every gap marked is one the box has. The returned gaps are every gap equal to the one
 * snapped to, with the box at its snapped position — ready to draw with
 * `createGuidesLayer`'s `getGaps`.
 */
export function matchSpacing(
  bounds: Bounds,
  targets: readonly Bounds[],
  worldTolerance: { x: number; y: number },
  moving: { x: SpacingEdge | null; y: SpacingEdge | null } = { x: 'both', y: 'both' },
): SpacingMatchResult {
  const finite = targets.filter(isFiniteBox);
  const { x: gapsOnX, y: gapsOnY } = measureBothAxes(finite);
  let x = moving.x === null ? null : bestAxis(bounds, 'x', moving.x, finite, gapsOnX, worldTolerance.x);
  let y = moving.y === null ? null : bestAxis(bounds, 'y', moving.y, finite, gapsOnY, worldTolerance.y);
  // Each axis placed the box from where it started; a snap the other axis's move undoes is dropped,
  // and dropping it can undo the other, so check again until both stand.
  let final = applyEdges(bounds, x?.delta ?? 0, y?.delta ?? 0, moving);
  for (;;) {
    const keepX = x === null || hasGap(final, 'x', x.size, finite, gapsOnX);
    const keepY = y === null || hasGap(final, 'y', y.size, finite, gapsOnY);
    if (keepX && keepY) break;
    if (!keepX) x = null;
    if (!keepY) y = null;
    final = applyEdges(bounds, x?.delta ?? 0, y?.delta ?? 0, moving);
  }
  const dx = x?.delta ?? 0;
  const dy = y?.delta ?? 0;
  return {
    dx,
    dy,
    gapsX: x === null ? [] : equalGaps(final, 'x', x.size, finite, gapsOnX),
    gapsY: y === null ? [] : equalGaps(final, 'y', y.size, finite, gapsOnY),
  };
}

/** The targets `matchSpacing` last measured, by their coordinates, and their gaps. */
let lastMeasured: { coords: number[]; x: MeasuredGap[]; y: MeasuredGap[] } | null = null;

/** `targets`' gaps on both axes, measured again only when the targets differ from the last call's: a drag matches
 *  every frame while the targets stand still, and measuring is quadratic in them. */
function measureBothAxes(targets: readonly Bounds[]): { x: readonly MeasuredGap[]; y: readonly MeasuredGap[] } {
  const coords = targets.flatMap((b) => [b.x, b.y, b.width, b.height]);
  const last = lastMeasured;
  if (last && last.coords.length === coords.length && last.coords.every((v, i) => v === coords[i])) return last;
  lastMeasured = { coords, x: measureGapSpans(targets, 'x'), y: measureGapSpans(targets, 'y') };
  return lastMeasured;
}

/** Move the box's moving edges by the snap deltas. */
export function applyEdges(
  b: Bounds,
  dx: number,
  dy: number,
  moving: { x: SpacingEdge | null; y: SpacingEdge | null },
): Bounds {
  let { x, y, width, height } = b;
  if (moving.x === 'both') x += dx;
  else if (moving.x === 'min') { x += dx; width -= dx; }
  else if (moving.x === 'max') width += dx;
  if (moving.y === 'both') y += dy;
  else if (moving.y === 'min') { y += dy; height -= dy; }
  else if (moving.y === 'max') height += dy;
  return { x, y, width, height };
}

import type { Bounds } from '@weasel-js/core';
import type { SpacingGap } from '../types';
import { coveredBox, coveredBoxes } from './finite';
import type { SpacingEdge, SpacingMatchResult } from './types';
import { maxOf, minOf } from '@weasel-js/geom';

const noise = (a: number, b: number): number => 1e-12 * Math.max(Math.abs(a), Math.abs(b));
const samePlace = (a: number, b: number): boolean => Math.abs(a - b) <= noise(a, b);
const before = (a: number, b: number): boolean => b - a > noise(a, b);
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
  if (before(min, max)) return [min, max];
  const flat = samePlace(a[0], a[1]) || samePlace(b[0], b[1]);
  return flat && !before(max, min) ? [min, Math.max(min, max)] : null;
}

/** The shared range of two boxes on `axis`. */
const overlap = (a: Bounds, b: Bounds, axis: Axis): Range | null => sharedRange(rangeOf(a, axis), rangeOf(b, axis));

/** Whether `b` covers any of the strip a gap marks out. */
function hitsStrip(g: SpacingGap, b: Bounds, span: Range): boolean {
  return before(lo(b, g.axis), g.max) && before(g.min, hi(b, g.axis)) && sharedRange(span, rangeOf(b, cross(g.axis))) !== null;
}

/** A side of a box along an axis: `'before'` its min edge, or `'after'` its max. */
type Side = 'before' | 'after';
/** The sides of a box a gesture moves, whose gaps it can set. */
const sidesOf = (edge: SpacingEdge): readonly Side[] => (edge === 'both' ? ['before', 'after'] : edge === 'min' ? ['before'] : ['after']);

/** The nearest of `targets` wholly past `b` on `side` that share some of its cross range: every one tied for nearest,
 *  a box that touches `b` included. The one answer to who a box's neighbors are. */
function neighborsOf(b: Bounds, axis: Axis, side: Side, targets: readonly Bounds[]): Bounds[] {
  // The second test tells a line at an edge from a line on a line, which is past it on neither side.
  const past = side === 'after'
    ? (t: Bounds) => !before(lo(t, axis), hi(b, axis)) && before(lo(b, axis), hi(t, axis))
    : (t: Bounds) => !before(lo(b, axis), hi(t, axis)) && before(lo(t, axis), hi(b, axis));
  const beside = targets.filter((t) => t !== b && past(t) && overlap(t, b, cross(axis)) !== null);
  if (side === 'after') {
    const near = minOf(beside, (t) => lo(t, axis));
    return beside.filter((t) => samePlace(lo(t, axis), near));
  }
  const near = maxOf(beside, (t) => hi(t, axis));
  return beside.filter((t) => samePlace(hi(t, axis), near));
}

/** The gaps from `b` to its neighbors on `side` where no other box stands in the strip between. A neighbor that
 *  touches `b` leaves none. */
function neighborGaps(b: Bounds, axis: Axis, side: Side, targets: readonly Bounds[]): MeasuredGap[] {
  const out: MeasuredGap[] = [];
  for (const n of neighborsOf(b, axis, side, targets)) {
    const [p, q] = side === 'after' ? [b, n] : [n, b];
    const span = overlap(p, q, cross(axis))!;
    const gap: SpacingGap = { axis, min: hi(p, axis), max: lo(q, axis), at: (span[0] + span[1]) / 2 };
    if (before(gap.min, gap.max) && !targets.some((t) => t !== p && t !== q && hitsStrip(gap, t, span))) out.push({ gap, span });
  }
  return out;
}

/**
 * The visible gaps between neighboring boxes along `axis`: for `'x'`, a gap
 * between two boxes sharing some of their vertical range counts when either
 * is the other's nearest on that side (every one tied for nearest), as long
 * as no third box stands in the strip between them, each gap once. A box
 * that touches its nearest has no gap on that side. These are the gaps an
 * equal-spacing snap can reproduce, and a layout seen in a mirror has the
 * same ones mirrored. Each box counts as the box it covers: a turned or
 * transformed one as its axis-aligned extent, a flipped one made positive, as
 * `deriveAlignmentGuides` reads it. A box with a coordinate that is not finite
 * has no gaps.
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
  const unique = new Map<string, Bounds>();
  for (const box of coveredBoxes(targets)) {
    unique.set(`${box.x},${box.y},${box.width},${box.height}`, box);
  }
  const finite = [...unique.values()];
  // Who is nearest is not symmetric: a box's nearest to its right can stand in other rows than the one whose nearest
  // to the left it is, so both sides are walked.
  const out = finite.flatMap((a) => [...neighborGaps(a, axis, 'after', finite), ...neighborGaps(a, axis, 'before', finite)]);
  // Gaps with one marker are centered on one line, so the widest span holds the others'.
  const width = ({ span }: MeasuredGap) => span[1] - span[0];
  return distinctGaps(
    out.sort((p, q) => p.gap.min - q.gap.min || p.gap.at - q.gap.at), (m) => m.gap,
    (kept, dup) => (width(dup) > width(kept) ? dup : kept),
  );
}

const sameGap = (g: SpacingGap, h: SpacingGap): boolean =>
  samePlace(g.min, h.min) && samePlace(g.max, h.max) && samePlace(g.at, h.at);

/** `sorted`, ordered by gap `min`, less each gap a kept one already marks: identical boxes stacked in place give
 *  one gap, not one per copy. `merge` picks what stands for the two; by default the one kept. */
function distinctGaps<T>(sorted: readonly T[], gapOf: (item: T) => SpacingGap, merge: (kept: T, dup: T) => T = (kept) => kept): T[] {
  const kept: T[] = [];
  for (const item of sorted) {
    const g = gapOf(item);
    let dup = false;
    for (let i = kept.length - 1; i >= 0 && !before(gapOf(kept[i]!).min, g.min); i--) {
      if (sameGap(gapOf(kept[i]!), g)) { kept[i] = merge(kept[i]!, item); dup = true; break; }
    }
    if (!dup) kept.push(item);
  }
  return kept;
}

/** A placement on one axis: the move that gives an equal gap of `size`. */
export interface SpacingOffer { delta: number; size: number }

/** Of `edges`, each target's edge facing a side of the box that sits at `at`, those a move within `reach` could make
 *  the nearest: the ones it can cross, and the first it cannot. `dir` is 1 for edges before the box, -1 for after. */
function facing(edges: readonly number[], at: number, dir: 1 | -1, reach: number): number[] {
  const ahead = edges.map((e) => (at - e) * dir);
  // Past the rounding margin, so the first edge is beside the box wherever it goes.
  const nearest = minOf(ahead.filter((d) => d > reach + 2 * noise(at, at - d * dir)), (d) => d);
  return [...new Set(edges.filter((edge, i) => ahead[i]! >= -reach - noise(at, edge) && ahead[i]! <= nearest))];
}

/** Where `b` could go on `axis`, within `reach`, to keep an equal gap: each of `sizes` beside every target it could
 *  stand next to, a resize's own gaps on the side that stays put, and a move's centerings between two targets.
 *  Unchecked: what else is around the box there is for `spacingOffers`. */
function placements(b: Bounds, axis: Axis, edge: SpacingEdge, targets: readonly Bounds[], sizes: readonly number[], reach: number): SpacingOffer[] {
  const [bLo, bHi] = rangeOf(b, axis);
  const row = targets.filter((t) => overlap(t, b, cross(axis)) !== null);
  const lefts = facing(row.map((t) => hi(t, axis)), bLo, 1, reach).sort((p, q) => p - q);
  const rights = facing(row.map((t) => lo(t, axis)), bHi, -1, reach).sort((p, q) => p - q);
  const out: SpacingOffer[] = [];
  const add = (delta: number, size: number): void => { if (Math.abs(delta) <= reach) out.push({ delta, size }); };
  if (edge === 'both') {
    for (const g of sizes) {
      for (const L of lefts) add(L + g - bLo, g);
      for (const R of rights) add(R - g - bHi, g);
    }
    for (const L of lefts) for (const R of rights) {
      const g = (R - L - (bHi - bLo)) / 2;
      if (g > noise(L, R)) add(L + g - bLo, g);
    }
    return out;
  }
  const fixed = neighborGaps(b, axis, edge === 'max' ? 'before' : 'after', targets).map((m) => m.gap.max - m.gap.min);
  for (const g of new Set([...sizes, ...fixed])) {
    if (edge === 'max') { for (const R of rights) if (before(bLo, R - g)) add(R - g - bHi, g); }
    else for (const L of lefts) if (before(L + g, bHi)) add(L + g - bLo, g);
  }
  return out;
}

/** How far two boxes run into each other along `axis`; negative when they stand apart. */
const depth = (a: Bounds, b: Bounds, axis: Axis): number => Math.min(hi(a, axis), hi(b, axis)) - Math.max(lo(a, axis), lo(b, axis));
/** Whether they do. A line has no extent to share, so it counts where it stands inside the other. */
const collide = (a: Bounds, b: Bounds, axis: Axis): boolean => before(lo(a, axis), hi(b, axis)) && before(lo(b, axis), hi(a, axis));

/** Whether taking `b` to `placed` along `axis` for the gaps `kept` runs it into a target it stood clear of, or, in
 *  the row of every one of those gaps, deeper into one it already overlapped. */
function runsInto(b: Bounds, placed: Bounds, axis: Axis, kept: readonly MeasuredGap[], targets: readonly Bounds[]): boolean {
  const c = cross(axis);
  const hit = targets.filter((t) => overlap(t, b, c) !== null && collide(placed, t, axis));
  if (hit.some((t) => !collide(b, t, axis))) return true;
  const deeper = hit.filter((t) => depth(placed, t, axis) - depth(b, t, axis) > noise(lo(t, axis), hi(t, axis)));
  return kept.every((m) => deeper.some((t) => sharedRange(m.span, rangeOf(t, c)) !== null));
}

/** Whether a box taken from `start` to `landed` overlaps, on both axes, a target it stood clear of at `start`: what
 *  a placement moving more than one axis at once must not do, since each axis's offer was checked with the other
 *  unmoved, against the targets in its own row. */
export function runsIntoAt(start: Bounds, landed: Bounds, targets: readonly Bounds[]): boolean {
  const meets = (a: Bounds, t: Bounds) => collide(a, t, 'x') && collide(a, t, 'y');
  return targets.some((t) => meets(landed, t) && !meets(start, t));
}

/** Every equal-spacing placement on one axis within `reach`, none for a `reach` that is not a length: each
 *  reference gap reproduced beside a neighbor on a side that moves, the gap a resize keeps on its fixed side matched
 *  on the other, and centering between two neighbors. A gap counts only where the box stands inside it neither at `b`
 *  nor where it is placed, and no placement runs the box into a target. */
export function spacingOffers(
  b: Bounds,
  axis: Axis,
  edge: SpacingEdge,
  targets: readonly Bounds[],
  measured: readonly MeasuredGap[],
  reach: number,
): SpacingOffer[] {
  const clear = measured.filter((m) => !hitsStrip(m.gap, b, m.span));
  const sizes = [...new Set(clear.map((m) => m.gap.max - m.gap.min))];
  const moving = { x: axis === 'x' ? edge : null, y: axis === 'y' ? edge : null };
  return placements(b, axis, edge, targets, sizes, reach).filter(({ delta, size }) => {
    const placed = applyEdges(b, axis === 'x' ? delta : 0, axis === 'y' ? delta : 0, moving);
    if (equalGaps(placed, axis, edge, size, targets, clear).length === 0) return false;
    const kept = sidesOf(edge).flatMap((side) => neighborGaps(placed, axis, side, targets)).filter((m) => isSize(m.gap, size));
    return !runsInto(b, placed, axis, kept, targets);
  });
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
  for (const o of spacingOffers(b, axis, edge, targets, measured, tol)) {
    if (best === null || Math.abs(o.delta) < Math.abs(best.delta)) best = o;
  }
  return best;
}

/** Whether `g` is `size` long, as far as `sameGap` tells gaps apart: allowing rounding at both ends. */
const isSize = (g: SpacingGap, size: number): boolean => Math.abs(g.max - g.min - size) <= 2 * noise(g.min, g.max);

/** Every gap of `size` on `axis` once the box sits at `b`, `edge` of it having moved: the matching
 *  measured gaps it does not stand inside (`referenceGaps`), plus the box's own gaps to its neighbors; none when
 *  the box has no gap of that size on a side that moved, or when it is the only gap of that size,
 *  which spaces nothing equally. */
export function equalGaps(
  b: Bounds,
  axis: Axis,
  edge: SpacingEdge,
  size: number,
  targets: readonly Bounds[],
  measured: readonly MeasuredGap[],
): SpacingGap[] {
  const refs = measured.filter(({ gap, span }) => isSize(gap, size) && !hitsStrip(gap, b, span));
  const sameOpening = (a: MeasuredGap, b: MeasuredGap): boolean =>
    samePlace(a.gap.min, b.gap.min) && samePlace(a.gap.max, b.gap.max) &&
    sharedRange(a.span, b.span) !== null;
  const own = (side: Side) => neighborGaps(b, axis, side, targets)
    .filter((m) => isSize(m.gap, size) && !refs.some((r) => sameOpening(m, r)));
  const before = own('before');
  const after = own('after');
  // A box sitting exactly on a target has that target's gaps as its own, and one beside two targets tied for nearest
  // has a gap to each: neither spaces it equally with anything.
  const matched = (side: Side): boolean => {
    const [mine, rest] = side === 'before' ? [before, after] : [after, before];
    return mine.length > 0 && [...refs, ...rest].some((g) => !mine.some((m) => sameOpening(m, g)));
  };
  if (!sidesOf(edge).some(matched)) return [];
  // Copies: `refs` are the measured gaps themselves, kept from one match to the next.
  return distinctGaps([...refs, ...before, ...after].map(({ gap }) => gap).sort((g, h) => g.min - h.min || g.at - h.at), (g) => g).map((g) => ({ ...g }));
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
 * finite counts for nothing. The box and every target count as the box they
 * cover: a turned or transformed one as its axis-aligned extent, a flipped
 * one made positive. So for a resize, `'min'`/`'max'` name the lower and
 * upper side of the box `bounds` covers, and `dx`/`dy` move that side.
 *
 * A reference gap the box stands inside where it lands does not count, and no
 * placement is offered across a gap another box blocks, nor one that runs
 * the box into a target it stood clear of. Where the two axes' snaps
 * together undo one's gap or run the box into a target, one is dropped: the
 * one that lost its gap when only one did, else the farther, y on a tie. So
 * every gap marked is one the box has. The returned gaps are every gap equal
 * to the one snapped to, with the box at its snapped position — ready to draw
 * with `createGuidesLayer`'s `getGaps`.
 */
export function matchSpacing(
  bounds: Bounds,
  targets: readonly Bounds[],
  worldTolerance: { x: number; y: number },
  moving: { x: SpacingEdge | null; y: SpacingEdge | null } = { x: 'both', y: 'both' },
): SpacingMatchResult {
  const finite = coveredBoxes(targets);
  // Normalized before measuring: the cache keys on x, y, width and height alone, which two turns of one box share.
  const { x: gapsOnX, y: gapsOnY } = measureBothAxes(finite);
  const box = coveredBox(bounds) ?? bounds;
  let x = moving.x === null ? null : bestAxis(box, 'x', moving.x, finite, gapsOnX, worldTolerance.x);
  let y = moving.y === null ? null : bestAxis(box, 'y', moving.y, finite, gapsOnY, worldTolerance.y);
  // Each axis placed the box with the other unmoved, so either offer alone stands. Together, one axis's move can
  // carry the box out of the row of the other's gap, or into a target diagonal to it. Then one snap is dropped:
  // the one that lost its gaps when only one did, else the farther, y on a tie.
  let final = applyEdges(box, x?.delta ?? 0, y?.delta ?? 0, moving);
  if (x !== null && y !== null) {
    const lostX = equalGaps(final, 'x', moving.x!, x.size, finite, gapsOnX).length === 0;
    const lostY = equalGaps(final, 'y', moving.y!, y.size, finite, gapsOnY).length === 0;
    const hits = runsIntoAt(box, final, finite);
    if (lostX && !lostY && !hits) x = null;
    else if (lostY && !lostX && !hits) y = null;
    else if (lostX || lostY || hits) {
      if (Math.abs(x.delta) <= Math.abs(y.delta)) y = null;
      else x = null;
    }
    final = applyEdges(box, x?.delta ?? 0, y?.delta ?? 0, moving);
  }
  const dx = x?.delta ?? 0;
  const dy = y?.delta ?? 0;
  return {
    dx,
    dy,
    gapsX: x === null ? [] : equalGaps(final, 'x', moving.x!, x.size, finite, gapsOnX),
    gapsY: y === null ? [] : equalGaps(final, 'y', moving.y!, y.size, finite, gapsOnY),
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

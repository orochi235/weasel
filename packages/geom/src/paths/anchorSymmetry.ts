import type { Affine } from '../affine';
import { anchorAt, flatAnchorIndex, translateAnchorBy, type AnchorSet } from './anchorEdits';
import { isAnchorSmooth } from './anchors';
import { bendSegment, type BendGrip } from './bendSegment';
import type { Point } from './cubicMath';
import { image, nextFlat, pairAnchors } from './symmetryPairing';

type Side = 'in' | 'out';

/**
 * How a path maps onto itself under one transform `m`: `partners[i]` is the
 * flat index of the anchor that anchor `i` lands on, and `flips[i]` whether
 * its in-handle lands on that anchor's out-handle — a mirror reverses which
 * way a path runs, a rotation does not. An anchor `m` fixes is its own
 * partner.
 */
export interface AnchorSymmetry {
  readonly m: Affine;
  readonly partners: readonly number[];
  readonly flips: readonly boolean[];
}

/**
 * The pairing that makes `set` its own image under `m`, or `null` when it is
 * not one: every anchor, handles and corner included, must land on a distinct
 * anchor within `tolerance` on each axis, and every segment on a segment. An
 * anchor's flip is how its segments land: the other way along their images
 * means its handles land swapped.
 */
export function anchorSymmetry(set: AnchorSet, m: Affine, tolerance = 1e-6): AnchorSymmetry | null {
  const pairing = pairAnchors(set, m, tolerance);
  return pairing ? { m, ...pairing } : null;
}

/** Every transform in `group` that `set` is its own image under, paired. */
export function anchorSymmetries(set: AnchorSet, group: readonly Affine[], tolerance = 1e-6): AnchorSymmetry[] {
  return group
    .map((m) => anchorSymmetry(set, m, tolerance))
    .filter((s): s is AnchorSymmetry => s !== null);
}

function linear(m: Affine, d: Point): Point {
  return { x: m[0] * d.x + m[2] * d.y, y: m[1] * d.x + m[3] * d.y };
}

/**
 * `d` averaged over every transform in `syms` that fixes what `fixes` names,
 * and the identity: the part of the move that keeps it where those transforms
 * hold it. Exact when `syms` is a group less its identity — an anchor on a
 * mirror axis slides along it, an anchor at a center of rotation stays put.
 */
function averaged(d: Point, syms: readonly AnchorSymmetry[], fixes: (s: AnchorSymmetry) => boolean, apply: (m: Affine, p: Point) => Point): Point {
  let x = d.x;
  let y = d.y;
  let k = 1;
  for (const s of syms) {
    if (!fixes(s)) continue;
    const p = apply(s.m, d);
    x += p.x;
    y += p.y;
    k++;
  }
  return { x: x / k, y: y / k };
}

/**
 * Translate the anchors `flats` by `(dx, dy)` the way `translateAnchorBy`
 * does, and every image of each under `syms` by the transformed delta, so a
 * path that was its own image under each of them still is. `syms` should be
 * the whole symmetry group less its identity, as `anchorSymmetries` gives it
 * for a group; with a part of one, the anchors it fixes are only partly held.
 * An anchor that is itself being dragged moves as dragged.
 */
export function translateAnchorsSymmetric(
  set: AnchorSet,
  flats: readonly number[],
  dx: number,
  dy: number,
  syms: readonly AnchorSymmetry[],
): boolean {
  return translateEachSymmetric(set, new Map(flats.map((flat) => [flat, { x: dx, y: dy }])), syms);
}

/**
 * `translateAnchorsSymmetric` with a delta of its own for each anchor:
 * `deltas` maps a flat index to how far that anchor moves. An anchor that is
 * itself in `deltas` moves as asked, not as another's image. Returns whether
 * any anchor moved: a delta the symmetries project to nothing moves none.
 */
export function translateEachSymmetric(
  set: AnchorSet,
  deltas: ReadonlyMap<number, Point>,
  syms: readonly AnchorSymmetry[],
): boolean {
  const moves = new Map<number, Point>();
  for (const [flat, delta] of deltas) {
    const d = averaged(delta, syms, (s) => s.partners[flat] === flat, linear);
    moves.set(flat, d);
    for (const s of syms) {
      const j = s.partners[flat];
      if (j === undefined || deltas.has(j) || moves.has(j)) continue;
      moves.set(j, linear(s.m, d));
    }
  }
  let changed = false;
  for (const [flat, d] of moves) {
    if (d.x !== 0 || d.y !== 0) changed = translateAnchorBy(set, flat, d.x, d.y) || changed;
  }
  return changed;
}

const other = (side: Side): Side => (side === 'in' ? 'out' : 'in');

/** One handle to move, as {@link moveHandlesSymmetric} takes it: `side` of the anchor at `flat`, to `(x, y)`. */
export interface HandleMove {
  flat: number;
  side: Side;
  x: number;
  y: number;
}

/**
 * Move one handle to `(toX, toY)` and every image of it under `syms` to the
 * image of that point, so a path that was its own image under each of them
 * still is: {@link moveHandlesSymmetric} with one move.
 */
export function moveHandleSymmetric(
  set: AnchorSet,
  flat: number,
  side: 'in' | 'out',
  toX: number,
  toY: number,
  breakSmoothness: boolean,
  syms: readonly AnchorSymmetry[],
): boolean {
  return moveHandlesSymmetric(set, [{ flat, side, x: toX, y: toY }], breakSmoothness, syms);
}

/**
 * Move each handle in `moves` to its point and every image of it under `syms`
 * to the image of that point, all in one pass, so a path that was its own
 * image under each of them still is. A handle a transform maps onto itself
 * keeps to where that transform allows; one mapped onto its own anchor's
 * opposite handle drives that handle.
 *
 * Otherwise a smooth anchor keeps the opposite handle opposite, as
 * `moveHandleTo` does, unless `breakSmoothness`, and that handle's images
 * follow it. Every handle is written once, from its target: a handle in
 * `moves` goes where it is sent, and images fill only the handles not in
 * `moves`, so the result does not depend on their order. A move naming a
 * handle its anchor lacks is skipped. Returns whether any move was made.
 */
export function moveHandlesSymmetric(
  set: AnchorSet,
  moves: readonly HandleMove[],
  breakSmoothness: boolean,
  syms: readonly AnchorSymmetry[],
): boolean {
  const sideUnder = (s: AnchorSymmetry, flat: number, sd: Side): Side => (s.flips[flat] ? other(sd) : sd);
  const targets = new Map<string, { flat: number; side: Side; to: Point }>();
  const put = (f: number, sd: Side, p: Point): void => {
    const key = `${f}:${sd}`;
    if (!targets.has(key)) targets.set(key, { flat: f, side: sd, to: p });
  };
  const own = moves.flatMap(({ flat, side, x, y }) => {
    const a = anchorAt(set, flat);
    if (!a || !(side === 'in' ? a.inHandle : a.outHandle)) return [];
    const fixesHandle = (s: AnchorSymmetry) => s.partners[flat] === flat && sideUnder(s, flat, side) === side;
    const to = averaged({ x, y }, syms, fixesHandle, image);
    put(flat, side, to);
    return [{ a, flat, side, to }];
  });
  if (own.length === 0) return false;
  for (const { flat, side, to } of own) {
    for (const s of syms) put(s.partners[flat], sideUnder(s, flat, side), image(s.m, to));
  }
  for (const { a, flat, side, to } of own) {
    const opposite = side === 'in' ? a.outHandle : a.inHandle;
    if (targets.has(`${flat}:${other(side)}`) || breakSmoothness || !opposite || !isAnchorSmooth(a)) continue;
    const opp = { x: 2 * a.x - to.x, y: 2 * a.y - to.y };
    put(flat, other(side), opp);
    for (const s of syms) put(s.partners[flat], sideUnder(s, flat, other(side)), image(s.m, opp));
  }

  for (const t of targets.values()) {
    const b = anchorAt(set, t.flat);
    if (!b) continue;
    if (t.side === 'in') b.inHandle = t.to;
    else b.outHandle = t.to;
  }
  return true;
}

/**
 * Bend a segment as `bendSegment` does, and write each handle the bend moved
 * into its images under `syms`, so a path that was its own image under each of
 * them still is. A handle that is also the image of another moved handle, as on
 * a segment a mirror maps onto itself, takes the mean of its targets.
 */
export function bendSegmentSymmetric(
  set: AnchorSet,
  grip: BendGrip,
  dx: number,
  dy: number,
  syms: readonly AnchorSymmetry[],
): boolean {
  if (syms.length === 0) return bendSegment(set, grip, dx, dy);
  const ia = flatAnchorIndex(set, grip.sub, grip.segIdx);
  const ib = ia < 0 ? -1 : nextFlat(set, ia);
  if (ib < 0) return false;
  const a = anchorAt(set, ia)!;
  const b = anchorAt(set, ib)!;
  const before = { a: { in: a.inHandle, out: a.outHandle }, b: { in: b.inHandle, out: b.outHandle } };
  if (!bendSegment(set, grip, dx, dy)) return false;

  const sums = new Map<string, { flat: number; side: Side; x: number; y: number; k: number }>();
  const add = (flat: number, side: Side, p: Point): void => {
    const key = `${flat}:${side}`;
    const sum = sums.get(key) ?? { flat, side, x: 0, y: 0, k: 0 };
    sum.x += p.x;
    sum.y += p.y;
    sum.k++;
    sums.set(key, sum);
  };
  // Endpoint order cannot say which way a segment lands when both ends map to themselves, as on a two-anchor loop.
  const reverses = syms.map((s) => s.flips[ia]);
  for (const [flat, anchor, was] of [[ia, a, before.a], [ib, b, before.b]] as const) {
    for (const side of ['in', 'out'] as const) {
      const now = side === 'in' ? anchor.inHandle : anchor.outHandle;
      if (!now || now === was[side]) continue;
      add(flat, side, now);
      syms.forEach((s, k) => add(s.partners[flat], reverses[k] ? other(side) : side, image(s.m, now)));
    }
  }
  for (const t of sums.values()) {
    const c = anchorAt(set, t.flat)!;
    const to = { x: t.x / t.k, y: t.y / t.k };
    if (t.side === 'in') c.inHandle = to;
    else c.outHandle = to;
  }
  return true;
}

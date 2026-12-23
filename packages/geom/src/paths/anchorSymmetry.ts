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
 * The move `d` averaged over the transforms `fixing` what it moves, and the
 * identity: the part of it that keeps that where they hold it. Exact when they
 * are a group less its identity — an anchor on a mirror axis slides along it,
 * an anchor at a center of rotation stays put.
 */
function averaged(d: Point, fixing: readonly AnchorSymmetry[]): Point {
  let { x, y } = d;
  for (const s of fixing) {
    const p = linear(s.m, d);
    x += p.x;
    y += p.y;
  }
  return { x: x / (fixing.length + 1), y: y / (fixing.length + 1) };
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
 * itself in `deltas` moves as asked, not as another's image, and one that is
 * the image of several moves by the mean of theirs, so the order of `deltas`
 * does not matter. Returns whether any anchor moved: a delta the symmetries project to nothing moves none.
 */
export function translateEachSymmetric(
  set: AnchorSet,
  deltas: ReadonlyMap<number, Point>,
  syms: readonly AnchorSymmetry[],
): boolean {
  const moves = new Map<number, Point>();
  const images = new Map<number, Point[]>();
  for (const [flat, delta] of deltas) {
    const d = averaged(delta, syms.filter((s) => s.partners[flat] === flat));
    moves.set(flat, d);
    for (const s of syms) {
      const j = s.partners[flat];
      if (j === undefined || deltas.has(j)) continue;
      pushTo(images, j, linear(s.m, d));
    }
  }
  for (const [flat, ds] of images) moves.set(flat, mean(ds));
  let changed = false;
  for (const [flat, d] of moves) {
    if (d.x !== 0 || d.y !== 0) changed = translateAnchorBy(set, flat, d.x, d.y) || changed;
  }
  return changed;
}

/** The mean of `points`, exactly their point where they agree. */
function mean(points: readonly Point[]): Point {
  const [first] = points;
  let x = 0, y = 0;
  for (const p of points) { x += p.x - first.x; y += p.y - first.y; }
  return { x: first.x + x / points.length, y: first.y + y / points.length };
}

function pushTo<K>(lists: Map<K, Point[]>, key: K, p: Point): void {
  const list = lists.get(key);
  if (list) list.push(p);
  else lists.set(key, [p]);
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
 * follow it. Every handle is written once: one in `moves` goes where it is
 * sent, one sent where it already is staying put and leaving its opposite
 * alone; any other takes the mean of the images that land on it, or failing
 * those its place opposite a moved handle, or the mean of such places' images.
 * So the result does not depend on the order of `moves`. A move naming a
 * handle its anchor lacks is skipped. Returns whether any handle moved: a
 * move the symmetries project back to where the handle is moves none.
 */
export function moveHandlesSymmetric(
  set: AnchorSet,
  moves: readonly HandleMove[],
  breakSmoothness: boolean,
  syms: readonly AnchorSymmetry[],
): boolean {
  const own = ownMoves(set, moves, syms);
  const direct = new Map(own.map((m) => [keyOf(m.flat, m.side), m.to]));
  const images = new Map<HandleKey, Point[]>();
  const opposites = new Map<HandleKey, Point>();
  const oppositeImages = new Map<HandleKey, Point[]>();
  for (const { flat, side, to, moved } of own) {
    for (const s of syms) {
      const key = keyOf(s.partners[flat], sideUnder(s, flat, side));
      // A pairing holds only within its tolerance, so the image of a handle that stays is its partner staying.
      const p = moved ? image(s.m, to) : handleAt(set, key);
      if (p) pushTo(images, key, p);
    }
  }
  for (const { a, flat, side, to, moved } of own) {
    const opp = other(side), key = keyOf(flat, opp);
    if (!moved || breakSmoothness || direct.has(key) || images.has(key) || !handleAt(set, key) || !isAnchorSmooth(a)) continue;
    const at = { x: 2 * a.x - to.x, y: 2 * a.y - to.y };
    opposites.set(key, at);
    for (const s of syms) pushTo(oppositeImages, keyOf(s.partners[flat], sideUnder(s, flat, opp)), image(s.m, at));
  }

  // Later entries win.
  const targets = new Map([...means(oppositeImages), ...opposites, ...means(images), ...direct]);
  let changed = false;
  for (const [key, to] of targets) changed = putHandle(set, key, to) || changed;
  return changed;
}

/**
 * Remove each handle `handles` names and every image of it under `syms`, so a
 * path that was its own image under each of them still is. Returns whether any
 * handle was removed.
 */
export function removeHandlesSymmetric(
  set: AnchorSet,
  handles: readonly { flat: number; side: Side }[],
  syms: readonly AnchorSymmetry[],
): boolean {
  const keys = new Set<HandleKey>();
  for (const { flat, side } of handles) {
    keys.add(keyOf(flat, side));
    for (const s of syms) keys.add(keyOf(s.partners[flat], sideUnder(s, flat, side)));
  }
  let changed = false;
  for (const key of keys) {
    const { anchor, name } = partOf(set, key);
    if (!anchor?.[name]) continue;
    delete anchor[name];
    changed = true;
  }
  return changed;
}

type HandleKey = `${number}:${Side}`;

const keyOf = (flat: number, side: Side): HandleKey => `${flat}:${side}`;
const sideUnder = (s: AnchorSymmetry, flat: number, side: Side): Side => (s.flips[flat] ? other(side) : side);
const means = (lists: ReadonlyMap<HandleKey, Point[]>) => [...lists].map(([key, points]) => [key, mean(points)] as const);

/** The anchor and handle name `key` stands for. */
function partOf(set: AnchorSet, key: HandleKey) {
  const [flat, side] = key.split(':');
  return { anchor: anchorAt(set, Number(flat)), name: side === 'in' ? 'inHandle' : 'outHandle' } as const;
}

function handleAt(set: AnchorSet, key: HandleKey): Point | undefined {
  const { anchor, name } = partOf(set, key);
  return anchor?.[name];
}

/** Put the handle `key` names at `to`; whether that moved it. */
function putHandle(set: AnchorSet, key: HandleKey, to: Point): boolean {
  const { anchor, name } = partOf(set, key);
  if (!anchor) return false;
  const was = anchor[name];
  if (was && was.x === to.x && was.y === to.y) return false;
  anchor[name] = to;
  return true;
}

/** Each of `moves` whose anchor has the handle, sent where the transforms that map the handle onto itself allow. */
function ownMoves(set: AnchorSet, moves: readonly HandleMove[], syms: readonly AnchorSymmetry[]) {
  return moves.flatMap(({ flat, side, x, y }) => {
    const a = anchorAt(set, flat);
    const h = a && (side === 'in' ? a.inHandle : a.outHandle);
    if (!h) return [];
    const fixing = syms.filter((s) => s.partners[flat] === flat && sideUnder(s, flat, side) === side);
    const d = averaged({ x: x - h.x, y: y - h.y }, fixing);
    const to = fixing.length === 0 ? { x, y } : { x: h.x + d.x, y: h.y + d.y };
    return [{ a, flat, side, to, moved: to.x !== h.x || to.y !== h.y }];
  });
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
  // A transform reverses the segment where it flips its anchors: endpoint order cannot say, as on a two-anchor loop.
  for (const [flat, anchor, was] of [[ia, a, before.a], [ib, b, before.b]] as const) {
    for (const side of ['in', 'out'] as const) {
      const now = side === 'in' ? anchor.inHandle : anchor.outHandle;
      if (!now || now === was[side]) continue;
      add(flat, side, now);
      for (const s of syms) add(s.partners[flat], s.flips[ia] ? other(side) : side, image(s.m, now));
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

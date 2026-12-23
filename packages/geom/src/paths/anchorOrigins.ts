/**
 * Where each point of an edited path came from, so an array kept per point (a skin's
 * weights) can follow an edit that inserts, deletes, or reorders points.
 */

import type { PolygonPath } from '../path';
import { decodeAnchors, pathToAnchors, writeAnchors, type PenAnchor } from './anchors';
import type { AnchorSet } from './anchorEdits';
import type { Point } from './cubicMath';
import { worldCoords } from './pathOrigin';
import { lerp } from '../scalar';

/**
 * Where a point of an edited path came from: point `a` of the path before the edit, or for a
 * point the edit made, a blend `t` of the way from point `a` to point `b`.
 */
export interface PointOrigin {
  a: number;
  b: number;
  t: number;
  /** On a point of an anchor the edit made: it was no anchor's before, even where `t` is 0 and it copies `a`. */
  made?: true;
  /** On an anchor's own point: its subpath now runs the other way through it. */
  reversed?: true;
}

/** The points of the path before the edit that one anchor held. */
interface Held {
  point: number;
  in?: number;
  out?: number;
  /** Where the anchor sat before the edit: its subpath and its index there. */
  sub: number;
  idx: number;
  /** On a closed subpath's first anchor: the point its closing curve ended on, a second
   *  point at the same place that per-anchor arrays count as an anchor of its own. */
  closing?: number;
}

/** The point `h` has where its subpath, `reversed` or not, now leaves it or arrives at it: the two differ only on an
 *  anchor that held a closing curve's end beside its own point. -1 where no command stored one. */
export function pointOn(h: Held, side: 'leaving' | 'arriving', reversed = false): number {
  return (side === 'arriving') !== reversed ? h.closing ?? h.point : h.point;
}

const at = (x: number): Point => ({ x, y: x });
const keyOf = (p: Point): string => `${p.x},${p.y}`;

/**
 * Which point of `path` each anchor of `set` was decoded from. `pathToAnchors` runs again
 * over a path whose every point holds its own index plus one, so the two walks cannot
 * disagree; it runs without elevating quadratics, so both handles of one read its control
 * point's index. An anchor no command stores, where a drawing command opens a subpath
 * without an `M`, reads the pen's place: 0 before the first command, or a point an earlier
 * anchor holds after a `Z`. Its `point` is -1.
 */
export function heldBy(path: PolygonPath, set: AnchorSet): Held[][] {
  const coords = new Float32Array(path.coords.length);
  for (let i = 0; i < coords.length; i++) coords[i] = (i >> 1) + 1;
  const { origin: _indicesHaveNone, ...bare } = path;
  const indexed = decodeAnchors({ ...bare, coords }, false).anchors;
  const claimed = new Set<number>();
  const pointOf = (h: Point | undefined) => (h ? h.x - 1 : undefined);
  return indexed.map((sub, s) => {
    // No two index points coincide, so a closing curve the real walk folded is unfolded here.
    let closing: number | undefined;
    if (sub.length === set.anchors[s].length + 1) {
      const last = sub.pop()!;
      sub[0].inHandle = last.inHandle;
      closing = last.x - 1;
    }
    return sub.map((a, i) => {
      const point = a.x - 1;
      const stored = point >= 0 && !claimed.has(point);
      claimed.add(point);
      // The real walk drops the controls of a closing edge written out straight; no index points coincide to show it.
      const { inHandle, outHandle } = set.anchors[s][i];
      const held: Held = {
        point: stored ? point : -1, in: inHandle && pointOf(a.inHandle), out: outHandle && pointOf(a.outHandle), sub: s, idx: i,
      };
      return i === 0 && closing !== undefined ? { ...held, closing } : held;
    });
  });
}

/** For each anchor of `path`, by flat index, the index of the point that holds it, or -1
 *  for an anchor no command stores. */
export function anchorPointIndices(path: PolygonPath): number[] {
  return heldBy(path, pathToAnchors(path)).flat().map((held) => held.point);
}

/** For each point `anchorsToPath` writes for `set`, the closing edges it `spelled` out as curves: the flat index of
 *  the anchor it belongs to, times 3, plus 0 for the anchor's own point, 1 for its in handle, and 2 for its out handle. */
function writtenFrom(set: AnchorSet, spelled: readonly boolean[]): Float32Array | Float64Array {
  let flat = 0;
  const coded = set.anchors.map((sub) => sub.map((a) => {
    const k = 3 * flat++;
    return {
      ...at(k),
      ...(a.inHandle ? { inHandle: at(k + 1) } : {}),
      ...(a.outHandle ? { outHandle: at(k + 2) } : {}),
    };
  }));
  return worldCoords(writeAnchors(coded, set.closed, undefined, spelled).path);
}

/** The nearest anchor of `sub` from `i`, stepping by `step`, that the path before the edit
 *  held; around the seam when the subpath is closed. */
function neighbor(sub: readonly (Held | undefined)[], closed: boolean, i: number, step: 1 | -1): number {
  for (let n = 1; n < sub.length; n++) {
    let j = i + step * n;
    if (j < 0 || j >= sub.length) {
      if (!closed) return -1;
      j = (j + sub.length) % sub.length;
    }
    if (sub[j]) return j;
  }
  return -1;
}

/** The origin of an anchor the edit made: its held neighbors, blended by its distance to each. */
function blended(
  anchors: readonly PenAnchor[],
  held: readonly (Held | undefined)[],
  flipped: readonly boolean[],
  closed: boolean,
  i: number,
): PointOrigin | null {
  const p = neighbor(held, closed, i, -1);
  const n = neighbor(held, closed, i, 1);
  if (p === -1 && n === -1) return null;
  const before = p === -1 ? -1 : pointOn(held[p]!, 'leaving', flipped[p]);
  const after = n === -1 ? -1 : pointOn(held[n]!, 'arriving', flipped[n]);
  const a = p === -1 ? after : before;
  const b = n === -1 ? before : after;
  if (p === -1 || n === -1 || a === b) return { a, b: a, t: 0, made: true };
  const dp = Math.hypot(anchors[i].x - anchors[p].x, anchors[i].y - anchors[p].y);
  const dn = Math.hypot(anchors[i].x - anchors[n].x, anchors[i].y - anchors[n].y);
  return { a, b, t: dp + dn > 0 ? dp / (dp + dn) : 0, made: true };
}

/**
 * For each anchor of a subpath after an edit, whether the subpath now runs the other way
 * through it: of the anchors of its old subpath that this one still holds, those either side of
 * it follow it in the old walk more often backward than forward, or, where they say neither
 * (each of the two left of a closed subpath both follows and leads the other), its handles
 * swapped sides. An anchor the edit made takes the answer of the nearest kept anchor before it.
 */
function runsBackward(
  sub: readonly (Held | undefined)[],
  closed: boolean,
  wasClosed: readonly boolean[],
  swapped: readonly boolean[],
): boolean[] {
  const left = new Map<number, Set<number>>();
  for (const h of sub) if (h) left.set(h.sub, (left.get(h.sub) ?? new Set()).add(h.idx));
  // Per old subpath, the index still held after each one held.
  const nextLeft = new Map([...left].map(([s, held]) => {
    const idxs = [...held].sort((x, y) => x - y);
    return [s, new Map(idxs.map((idx, k) => [idx, idxs[k + 1] ?? (wasClosed[s] ? idxs[0] : -1)]))];
  }));
  const follows = (x: Held, y: Held): number => (nextLeft.get(x.sub)!.get(x.idx) === y.idx ? 1 : 0);
  // +1 when `y`, after `x` in the new walk, came after it in the old one too; -1 when before it.
  const step = (x: Held | undefined, y: Held | undefined): number => {
    if (!x || !y || x.sub !== y.sub) return 0;
    return follows(x, y) - follows(y, x);
  };
  const own = sub.map((h, i) => {
    if (!h) return null;
    const sum = step(sub[neighbor(sub, closed, i, -1)], h) + step(h, sub[neighbor(sub, closed, i, 1)]);
    return sum < 0 || (sum === 0 && swapped[i]);
  });
  return own.map((flag, i) => {
    if (flag !== null) return flag;
    const p = neighbor(sub, closed, i, -1);
    const n = neighbor(sub, closed, i, 1);
    return p !== -1 ? own[p] === true : n !== -1 && own[n] === true;
  });
}

/** What an anchor the edit put exactly where one was holds: that anchor's point, and each
 *  handle that is where one of its handles was. `byPlace` files each place under its old
 *  subpath (`<sub>|<place>`) and, first anchor there winning, under the place alone; one in
 *  subpath `sub` is looked up there first. */
function copied(anchor: PenAnchor, byPlace: ReadonlyMap<string, Held>, sub: number | undefined): Held | undefined {
  const scope = sub !== undefined && byPlace.has(`${sub}|${keyOf(anchor)}`) ? `${sub}|` : '';
  const was = byPlace.get(scope + keyOf(anchor));
  if (!was) return undefined;
  const handle = (h: Point | undefined) => (h ? byPlace.get(`${scope}${keyOf(anchor)}:${keyOf(h)}`)?.point : undefined);
  return { ...was, in: handle(anchor.inHandle), out: handle(anchor.outHandle) };
}

/** Whether `anchor`, holding `h`, now has the handle it had out on its in side, or the reverse. */
function handlesSwapped(
  anchor: PenAnchor,
  h: Held | undefined,
  heldAt: ReadonlyMap<number, Held>,
  byHandle: ReadonlyMap<Point, number>,
): boolean {
  const was = h && heldAt.get(h.point);
  if (!h || !was || was.in === was.out) return false;
  const inNow = (anchor.inHandle && byHandle.get(anchor.inHandle)) ?? h.in;
  const outNow = (anchor.outHandle && byHandle.get(anchor.outHandle)) ?? h.out;
  return (inNow !== undefined && inNow === was.out) || (outNow !== undefined && outNow === was.in);
}

/**
 * `editAnchorSet`, answering also where each point of the new path came from.
 *
 * An anchor the edit kept, moved or not, keeps its points. One the edit put exactly where an
 * anchor was takes that anchor's, each handle by where it is, so a subpath turned around
 * keeps its weights. A handle an edit gave an anchor that had none takes the anchor's point. An anchor the edit made is a blend of the nearest kept anchors either side
 * of it in its subpath, by its distance to each, or a copy of the one it has, marked `made`;
 * its origin is `null` when its subpath has none.
 */
export function editAnchorSetTracked(
  path: PolygonPath,
  edit: (set: AnchorSet) => boolean | void,
): { path: PolygonPath; origins: (PointOrigin | null)[] } | null {
  const set: AnchorSet = { ...pathToAnchors(path), origin: path.origin };
  const byAnchor = new Map<PenAnchor, Held>();
  const byPlace = new Map<string, Held>();
  // An edit that swaps or hands over handle objects (a subpath reversed in place) moves their points with them.
  const byHandle = new Map<Point, number>();
  const heldAt = new Map<number, Held>();
  for (const [s, sub] of heldBy(path, set).entries()) sub.forEach((held, i) => {
    const anchor = set.anchors[s][i];
    if (anchor.inHandle && held.in !== undefined) byHandle.set(anchor.inHandle, held.in);
    if (anchor.outHandle && held.out !== undefined) byHandle.set(anchor.outHandle, held.out);
    // An anchor no point stores is one the edit makes, written as a blend of its neighbors.
    if (held.point < 0) return;
    heldAt.set(held.point, held);
    byAnchor.set(anchor, held);
    for (const scope of [`${s}|`, '']) {
      if (byPlace.has(scope + keyOf(anchor))) continue;
      // Handles are filed under where they are, for an anchor that comes back as a copy.
      if (anchor.inHandle) byPlace.set(`${scope}${keyOf(anchor)}:${keyOf(anchor.inHandle)}`, { ...held, point: held.in! });
      if (anchor.outHandle) byPlace.set(`${scope}${keyOf(anchor)}:${keyOf(anchor.outHandle)}`, { ...held, point: held.out! });
      byPlace.set(scope + keyOf(anchor), { point: held.point, sub: held.sub, idx: held.idx, closing: held.closing });
    }
  });

  const wasClosed = [...set.closed];
  if (edit(set) === false) return null;

  const held: (Held | undefined)[] = [];
  const own: (PointOrigin | null)[] = [];
  set.anchors.forEach((sub, s) => {
    // A copy resolves within the old subpath the rest of its new one came from, where subpaths share a place.
    const from = sub.map((a) => byAnchor.get(a)?.sub).find((was) => was !== undefined);
    const subHeld = sub.map((a) => byAnchor.get(a) ?? copied(a, byPlace, from));
    const swapped = sub.map((a, i) => handlesSwapped(a, subHeld[i], heldAt, byHandle));
    const flipped = runsBackward(subHeld, set.closed[s], wasClosed, swapped);
    sub.forEach((_, i) => {
      const h = subHeld[i];
      held.push(h);
      // One that ends an open subpath is only arrived at, and any subpath's first is written where it leaves.
      const side = i === 0 ? 'leaving' : i === sub.length - 1 && !set.closed[s] ? 'arriving' : null;
      const from = h && (side ? pointOn(h, side, flipped[i]) : h.point);
      const origin = from !== undefined ? { a: from, b: from, t: 0 } : blended(sub, subHeld, flipped, set.closed[s], i);
      own.push(origin && flipped[i] ? { ...origin, reversed: true } : origin);
    });
  });

  return writeTrackedAnchors(path, set, held, own, byHandle);
}

export function writeTrackedAnchors(
  path: PolygonPath, set: AnchorSet, held: readonly (Held | undefined)[],
  own: readonly (PointOrigin | null)[], byHandle?: ReadonlyMap<Point, number>,
): { path: PolygonPath; origins: (PointOrigin | null)[] } {
  const flat = set.anchors.flat();
  const handleOf = (h: Point | undefined, side: number | undefined) => (h && byHandle?.get(h)) ?? side;
  /** The origin of an anchor's point where its subpath arrives at it. */
  const arriving = (anchor: number): PointOrigin | null => {
    const o = own[anchor], h = held[anchor];
    const point = h ? pointOn(h, 'arriving', o?.reversed) : -1;
    return point < 0 ? o : { a: point, b: point, t: 0, ...(o?.reversed ? { reversed: true as const } : {}) };
  };
  const firsts = new Set<number>();
  set.anchors.reduce((first, sub) => { firsts.add(first); return first + sub.length; }, 0);
  const written = new Set<number>();
  const out = writeAnchors(set.anchors, set.closed, path);
  const origins = Array.from(writtenFrom(set, out.spelled).filter((_, i) => i % 2 === 0), (code) => {
    const anchor = Math.floor(code / 3);
    if (code % 3 === 0) {
      // An anchor's point written a second time ends its subpath's closing curve.
      const again = written.has(anchor);
      written.add(anchor);
      return again ? arriving(anchor) : own[anchor];
    }
    const isIn = code % 3 === 1;
    const handle = isIn
      ? handleOf(flat[anchor].inHandle, held[anchor]?.in)
      : handleOf(flat[anchor].outHandle, held[anchor]?.out);
    if (handle !== undefined) return { a: handle, b: handle, t: 0 };
    return isIn && firsts.has(anchor) ? arriving(anchor) : own[anchor];
  });
  return { path: out.path, origins };
}

/**
 * An array kept per point of a path, carried through an edit: `origins` is what
 * {@link editAnchorSetTracked} answered. A point with no origin, and an origin past the
 * array's end, read 0.
 */
export function remapPointValues(
  values: ArrayLike<number>,
  origins: readonly (PointOrigin | null)[],
): number[] {
  return origins.map((o) => {
    if (!o) return 0;
    const a = values[o.a] ?? 0;
    return o.t === 0 ? a : lerp(a, values[o.b] ?? 0, o.t);
  });
}

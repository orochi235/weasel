/**
 * Average and Join: anchor-set edits that bring anchors together. Both mutate
 * the model `pathToAnchors` produces in place, like the edits in
 * `anchorEdits`, and address anchors by flat index.
 */

import type { PenAnchor } from './anchors';
import { locateAnchor, translateAnchorBy, type AnchorSet } from './anchorEdits';

/** Which coordinates {@link averageAnchorsAt} averages: `'x'` lines the
 *  anchors up on one vertical, `'y'` on one horizontal, `'both'` stacks them
 *  on one point. */
export type AverageAxis = 'x' | 'y' | 'both';

/** One end of an open subpath. */
export interface SubpathEnd {
  sub: number;
  end: 'first' | 'last';
}

/** Endpoints closer than this are one point, and joining them merges them. */
const COINCIDENT = 1e-6;

/** How {@link joinSubpathEnds} spans the gap between two ends apart. */
export interface JoinOptions {
  /** Absent, a straight segment. Given, a curve leaving each end along the
   *  direction its path was heading there, each handle `tension` times the
   *  gap long; `0` is a straight segment. */
  tension?: number;
}

/**
 * Move each anchor in `flatIndexes` to their mean position, along `axis`.
 * Each anchor carries its handles with it. Returns false, changing nothing,
 * when fewer than two of the indexes name anchors, or when every one already
 * sits on the mean (within 1e-9 of the coordinates' magnitude).
 */
export function averageAnchorsAt(set: AnchorSet, flatIndexes: Iterable<number>, axis: AverageAxis = 'both'): boolean {
  const picked: { flat: number; a: PenAnchor }[] = [];
  for (const flat of new Set(flatIndexes)) {
    const loc = locateAnchor(set, flat);
    if (loc) picked.push({ flat, a: set.anchors[loc.sub][loc.idx] });
  }
  if (picked.length < 2) return false;
  const mx = picked.reduce((s, p) => s + p.a.x, 0) / picked.length;
  const my = picked.reduce((s, p) => s + p.a.y, 0) / picked.length;
  const off = (to: number, at: number) => Math.abs(to - at) > 1e-9 * Math.max(1, Math.abs(to), Math.abs(at));
  const moves = picked.some(({ a }) => (axis !== 'y' && off(mx, a.x)) || (axis !== 'x' && off(my, a.y)));
  if (!moves) return false;
  for (const { flat, a } of picked) {
    translateAnchorBy(set, flat, axis === 'y' ? 0 : mx - a.x, axis === 'x' ? 0 : my - a.y);
  }
  return true;
}

/** The open-subpath end anchor `flatIndex` names, or null for an interior
 *  anchor or one on a closed subpath. A lone anchor reads as `'last'`. */
export function subpathEndAt(set: AnchorSet, flatIndex: number): SubpathEnd | null {
  const loc = locateAnchor(set, flatIndex);
  if (!loc || set.closed[loc.sub]) return null;
  const len = set.anchors[loc.sub].length;
  if (loc.idx === len - 1) return { sub: loc.sub, end: 'last' };
  if (loc.idx === 0) return { sub: loc.sub, end: 'first' };
  return null;
}

/**
 * Join the two open-subpath ends `a` and `b`. The two ends of one subpath
 * close it; ends of two subpaths make one subpath, `a`'s run followed by
 * `b`'s, in the slot of whichever came first. Ends that coincide merge into
 * one anchor, keeping the handle on either side and the corner spec either
 * carries, the surviving anchor's own where both do; ends apart are bridged by a
 * straight segment, or with `options.tension` by a curve meeting each end
 * tangentially. Returns false, changing nothing, when the ends are not two
 * distinct ends of open subpaths, or when `options.tension` is not a number
 * or makes a handle too long for a finite coordinate.
 */
export function joinSubpathEnds(set: AnchorSet, a: SubpathEnd, b: SubpathEnd, options: JoinOptions = {}): boolean {
  const subA = set.anchors[a.sub];
  const subB = set.anchors[b.sub];
  if (!subA?.length || !subB?.length || set.closed[a.sub] || set.closed[b.sub]) return false;
  if (!bridgeFits(endAnchorOf(subA, a.end), endAnchorOf(subB, b.end), options.tension ?? 0)) return false;
  if (a.sub === b.sub) {
    if (a.end === b.end || subA.length < 2) return false;
    const first = subA[0];
    const last = subA[subA.length - 1];
    if (coincide(first, last)) {
      mergeInto(first, 'inHandle', last);
      subA.pop();
    } else {
      bridge(subA, subA, options.tension ?? 0);
    }
    set.closed[a.sub] = true;
    return true;
  }
  if (a.end === 'first') reverseInPlace(subA);
  if (b.end === 'last') reverseInPlace(subB);
  const tail = subA[subA.length - 1];
  const head = subB[0];
  let joined: PenAnchor[];
  if (coincide(tail, head)) {
    mergeInto(tail, 'outHandle', head);
    joined = [...subA, ...subB.slice(1)];
  } else {
    bridge(subA, subB, options.tension ?? 0);
    joined = [...subA, ...subB];
  }
  const keep = Math.min(a.sub, b.sub);
  const drop = Math.max(a.sub, b.sub);
  set.anchors[keep] = joined;
  set.anchors.splice(drop, 1);
  set.closed.splice(drop, 1);
  return true;
}

/** {@link joinSubpathEnds} for two anchors named by flat index, each the end
 *  of an open subpath. */
export function joinAnchorsAt(set: AnchorSet, flatA: number, flatB: number, options: JoinOptions = {}): boolean {
  if (flatA === flatB) return false;
  const a = subpathEndAt(set, flatA);
  const b = subpathEndAt(set, flatB);
  if (!a || !b) return false;
  return joinSubpathEnds(set, a, b, options);
}

/**
 * The two open-subpath ends nearest each other that `accept` allows, on two
 * different subpaths, a lone anchor among them. Null when there are no two
 * such subpaths.
 */
export function nearestOpenEnds(
  set: AnchorSet,
  accept: (a: SubpathEnd, b: SubpathEnd) => boolean = () => true,
): [SubpathEnd, SubpathEnd] | null {
  const ends: { end: SubpathEnd; at: PenAnchor }[] = [];
  set.anchors.forEach((sub, s) => {
    if (set.closed[s] || sub.length === 0) return;
    // A lone anchor is one end, which `subpathEndAt` calls its last.
    if (sub.length > 1) ends.push({ end: { sub: s, end: 'first' }, at: sub[0] });
    ends.push({ end: { sub: s, end: 'last' }, at: sub[sub.length - 1] });
  });
  let best: [SubpathEnd, SubpathEnd] | null = null;
  let bestD = Infinity;
  for (let i = 0; i < ends.length; i++) {
    for (let j = i + 1; j < ends.length; j++) {
      const p = ends[i], q = ends[j];
      if (p.end.sub === q.end.sub || !accept(p.end, q.end)) continue;
      const d = Math.hypot(p.at.x - q.at.x, p.at.y - q.at.y);
      if (d < bestD) { bestD = d; best = [p.end, q.end]; }
    }
  }
  return best;
}

/** Fold `from`, about to be dropped, into `to` at the same point: `to` takes its handle on `side`, or none when it
 *  has none there, and its corner when `to` has none of its own. */
function mergeInto(to: PenAnchor, side: 'inHandle' | 'outHandle', from: PenAnchor): void {
  const h = from[side];
  if (h) to[side] = h;
  else delete to[side];
  if (from.corner && !to.corner) to.corner = { ...from.corner };
}

const coincide = (p: PenAnchor, q: PenAnchor): boolean => Math.hypot(p.x - q.x, p.y - q.y) <= COINCIDENT;

type Vec = { x: number; y: number };

/** The unit vector from `from` to `to`, or null when they are the same
 *  point. Any distance gives a direction: a handle short enough to count as
 *  coincident for merging still sets its anchor's tangent. */
function unit(from: Vec, to: Vec): Vec | null {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return d > 0 && Number.isFinite(d) ? { x: (to.x - from.x) / d, y: (to.y - from.y) / d } : null;
}

/** The direction `sub` heads in at its last anchor: along its final tangent,
 *  from the nearest point before it, handle or anchor, that is apart from it. */
function headingAtLast(sub: PenAnchor[]): Vec | null {
  const end = sub[sub.length - 1];
  for (let i = sub.length - 1; i >= 0; i--) {
    for (const c of [i < sub.length - 1 && sub[i].outHandle, sub[i], sub[i].inHandle]) {
      const u = c ? unit(c, end) : null;
      if (u) return u;
    }
  }
  return null;
}

/** The direction `sub` heads in as it leaves its first anchor. */
function headingAtFirst(sub: PenAnchor[]): Vec | null {
  const start = sub[0];
  for (let i = 0; i < sub.length; i++) {
    for (const c of [i > 0 && sub[i].inHandle, sub[i], sub[i].outHandle]) {
      const u = c ? unit(start, c) : null;
      if (u) return u;
    }
  }
  return null;
}

const endAnchorOf = (sub: PenAnchor[], end: SubpathEnd['end']): PenAnchor => (end === 'first' ? sub[0] : sub[sub.length - 1]);

/** Whether a bridge of `tension` between `p` and `q` gives handles with finite coordinates. */
function bridgeFits(p: PenAnchor, q: PenAnchor, tension: number): boolean {
  if (Number.isNaN(tension)) return false;
  if (tension <= 0) return true;
  const gap = Math.hypot(q.x - p.x, q.y - p.y);
  return Number.isFinite(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(q.x), Math.abs(q.y)) + (gap > 0 ? tension * gap : 0));
}

/**
 * Shape the segment from `from`'s last anchor to `to`'s first: straight for a
 * `tension` of 0, else a curve that carries on from each, handles `tension`
 * times the gap long, along the heading of each path at its end. An end with
 * no heading of its own (a lone anchor) aims at the other end.
 */
function bridge(from: PenAnchor[], to: PenAnchor[], tension: number): void {
  const tail = from[from.length - 1];
  const head = to[0];
  // An open end's outer handle shapes no segment yet, so it has no say in the bridge.
  delete tail.outHandle;
  delete head.inHandle;
  const gap = Math.hypot(head.x - tail.x, head.y - tail.y);
  const chord = unit(tail, head);
  if (!chord || tension <= 0) return;
  const out = headingAtLast(from) ?? chord;
  const into = headingAtFirst(to) ?? chord;
  const len = tension * gap;
  tail.outHandle = { x: tail.x + out.x * len, y: tail.y + out.y * len };
  head.inHandle = { x: head.x - into.x * len, y: head.y - into.y * len };
}

/** Reverse `sub`'s direction keeping each anchor object, so origin tracking
 *  (`editAnchorSetTracked`) still recognizes them. */
function reverseInPlace(sub: PenAnchor[]): void {
  sub.reverse();
  for (const a of sub) {
    const { inHandle, outHandle } = a;
    delete a.inHandle;
    delete a.outHandle;
    if (outHandle) a.inHandle = outHandle;
    if (inHandle) a.outHandle = inHandle;
  }
}

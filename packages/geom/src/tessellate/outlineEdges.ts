/** A fill's outline as edges cut wherever they meet, for `boundary.ts` to trace the fill's boundary along. */

import { lerp } from '../scalar';
import { anchorParamsBetween } from './anchorParams';
import type { FlattenedContours } from './crossings';
import { contourTolerances } from './evenOdd';
import { forEachNearPair, segmentBoxes } from './nearPairs';
import { forEachCrossing } from './sweep';

export interface Node {
  x: number;
  y: number;
  a: number;
  b: number;
  t: number;
  /** How near another node or edge is to count as touching this one. */
  eps: number;
}

export interface Edge {
  from: Node;
  to: Node;
  /** Its contour's contact tolerance. */
  eps: number;
  /** How many contour edges run along it, each running the other way counted as -1. */
  count: number;
  /** Where crossings cut this edge, by parameter along it. */
  cuts: { s: number; node: Node }[];
}

export const keyOf = (n: Node): string => `${n.x},${n.y}`;

/** `flat`'s edges, each stretch between the same two points once, with the first contour's nodes there: copies of an
 *  outline add nothing to where it is cut, only to what winds around it. Ones that cancel out are left out. */
export function edgesOf(flat: FlattenedContours): Edge[] {
  const { coords, contourStarts, anchorA, anchorB, anchorT } = flat;
  const total = coords.length / 2;
  const tolerances = contourTolerances(flat);
  const node = (i: number, eps: number): Node =>
    ({ x: coords[i * 2], y: coords[i * 2 + 1], a: anchorA[i], b: anchorB[i], t: anchorT[i], eps });
  const edges = new Map<string, Edge>();
  contourStarts.forEach((start, c) => {
    const end = c + 1 < contourStarts.length ? contourStarts[c + 1] : total;
    for (let i = start; i < end; i++) {
      const eps = tolerances[c];
      const from = node(i, eps), to = node(i + 1 < end ? i + 1 : start, eps);
      if (from.x === to.x && from.y === to.y) continue;
      const forward = from.x < to.x || (from.x === to.x && from.y < to.y);
      const key = forward ? `${keyOf(from)},${keyOf(to)}` : `${keyOf(to)},${keyOf(from)}`;
      const same = edges.get(key);
      if (!same) {
        edges.set(key, { from, to, eps, count: 1, cuts: [] });
        continue;
      }
      same.count += same.from.x === from.x && same.from.y === from.y ? 1 : -1;
      same.eps = same.from.eps = same.to.eps = Math.max(same.eps, eps);
    }
  });
  return Array.from(edges.values()).filter((e) => e.count !== 0);
}

/** The edges as `x0, y0, x1, y1`. */
export function endsOf(edges: Edge[]): Float64Array {
  const ends = new Float64Array(edges.length * 4);
  edges.forEach(({ from, to }, i) => {
    ends.set([from.x, from.y, to.x, to.y], i * 4);
  });
  return ends;
}

const tolerancesOf = (edges: Edge[]): Float64Array => Float64Array.from(edges, (e) => e.eps);

/** Record every crossing farther than the pair's tolerance from the ends on both edges it
 *  cuts, each cut with the same coordinates and its own edge's anchors, and
 *  answer how many cuts that made; -1, having stopped, past `max`. */
export function cutAtCrossings(edges: Edge[], max: number): number {
  let count = 0;
  forEachCrossing(endsOf(edges), edges.length, tolerancesOf(edges), (ei, fi, s, u) => {
    count += 2;
    if (count > max) return true;
    const e = edges[ei], f = edges[fi];
    const x = lerp(e.from.x, e.to.x, s), y = lerp(e.from.y, e.to.y, s);
    const eps = Math.max(e.eps, f.eps);
    e.cuts.push({ s, node: { x, y, ...anchorsAlong(e, s), eps } });
    f.cuts.push({ s: u, node: { x, y, ...anchorsAlong(f, u), eps } });
    return false;
  });
  return count <= max ? count : -1;
}

/**
 * Cut every edge where another's end lies inside it, so outlines that touch
 * without crossing (a corner on an edge, a stretch of edge two contours share)
 * meet at a node both name. The cut takes the touching end's own coordinates,
 * so the two sides of a shared stretch come out as the same pieces, and the
 * anchors of its own edge at that point. `false`, having stopped, past `max`
 * cuts.
 */
export function cutAtContacts(edges: Edge[], max: number): boolean {
  let count = 0;
  forEachNearPair(segmentBoxes(endsOf(edges), edges.length), edges.length, tolerancesOf(edges), (a, b) => {
    const e = edges[a], f = edges[b];
    const eps = Math.max(e.eps, f.eps);
    count += +cutAt(e, f.from, eps) + +cutAt(e, f.to, eps) + +cutAt(f, e.from, eps) + +cutAt(f, e.to, eps);
    return count > max;
  });
  return count <= max;
}

/** A point nodes sit at, and all of them. */
interface Spot {
  x: number;
  y: number;
  /** The largest tolerance among `nodes`. */
  eps: number;
  nodes: Node[];
}

/** The points `edges`' ends and cuts sit at, ordered by x and then y. */
function spotsOf(edges: Edge[]): Spot[] {
  const nodes: Node[] = [];
  for (const e of edges) {
    nodes.push(e.from, e.to);
    for (const c of e.cuts) nodes.push(c.node);
  }
  nodes.sort((p, q) => p.x - q.x || p.y - q.y);
  const spots: Spot[] = [];
  for (const n of nodes) {
    const last = spots.at(-1);
    if (last && last.x === n.x && last.y === n.y) {
      last.eps = Math.max(last.eps, n.eps);
      last.nodes.push(n);
    } else {
      spots.push({ x: n.x, y: n.y, eps: n.eps, nodes: [n] });
    }
  }
  return spots;
}

/** Move the nodes at each point onto the closest point kept before it within the
 *  larger of the two tolerances, so loops chain through points that differ only
 *  by rounding; nodes at one point move together, and all that end up at one share
 *  the largest tolerance among them, having moved by up to it. The points kept in
 *  place are filed by cell, the largest tolerance wide, so a point is judged
 *  against the few kept near it, not every one in a dense cluster. */
export function weld(edges: Edge[]): void {
  const spots = spotsOf(edges);
  const size = spots.reduce((m, p) => Math.max(m, p.eps), 0) || 1;
  const cells = new Map<string, Spot[]>();
  const closest = (p: Spot, cx: number, cy: number): Spot | undefined => {
    let best: Spot | undefined;
    let bestDistance = Infinity;
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        for (const k of cells.get(`${i},${j}`) ?? []) {
          const distance = Math.hypot(k.x - p.x, k.y - p.y);
          if (distance > Math.max(k.eps, p.eps) || distance >= bestDistance) continue;
          best = k;
          bestDistance = distance;
        }
      }
    }
    return best;
  };
  const kept: Spot[] = [];
  for (const p of spots) {
    const cx = Math.floor(p.x / size), cy = Math.floor(p.y / size);
    const onto = closest(p, cx, cy);
    if (onto) {
      onto.eps = Math.max(onto.eps, p.eps);
      for (const n of p.nodes) onto.nodes.push(n);
      continue;
    }
    kept.push(p);
    const key = `${cx},${cy}`;
    const list = cells.get(key);
    if (list) list.push(p);
    else cells.set(key, [p]);
  }
  for (const { x, y, eps, nodes } of kept) {
    for (const n of nodes) {
      n.x = x;
      n.y = y;
      n.eps = eps;
    }
  }
}

/** Cut `e` at `p` when `p` lies within `eps` of its inside, away from its ends
 *  and from any cut already there, answering whether it did. */
function cutAt(e: Edge, p: Node, eps: number): boolean {
  const dx = e.to.x - e.from.x, dy = e.to.y - e.from.y;
  const len2 = dx * dx + dy * dy;
  const s = ((p.x - e.from.x) * dx + (p.y - e.from.y) * dy) / len2;
  if (!(s > 0 && s < 1)) return false;
  if (Math.hypot(e.from.x + dx * s - p.x, e.from.y + dy * s - p.y) > eps) return false;
  const at = (q: Node): boolean => Math.hypot(q.x - p.x, q.y - p.y) <= eps;
  if (at(e.from) || at(e.to) || e.cuts.some((c) => at(c.node))) return false;
  e.cuts.push({ s, node: { x: p.x, y: p.y, ...anchorsAlong(e, s), eps } });
  return true;
}

/** Anchors for a point `s` of the way along `e`. */
function anchorsAlong(e: Edge, s: number): { a: number; b: number; t: number } {
  const { from, to } = e;
  const [a, b, t] = anchorParamsBetween(from.a, from.b, from.t, to.a, to.b, to.t, s);
  return { a, b, t };
}

/** A fill's outline as edges cut wherever they meet, for `boundary.ts` to trace the fill's boundary along. */

import { lerp } from '../scalar';
import { anchorParamsBetween } from './anchorParams';
import type { FlattenedContours } from './crossings';
import { contourTolerances } from './evenOdd';
import { nearPairs, segmentBoxes, type NearPairs } from './nearPairs';

export interface Node {
  x: number;
  y: number;
  a: number;
  b: number;
  t: number;
  /** How near another node or edge is to count as touching this one. */
  eps: number;
  /** Once welded, a number the nodes at one point share and no others have. */
  id: number;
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

const keyOf = (n: Node): string => `${n.x},${n.y}`;

/** `flat`'s edges, each stretch between the same two points once, with the first contour's nodes there: copies of an
 *  outline add nothing to where it is cut, only to what winds around it. Ones that cancel out are left out. */
export function edgesOf(flat: FlattenedContours): Edge[] {
  const { coords, contourStarts, anchorA, anchorB, anchorT } = flat;
  const total = coords.length / 2;
  const tolerances = contourTolerances(flat);
  const node = (i: number, eps: number): Node =>
    ({ x: coords[i * 2], y: coords[i * 2 + 1], a: anchorA[i], b: anchorB[i], t: anchorT[i], eps, id: -1 });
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
export function endsOf(edges: readonly { from: Node; to: Node }[]): Float64Array {
  const ends = new Float64Array(edges.length * 4);
  edges.forEach(({ from, to }, i) => {
    ends.set([from.x, from.y, to.x, to.y], i * 4);
  });
  return ends;
}

/** The pairs of `edges` close enough to meet, for the two functions below that cut them. */
export function pairsOf(edges: Edge[]): NearPairs {
  return nearPairs(segmentBoxes(endsOf(edges), edges.length), edges.length, Float64Array.from(edges, (e) => e.eps));
}

/** Cut `edges` wherever two of them meet, and answer how many cuts that made; -1, having stopped, past `max`. */
export function cutWhereMet(edges: Edge[], max: number): number {
  const pairs = pairsOf(edges);
  const crossings = cutAtCrossings(edges, pairs, max);
  if (crossings < 0) return -1;
  const contacts = cutAtContacts(edges, pairs, max - crossings);
  return contacts < 0 ? -1 : crossings + contacts;
}

/** Cut each of `pairs` at every crossing farther than the pair's tolerance from the ends on both edges it
 *  cuts, each cut with the same coordinates and its own edge's anchors, and
 *  answer how many cuts that made; -1, having stopped, past `max`. */
export function cutAtCrossings(edges: Edge[], pairs: NearPairs, max: number): number {
  let count = 0;
  pairs((a, b) => {
    const e = edges[a], f = edges[b];
    const eps = Math.max(e.eps, f.eps);
    const hit = crossingParams(e.from.x, e.from.y, e.to.x, e.to.y, f.from.x, f.from.y, f.to.x, f.to.y, eps);
    if (!hit) return false;
    count += 2;
    if (count > max) return true;
    const [s, u] = hit;
    const x = lerp(e.from.x, e.to.x, s), y = lerp(e.from.y, e.to.y, s);
    e.cuts.push({ s, node: { x, y, ...anchorsAlong(e, s), eps, id: -1 } });
    f.cuts.push({ s: u, node: { x, y, ...anchorsAlong(f, u), eps, id: -1 } });
    return false;
  });
  return count <= max ? count : -1;
}

/**
 * Cut each of `pairs` where one's end lies inside the other, so outlines that touch
 * without crossing (a corner on an edge, a stretch of edge two contours share)
 * meet at a node both name. The cut takes the touching end's own coordinates,
 * so the two sides of a shared stretch come out as the same pieces, and the
 * anchors of its own edge at that point. Answers how many cuts that made; -1,
 * having stopped, past `max`.
 */
function cutAtContacts(edges: Edge[], pairs: NearPairs, max: number): number {
  let count = 0;
  pairs((a, b) => {
    const e = edges[a], f = edges[b];
    const eps = Math.max(e.eps, f.eps);
    count += +cutAt(e, f.from, eps) + +cutAt(e, f.to, eps) + +cutAt(f, e.from, eps) + +cutAt(f, e.to, eps);
    return count > max;
  });
  return count <= max ? count : -1;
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
  kept.forEach(({ x, y, eps, nodes }, id) => {
    for (const n of nodes) {
      n.x = x;
      n.y = y;
      n.eps = eps;
      n.id = id;
    }
  });
}

/** Cut `e` at `p` when `p` lies within `eps` of its inside, away from its ends
 *  and from any cut already there, answering whether it did. Where one of those
 *  is as near as `eps`, it stands for the cut, so `p` takes `eps` for its own
 *  tolerance and the two weld: `p`'s contour alone may reach less far. */
function cutAt(e: Edge, p: Node, eps: number): boolean {
  const dx = e.to.x - e.from.x, dy = e.to.y - e.from.y;
  const len2 = dx * dx + dy * dy;
  const s = ((p.x - e.from.x) * dx + (p.y - e.from.y) * dy) / len2;
  if (!(s > 0 && s < 1)) return false;
  if (Math.hypot(e.from.x + dx * s - p.x, e.from.y + dy * s - p.y) > eps) return false;
  const at = (q: Node): boolean => Math.hypot(q.x - p.x, q.y - p.y) <= eps;
  if (at(e.from) || at(e.to) || e.cuts.some((c) => at(c.node))) {
    p.eps = Math.max(p.eps, eps);
    return false;
  }
  e.cuts.push({ s, node: { x: p.x, y: p.y, ...anchorsAlong(e, s), eps, id: -1 } });
  return true;
}

/** Anchors for a point `s` of the way along `e`. */
function anchorsAlong(e: Edge, s: number): { a: number; b: number; t: number } {
  const { from, to } = e;
  const [a, b, t] = anchorParamsBetween(from.a, from.b, from.t, to.a, to.b, to.t, s);
  return { a, b, t };
}

/** Where segment E crosses segment F more than `eps` from their ends, as
 *  fractions along each. One nearer an end is the contact the end makes. */
function crossingParams(
  ex0: number, ey0: number, ex1: number, ey1: number,
  fx0: number, fy0: number, fx1: number, fy1: number,
  eps: number,
): [number, number] | null {
  const rx = ex1 - ex0, ry = ey1 - ey0;
  const qx = fx1 - fx0, qy = fy1 - fy0;
  const den = rx * qy - ry * qx;
  if (den === 0) return null;
  const dx = fx0 - ex0, dy = fy0 - ey0;
  const s = (dx * qy - dy * qx) / den;
  const u = (dx * ry - dy * rx) / den;
  const el = Math.hypot(rx, ry), fl = Math.hypot(qx, qy);
  if (!(s * el > eps && (1 - s) * el > eps && u * fl > eps && (1 - u) * fl > eps)) return null;
  return [s, u];
}

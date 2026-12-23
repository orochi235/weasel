/** Rebuilding outlines as the non-crossing boundary of their fill. */

import { forEachCrossing } from './sweep';
import { lerp } from '../scalar';
import { anchorParamsBetween } from './anchorParams';
import { anyContact, contourTolerances } from './evenOdd';
import { nestRings, type Ring } from './nesting';
import { forEachNearPair, segmentBoxes } from './nearPairs';

/** Flattened contours with each vertex's anchor parameterization. */
export interface FlattenedContours {
  coords: number[];
  contourStarts: number[];
  anchorA: number[];
  anchorB: number[];
  anchorT: number[];
}

interface Node {
  x: number;
  y: number;
  a: number;
  b: number;
  t: number;
  /** How near another node or edge is to count as touching this one. */
  eps: number;
}

interface Edge {
  from: Node;
  to: Node;
  /** Its contour's contact tolerance. */
  eps: number;
  /** Where crossings cut this edge, by parameter along it. */
  cuts: { s: number; node: Node }[];
}

interface Piece {
  from: Node;
  to: Node;
}

const keyOf = (n: Node): string => `${n.x},${n.y}`;

/**
 * Contours drawing `flat`'s nonzero fill that triangulate ring by ring, with
 * their rings: `flat` itself when no two edges meet and nothing winds past 1,
 * else the fill's boundary as loops that neither cross nor overlap. `flat`
 * too, unresolved, when that boundary would not close into loops.
 */
export function nonzeroContours(flat: FlattenedContours): { contours: FlattenedContours; rings: Ring[] } {
  if (!anyContact(flat)) {
    const rings = nestRings(flat);
    if (rings.every((r) => Math.abs(r.winding) <= 1)) return { contours: flat, rings };
  }
  const out = resolve(flat, (w) => w !== 0)!;
  const contours = out.complete ? out.contours : flat;
  return { contours, rings: nestRings(contours) };
}

/**
 * How much work resolving an even-odd fill may take, as boundary pieces times
 * edges: each piece is judged by a winding count over every edge. 2^20 of it
 * took 10 ms on an Apple M-series core (1024 edges, 2026-10-31), and parity is
 * what the stencil computes for free, so a fill past it keeps the stencil.
 */
export const MAX_EVENODD_RESOLVE_WORK = 2 ** 20;

/**
 * The boundary of `flat`'s even-odd fill as loops that neither cross nor
 * overlap, each with the fill on its left, for outlines that cross or touch.
 * `null` when resolving would pass {@link MAX_EVENODD_RESOLVE_WORK}, or a
 * boundary piece would not close into a loop.
 */
export function resolveEvenOdd(flat: FlattenedContours): FlattenedContours | null {
  const edges = edgeCount(flat);
  const maxCuts = Math.floor(MAX_EVENODD_RESOLVE_WORK / edges - edges);
  if (!(maxCuts >= 0)) return null;
  const out = resolve(flat, (w) => (w & 1) !== 0, maxCuts);
  return out !== null && out.complete ? out.contours : null;
}

/** `null` when the edges take more than `maxCuts` cuts, each adding a piece. */
function resolve(
  flat: FlattenedContours, filled: (winding: number) => boolean, maxCuts = Infinity,
): { contours: FlattenedContours; complete: boolean } | null {
  const edges = edgesOf(flat);
  const crossingCuts = cutAtCrossings(edges, maxCuts);
  if (crossingCuts < 0 || !cutAtContacts(edges, maxCuts - crossingCuts)) return null;
  weld(edges);
  const pieces = boundaryPieces(edges, filled);
  const { loops, complete } = chainLoops(pieces);
  return { contours: loopsToContours(loops), complete };
}

function edgeCount(flat: FlattenedContours): number {
  const { coords, contourStarts } = flat;
  const total = coords.length / 2;
  let n = 0;
  contourStarts.forEach((start, c) => {
    const end = c + 1 < contourStarts.length ? contourStarts[c + 1] : total;
    for (let i = start; i < end; i++) {
      const j = i + 1 < end ? i + 1 : start;
      if (coords[i * 2] !== coords[j * 2] || coords[i * 2 + 1] !== coords[j * 2 + 1]) n++;
    }
  });
  return n;
}

function edgesOf(flat: FlattenedContours): Edge[] {
  const { coords, contourStarts, anchorA, anchorB, anchorT } = flat;
  const total = coords.length / 2;
  const tolerances = contourTolerances(flat);
  const node = (i: number, eps: number): Node =>
    ({ x: coords[i * 2], y: coords[i * 2 + 1], a: anchorA[i], b: anchorB[i], t: anchorT[i], eps });
  const edges: Edge[] = [];
  contourStarts.forEach((start, c) => {
    const end = c + 1 < contourStarts.length ? contourStarts[c + 1] : total;
    for (let i = start; i < end; i++) {
      const eps = tolerances[c];
      const from = node(i, eps), to = node(i + 1 < end ? i + 1 : start, eps);
      if (from.x !== to.x || from.y !== to.y) edges.push({ from, to, eps, cuts: [] });
    }
  });
  return edges;
}

/** The edges as `x0, y0, x1, y1`. */
function endsOf(edges: Edge[]): Float64Array {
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
function cutAtCrossings(edges: Edge[], max: number): number {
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
function cutAtContacts(edges: Edge[], max: number): boolean {
  let count = 0;
  forEachNearPair(segmentBoxes(endsOf(edges), edges.length), edges.length, tolerancesOf(edges), (a, b) => {
    const e = edges[a], f = edges[b];
    const eps = Math.max(e.eps, f.eps);
    count += +cutAt(e, f.from, eps) + +cutAt(e, f.to, eps) + +cutAt(f, e.from, eps) + +cutAt(f, e.to, eps);
    return count > max;
  });
  return count <= max;
}

/** Move every node within the larger of their tolerances of one before it onto
 *  that one, so loops chain through points that differ only by rounding; the
 *  two then share that tolerance, having moved by up to it. The nodes kept in
 *  place are filed by cell, the largest tolerance wide, so a node is judged
 *  against the few kept near it, not every node in a dense cluster. */
function weld(edges: Edge[]): void {
  const nodes: Node[] = [];
  for (const e of edges) {
    nodes.push(e.from, e.to);
    for (const c of e.cuts) nodes.push(c.node);
  }
  nodes.sort((p, q) => p.x - q.x || p.y - q.y);
  const size = nodes.reduce((m, n) => Math.max(m, n.eps), 0) || 1;
  const kept = new Map<string, Node[]>();
  const nearest = (n: Node, cx: number, cy: number): Node | undefined => {
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        const hit = kept.get(`${i},${j}`)?.find((k) => Math.hypot(k.x - n.x, k.y - n.y) <= Math.max(k.eps, n.eps));
        if (hit) return hit;
      }
    }
    return undefined;
  };
  for (const n of nodes) {
    const cx = Math.floor(n.x / size), cy = Math.floor(n.y / size);
    const onto = nearest(n, cx, cy);
    if (onto) {
      n.x = onto.x;
      n.y = onto.y;
      n.eps = onto.eps = Math.max(n.eps, onto.eps);
      continue;
    }
    const key = `${cx},${cy}`;
    const list = kept.get(key);
    if (list) list.push(n);
    else kept.set(key, [n]);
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

/** The pieces between cuts that have fill on exactly one side, turned so it
 *  is on the left. A stretch two edges share comes out once. */
function boundaryPieces(edges: Edge[], filledBy: (winding: number) => boolean): Piece[] {
  const out: Piece[] = [];
  const seen = new Set<string>();
  const keep = (from: Node, to: Node): void => {
    const k = `${keyOf(from)}>${keyOf(to)}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ from, to });
  };
  for (const e of edges) {
    const stops = [e.from, ...e.cuts.sort((p, q) => p.s - q.s).map((c) => c.node), e.to];
    for (let k = 0; k + 1 < stops.length; k++) {
      const p = stops[k], q = stops[k + 1];
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      if (len === 0) continue;
      const w = windingBeside(edges, (p.x + q.x) / 2, (p.y + q.y) / 2, (q.x - p.x) / len, (q.y - p.y) / len, Math.max(p.eps, q.eps));
      const left = filledBy(w.left), right = filledBy(w.left - w.along);
      if (left && !right) keep(p, q);
      else if (right && !left) keep(q, p);
    }
  }
  return out;
}

/**
 * The winding number just left of a point `m` on the outline, where it runs
 * in direction `d`, and how much it drops crossing to the right: the edges
 * lying along `d` through `m`, each +1 running with it and -1 against. Counted
 * on a ray from `m` along the left normal, not at a point offset from `m`,
 * which a sliver or spike narrower than the offset would put past another edge.
 * `pieceEps` is the tolerance of the piece `m` is on; each edge lies along it within
 * the larger of that and its own.
 */
function windingBeside(
  edges: Edge[], mx: number, my: number, dx: number, dy: number, pieceEps: number,
): { left: number; along: number } {
  // A frame with `m` at the origin, the ray along +u and v = -d.
  const u = (x: number, y: number) => (x - mx) * -dy + (y - my) * dx;
  const v = (x: number, y: number) => -((x - mx) * dx + (y - my) * dy);
  let left = 0, along = 0;
  for (const { from, to } of edges) {
    const pu = u(from.x, from.y), pv = v(from.x, from.y);
    const qu = u(to.x, to.y), qv = v(to.x, to.y);
    const eps = Math.max(pieceEps, from.eps, to.eps);
    if (Math.abs(pu) <= eps && Math.abs(qu) <= eps) {
      if (Math.min(pv, qv) < 0 && Math.max(pv, qv) > 0) along += qv < pv ? 1 : -1;
      continue;
    }
    const side = (qu - pu) * -pv + pu * (qv - pv);
    if (pv <= 0 && qv > 0 && side > 0) left++;
    else if (qv <= 0 && pv > 0 && side < 0) left--;
  }
  return { left, along };
}

/** Join pieces end to start into closed loops. Where a node has several ways
 *  on, take the sharpest left turn, which keeps to the face being traced. */
function chainLoops(pieces: Piece[]): { loops: Node[][]; complete: boolean } {
  const outgoing = new Map<string, Piece[]>();
  for (const p of pieces) {
    const k = keyOf(p.from);
    const list = outgoing.get(k);
    if (list) list.push(p);
    else outgoing.set(k, [p]);
  }
  const used = new Set<Piece>();
  const loops: Node[][] = [];
  let complete = true;
  for (const first of pieces) {
    if (used.has(first)) continue;
    used.add(first);
    const loop: Node[] = [first.from];
    const startKey = keyOf(first.from);
    let cur = first;
    while (keyOf(cur.to) !== startKey) {
      const next = sharpestLeft(cur, (outgoing.get(keyOf(cur.to)) ?? []).filter((p) => !used.has(p)));
      if (!next) break;
      used.add(next);
      loop.push(next.from);
      cur = next;
    }
    if (keyOf(cur.to) !== startKey) complete = false;
    else if (loop.length >= 3) loops.push(loop);
  }
  return { loops, complete };
}

function sharpestLeft(into: Piece, options: Piece[]): Piece | undefined {
  const ix = into.to.x - into.from.x, iy = into.to.y - into.from.y;
  let best: Piece | undefined;
  let bestTurn = -Infinity;
  for (const p of options) {
    const ox = p.to.x - p.from.x, oy = p.to.y - p.from.y;
    const turn = Math.atan2(ix * oy - iy * ox, ix * ox + iy * oy);
    if (turn > bestTurn) {
      bestTurn = turn;
      best = p;
    }
  }
  return best;
}

function loopsToContours(loops: Node[][]): FlattenedContours {
  const out: FlattenedContours = { coords: [], contourStarts: [], anchorA: [], anchorB: [], anchorT: [] };
  for (const loop of loops) {
    out.contourStarts.push(out.coords.length / 2);
    for (const n of loop) {
      out.coords.push(n.x, n.y);
      out.anchorA.push(n.a);
      out.anchorB.push(n.b);
      out.anchorT.push(n.t);
    }
  }
  return out;
}

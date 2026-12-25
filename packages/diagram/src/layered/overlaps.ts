/** Test helper: what a built diagram's routed wires run through and across. */
import { pointAlongPath, type Path, type Vec2 } from '@weasel-js/core';
import { drawnEdgeRouter, edgeRouteOptionsOf } from '../edge';
import { diagramEdgeOf } from '../edgeTrait';
import { LABEL_DERIVE_POSE } from '../label';
import { nestClusters } from '../clusterTree';
import type { DiagramData, DiagramSpec } from '../dataTypes';
import type { Rect } from '@weasel-js/geom';
import { lerp } from '@weasel-js/geom';

/** Where a wire ends: the node and the port on it. */
interface WireEnd {
  node: string;
  port: string;
}

/** One unbroken stretch of a wire: its points, and each point's position along the whole wire, 0 at its start and 1
 *  at its end. A wire split across pages has two. */
interface WireRun {
  points: Vec2[];
  at: number[];
}

interface Wire {
  id: string;
  from: string;
  to: string;
  /** Every run's points, in order. */
  points: Vec2[];
  runs: WireRun[];
  ends: readonly [WireEnd, WireEnd];
}

/** How finely a path with hops, whose arcs are not straight, is sampled. */
const SAMPLES = 96;

/** Every edge's routed path as `diagramScene` would draw it: the route's own corners where the path is a polyline, and
 *  a fine sampling where hops bow it. */
export function routedWires(specs: readonly DiagramSpec[]): Wire[] {
  const byId = new Map(specs.map((s) => [s.id as string, s]));
  const route = drawnEdgeRouter();
  const wires: Wire[] = [];
  for (const spec of specs) {
    // Any edge path `edgeDerivePath` made, as `diagramScene` takes the host's own.
    if (edgeRouteOptionsOf(spec.derivePath) === null) continue;
    const [from, to] = (spec.dependsOn ?? []) as readonly string[];
    const a = byId.get(from!);
    const b = byId.get(to!);
    if (a === undefined || b === undefined) continue;
    const deps = [{ node: a, pose: a.pose }, { node: b, pose: b.pose }] as never;
    const routed = route(spec as never, deps);
    if (routed === null) continue;
    let lines: readonly (readonly Vec2[])[];
    const hops = diagramEdgeOf(spec as never)?.hops;
    if (routed.stubs !== undefined) lines = routed.stubs;
    else if (hops !== undefined && hops.length > 0) {
      const path = (spec.derivePath as (node: never, deps: never) => Path | null)(spec as never, deps);
      if (path === null) continue;
      const sampled: Vec2[] = [];
      for (let i = 0; i <= SAMPLES; i++) {
        const at = pointAlongPath(path, i / SAMPLES);
        if (at !== null) sampled.push(at.point);
      }
      lines = [sampled];
    } else lines = [routed.points];
    const runs = positioned(lines);
    if (runs.length === 0) continue;
    wires.push({
      id: spec.id as string, from: from!, to: to!, points: runs.flatMap((r) => r.points), runs,
      ends: [{ node: routed.from.nodeId, port: routed.from.id }, { node: routed.to.nodeId, port: routed.to.id }],
    });
  }
  return wires;
}

/** Runs with each point's position along all of them, repeated points dropped. */
function positioned(lines: readonly (readonly Vec2[])[]): WireRun[] {
  const runs = lines.map((line) => line.filter((p, i) => i === 0 || p.x !== line[i - 1]!.x || p.y !== line[i - 1]!.y));
  const lengths = runs.map((r) => r.reduce((sum, p, i) => (i === 0 ? 0 : sum + Math.hypot(p.x - r[i - 1]!.x, p.y - r[i - 1]!.y)), 0));
  const total = lengths.reduce((s, l) => s + l, 0);
  const out: WireRun[] = [];
  let walked = 0;
  for (const points of runs) {
    if (points.length < 2) continue;
    const at: number[] = [];
    points.forEach((p, i) => {
      if (i > 0) walked += Math.hypot(p.x - points[i - 1]!.x, p.y - points[i - 1]!.y);
      at.push(total === 0 ? 0 : walked / total);
    });
    out.push({ points, at });
  }
  return out;
}

/** Whether segment `pq` runs through the inside of `r` shrunk by `inset` on every side. Touching the shrunk box's
 *  edge or corner is not running through it. */
function segmentThrough(p: Vec2, q: Vec2, r: Rect, inset: number): boolean {
  let enter = 0;
  let leave = 1;
  const slabs: [number, number, number, number][] = [
    [p.x, q.x - p.x, r.x + inset, r.x + r.width - inset],
    [p.y, q.y - p.y, r.y + inset, r.y + r.height - inset],
  ];
  for (const [start, delta, lo, hi] of slabs) {
    if (hi <= lo) return false;
    if (delta === 0) {
      if (!(start > lo && start < hi)) return false;
      continue;
    }
    const t0 = (lo - start) / delta;
    const t1 = (hi - start) / delta;
    enter = Math.max(enter, Math.min(t0, t1));
    leave = Math.min(leave, Math.max(t0, t1));
  }
  return enter < leave;
}

const runsThrough = (wire: Wire, r: Rect, inset: number) =>
  wire.runs.some((run) => run.points.some((p, i) => i > 0 && segmentThrough(run.points[i - 1]!, p, r, inset)));

/** Each cluster's nodes and nested clusters, settled the way the diagram build settles them. */
function clusterContents(data: DiagramData): Map<string, Set<string>> {
  const nodeIds = new Set(data.nodes.map((n) => n.id));
  const nested = nestClusters(data.clusters ?? [], (id) => nodeIds.has(id));
  const out = new Map(nested.map((g) => [g.id, new Set<string>(g.members)]));
  for (const g of nested) {
    for (let up = g.parent; up !== undefined; up = nested.find((x) => x.id === up)?.parent) out.get(up)?.add(g.id);
  }
  return out;
}

/** Ids of the wires that pass through a node's box they do not join, or a
 *  cluster's box when neither end is inside that cluster. */
export function wiresThroughBoxes(data: DiagramData, specs: readonly DiagramSpec[]): string[] {
  const byId = new Map(specs.map((s) => [s.id as string, s]));
  const boxOf = (id: string) => byId.get(id)?.pose as Rect | undefined;
  const members = clusterContents(data);
  const out: string[] = [];
  for (const wire of routedWires(specs)) {
    const obstacles: Rect[] = [];
    for (const n of data.nodes) {
      if (n.id === wire.from || n.id === wire.to) continue;
      const box = boxOf(n.id);
      if (box) obstacles.push(box);
    }
    for (const [g, inCluster] of members) {
      if (g === wire.from || g === wire.to || inCluster.has(wire.from) || inCluster.has(wire.to)) continue;
      const box = boxOf(g);
      if (box) obstacles.push(box);
    }
    if (obstacles.some((r) => runsThrough(wire, r, 1))) out.push(wire.id);
  }
  return out;
}

/** Ids of the edge labels that overlap a node's box, or that a wire other than
 *  their own runs through. */
export function labelsInTheWay(data: DiagramData, specs: readonly DiagramSpec[]): string[] {
  const byId = new Map(specs.map((s) => [s.id as string, s]));
  const wires = routedWires(specs);
  const out: string[] = [];
  for (const spec of specs) {
    if (spec.derivePose !== LABEL_DERIVE_POSE) continue;
    const edgeId = (spec.dependsOn as readonly string[])[0]!;
    const edge = byId.get(edgeId)!;
    const [from, to] = edge.dependsOn as readonly string[];
    const ends = [byId.get(from!)!, byId.get(to!)!];
    const path = (edge.derivePath as (node: never, deps: never) => Path | null)(edge as never, ends.map((n) => ({ node: n, pose: n.pose })) as never);
    const box = LABEL_DERIVE_POSE(spec as never, [{ node: edge, pose: edge.pose, path }] as never) as Rect | null;
    if (box === null) continue;
    const onBox = data.nodes.some((n) => {
      const r = byId.get(n.id)?.pose as Rect | undefined;
      return r !== undefined && overlap(box, r, 1);
    });
    const crossed = wires.some((w) => w.id !== edgeId && runsThrough(w, box, 1));
    if (onBox || crossed) out.push(spec.id as string);
  }
  return out;
}

const overlap = (a: Rect, b: Rect, inset: number) =>
  a.x + inset < b.x + b.width && b.x + inset < a.x + a.width && a.y + inset < b.y + b.height && b.y + inset < a.y + a.height;

const EPS = 1e-9;

/** A wire at a point on it: its neighbors either side, a missing one where the wire's run ends there, and the
 *  point's position along the whole wire. */
interface Local {
  point: Vec2;
  before?: Vec2;
  after?: Vec2;
  at: number;
}

/** The wire around parameter `t` of its run's segment `i`, at a vertex when `t` is 0 or 1. */
function localAt(run: WireRun, i: number, t: number): Local {
  const { points, at } = run;
  const vertex = t <= EPS ? i : t >= 1 - EPS ? i + 1 : -1;
  if (vertex < 0) {
    return {
      point: { x: lerp(points[i]!.x, points[i + 1]!.x, t), y: lerp(points[i]!.y, points[i + 1]!.y, t) },
      before: points[i]!, after: points[i + 1]!, at: lerp(at[i]!, at[i + 1]!, t),
    };
  }
  return {
    point: points[vertex]!,
    ...(vertex > 0 ? { before: points[vertex - 1]! } : {}),
    ...(vertex < points.length - 1 ? { after: points[vertex + 1]! } : {}),
    at: at[vertex]!,
  };
}

/** Whether the two wires pass from one side of each other to the other at `p`, where both run on through it: their
 *  directions out of it alternate around it. Two that share a direction there touch or run together, and do not
 *  cross. */
function passesThrough(p: Vec2, a: readonly [Vec2, Vec2], b: readonly [Vec2, Vec2]): boolean {
  const angle = (q: Vec2) => Math.atan2(q.y - p.y, q.x - p.x);
  const same = (q: Vec2, r: Vec2) => {
    const ux = q.x - p.x, uy = q.y - p.y, vx = r.x - p.x, vy = r.y - p.y;
    return Math.abs(ux * vy - uy * vx) <= EPS * Math.hypot(ux, uy) * Math.hypot(vx, vy) && ux * vx + uy * vy > 0;
  };
  if (a.some((q) => b.some((r) => same(q, r)))) return false;
  const turn = (x: number) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const a0 = angle(a[0]);
  const span = turn(angle(a[1]) - a0);
  const within = (q: Vec2) => turn(angle(q) - a0) < span;
  return within(b[0]) !== within(b[1]);
}

const sharedEnd = (a: Wire, la: Local, b: Wire, lb: Local) => {
  const endOf = (w: Wire, l: Local) => (l.at <= EPS ? w.ends[0] : l.at >= 1 - EPS ? w.ends[1] : null);
  const ea = endOf(a, la), eb = endOf(b, lb);
  return ea !== null && eb !== null && ea.node === eb.node && ea.port === eb.port;
};

/** Whether wires `a` and `b` cross anywhere, a crossing at one of their corners included, leaving out only where
 *  both end at the same port of the same node. */
function wiresCross(a: Wire, b: Wire): boolean {
  for (const ra of a.runs) {
    for (const rb of b.runs) {
      for (let i = 0; i < ra.points.length - 1; i++) {
        const p1 = ra.points[i]!, p2 = ra.points[i + 1]!;
        for (let j = 0; j < rb.points.length - 1; j++) {
          const p3 = rb.points[j]!, p4 = rb.points[j + 1]!;
          const rx = p2.x - p1.x, ry = p2.y - p1.y, sx = p4.x - p3.x, sy = p4.y - p3.y;
          const d = rx * sy - ry * sx;
          if (Math.abs(d) <= EPS * Math.hypot(rx, ry) * Math.hypot(sx, sy)) continue;
          const t = ((p3.x - p1.x) * sy - (p3.y - p1.y) * sx) / d;
          const u = ((p3.x - p1.x) * ry - (p3.y - p1.y) * rx) / d;
          if (t < -EPS || t > 1 + EPS || u < -EPS || u > 1 + EPS) continue;
          const la = localAt(ra, i, t);
          const lb = localAt(rb, j, u);
          if (la.before === undefined || la.after === undefined || lb.before === undefined || lb.after === undefined) {
            if (sharedEnd(a, la, b, lb)) continue;
            return true;
          }
          if (passesThrough(la.point, [la.before, la.after], [lb.before, lb.after])) return true;
        }
      }
    }
  }
  return false;
}

/** Pairs of wires that cross, leaving out where two wires meet at a port they
 *  share. Two wires into one node's different ports count when they cross on
 *  the way in. */
export function crossingPairs(specs: readonly DiagramSpec[]): number {
  const wires = routedWires(specs);
  let n = 0;
  for (let i = 0; i < wires.length; i++) {
    for (let j = i + 1; j < wires.length; j++) if (wiresCross(wires[i]!, wires[j]!)) n++;
  }
  return n;
}

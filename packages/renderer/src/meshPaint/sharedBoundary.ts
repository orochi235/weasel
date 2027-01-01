import { cubicAxisExtremaTs, cubicBounds, cubicPointAt, lerp } from '@weasel-js/geom';
import { pointsMatch, straightEdge, toleranceOf, type Edge } from './edgeGeometry';
import { blossomAt, patchEdge, type MeshPatch, type MeshPoint } from './surface';

interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Maps the other edge's parameter to this edge's: `offset + scale * t`. */
interface Match {
  other: Boundary;
  offset: number;
  scale: number;
  partial: boolean;
}

interface Boundary {
  patch: number;
  side: number;
  curve: Edge;
  box: Box;
  links: Match[];
}

export interface BoundarySample {
  t: number;
  point: MeshPoint;
}
export type SharedSides = Map<number, BoundarySample[]>;

function overlaps(a: Box, b: Box, eps: number): boolean {
  return a.minX <= b.maxX + eps && a.maxX + eps >= b.minX
    && a.minY <= b.maxY + eps && a.maxY + eps >= b.minY;
}

interface Index {
  box: Box;
  edge?: Boundary;
  children?: readonly [Index, Index];
}

function indexOf(edges: Boundary[]): Index {
  if (edges.length === 1) return { box: edges[0].box, edge: edges[0] };
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const { box: b } of edges) {
    box.minX = Math.min(box.minX, b.minX);
    box.minY = Math.min(box.minY, b.minY);
    box.maxX = Math.max(box.maxX, b.maxX);
    box.maxY = Math.max(box.maxY, b.maxY);
  }
  if (box.maxX - box.minX >= box.maxY - box.minY) {
    edges.sort((a, b) => a.box.minX + a.box.maxX - b.box.minX - b.box.maxX);
  } else {
    edges.sort((a, b) => a.box.minY + a.box.maxY - b.box.minY - b.box.maxY);
  }
  const mid = edges.length >>> 1;
  return { box, children: [indexOf(edges.slice(0, mid)), indexOf(edges.slice(mid))] };
}

function visitNear(index: Index, edge: Boundary, eps: number): void {
  if (!overlaps(index.box, edge.box, eps)) return;
  if (index.children) {
    for (const child of index.children) visitNear(child, edge, eps);
  } else if (index.edge && index.edge.patch > edge.patch) {
    link(edge, index.edge, eps);
  }
}

function parametersAt(curve: Edge, point: MeshPoint, eps: number): number[] {
  const [a, b, c, d] = curve;
  const xs = Math.max(a.x, b.x, c.x, d.x) - Math.min(a.x, b.x, c.x, d.x);
  const ys = Math.max(a.y, b.y, c.y, d.y) - Math.min(a.y, b.y, c.y, d.y);
  const axis = xs >= ys ? 'x' : 'y';
  const cuts = [0, ...cubicAxisExtremaTs(a[axis], b[axis], c[axis], d[axis]).sort((s, t) => s - t), 1];
  const at = (t: number): MeshPoint => cubicPointAt(...curve, t);
  const found: number[] = [];
  for (let i = 1; i < cuts.length; i += 1) {
    let lo = cuts[i - 1];
    let hi = cuts[i];
    const from = at(lo);
    const to = at(hi);
    if (pointsMatch(from, point, eps)) found.push(lo);
    if (i === cuts.length - 1 && pointsMatch(to, point, eps)) found.push(hi);
    if (point[axis] <= Math.min(from[axis], to[axis]) || point[axis] >= Math.max(from[axis], to[axis])) {
      continue;
    }
    const increasing = to[axis] > from[axis];
    // Bisect the monotone axis to machine precision, then test both coordinates.
    for (;;) {
      const half = (lo + hi) / 2;
      if (half === lo || half === hi) break;
      if ((at(half)[axis] < point[axis]) === increasing) lo = half;
      else hi = half;
    }
    const t = (lo + hi) / 2;
    if (pointsMatch(at(t), point, eps)) found.push(t);
  }
  return found;
}

/** Two coincident endpoints delimit the overlap of two restrictions of one cubic. */
function link(a: Boundary, b: Boundary, eps: number): void {
  const ac = a.curve;
  const bc = b.curve;
  if (ac.every((p, i) => pointsMatch(p, bc[i], eps))) return connect(a, b, 0, 1, false);
  if (ac.every((p, i) => pointsMatch(p, bc[3 - i], eps))) return connect(a, b, 1, -1, false);
  const ends: [number, number][] = [];
  for (const t of [0, 1] as const) {
    for (const s of parametersAt(ac, bc[t * 3], eps)) ends.push([s, t]);
    for (const s of parametersAt(bc, ac[t * 3], eps)) ends.push([t, s]);
  }
  for (const [a0, b0] of ends) {
    for (const [a1, b1] of ends) {
      if (a1 <= a0 || b1 === b0) continue;
      const p = blossomAt(ac, 0, a0, a1);
      const q = blossomAt(ac, 3, a0, a1);
      if (pointsMatch(p, q, eps) && ![1, 2].some((k) => !pointsMatch(p, blossomAt(ac, k, a0, a1), eps))) continue;
      if (![0, 1, 2, 3].every((k) => pointsMatch(blossomAt(ac, k, a0, a1), blossomAt(bc, k, b0, b1), eps))) continue;
      const scale = (a1 - a0) / (b1 - b0);
      return connect(a, b, a0 - b0 * scale, scale, true);
    }
  }
}

function connect(a: Boundary, b: Boundary, offset: number, scale: number, partial: boolean): void {
  a.links.push({ other: b, offset, scale, partial });
  b.links.push({ other: a, offset: -offset / scale, scale: 1 / scale, partial });
}

interface InComponent {
  edge: Boundary;
  offset: number;
  scale: number;
}

/** A component's parameter can extend beyond the first edge. Each point is evaluated on an edge that contains it. */
function shareComponent(component: InComponent[], grid: number, eps: number, tolerance: number, result: Map<number, SharedSides>): void {
  const ticks: { t: number; u: number; edge: Boundary; endpoint: boolean }[] = [];
  for (const { edge, offset, scale } of component) {
    for (let i = 0; i <= grid; i += 1) {
      const u = i / grid;
      ticks.push({ t: offset + scale * u, u, edge, endpoint: i === 0 || i === grid });
    }
  }
  ticks.sort((a, b) => a.t - b.t);
  const shared: BoundarySample[] = [];
  for (const tick of ticks) {
    const point = tick.endpoint ? tick.edge.curve[tick.u === 0 ? 0 : 3] : cubicPointAt(...tick.edge.curve, tick.u);
    const last = shared.at(-1);
    if (!last || Math.abs(last.t - tick.t) > tolerance || !pointsMatch(last.point, point, eps)) {
      shared.push({ t: tick.t, point });
    }
  }
  for (const { edge, offset, scale } of component) {
    const samples: BoundarySample[] = [];
    const lo = Math.min(offset, offset + scale) - tolerance;
    const hi = Math.max(offset, offset + scale) + tolerance;
    for (let i = lowerBound(shared, lo); i < shared.length && shared[i].t <= hi; i += 1) {
      const { t, point } = shared[i];
      const u = (t - offset) / scale;
      const step = Math.round(u * grid);
      const snapped = Math.abs(t - (offset + scale * step / grid)) <= tolerance ? step / grid : u;
      samples.push({ t: Math.min(1, Math.max(0, snapped)), point });
    }
    if (scale < 0) samples.reverse();
    const sides = result.get(edge.patch) ?? new Map();
    sides.set(edge.side, samples);
    result.set(edge.patch, sides);
  }
}

function lowerBound(samples: readonly BoundarySample[], at: number): number {
  let lo = 0;
  let hi = samples.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (samples[mid].t < at) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Samples shared by curved edges at a junction. Coincident whole edges and straight edges need no new chords. */
export function sharedBoundaries(patches: readonly MeshPatch[], grid: number): Map<number, SharedSides> {
  const result = new Map<number, SharedSides>();
  if (patches.length < 2) return result;
  const eps = toleranceOf(patches);
  const edges: Boundary[] = [];
  patches.forEach((patch, i) => {
    for (let side = 0; side < 4; side += 1) {
      const curve = patchEdge(patch, side);
      if (straightEdge(curve, eps)) continue;
      const [a, b, c, d] = curve;
      const [minX, minY, maxX, maxY] = cubicBounds(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y);
      const box = { minX, minY, maxX, maxY };
      if (Math.max(box.maxX - box.minX, box.maxY - box.minY) <= eps) continue;
      edges.push({ patch: i, side, curve, box, links: [] });
    }
  });
  if (edges.length < 2) return result;
  const index = indexOf([...edges]);
  for (const edge of edges) visitNear(index, edge, eps);
  const seen = new Set<Boundary>();
  for (const edge of edges) {
    if (seen.has(edge) || edge.links.length === 0) continue;
    seen.add(edge);
    const component: InComponent[] = [{ edge, offset: 0, scale: 1 }];
    let partial = false;
    for (const item of component) {
      for (const link of item.edge.links) {
        partial ||= link.partial;
        if (seen.has(link.other)) continue;
        seen.add(link.other);
        component.push({
          edge: link.other,
          offset: item.offset + item.scale * link.offset,
          scale: item.scale * link.scale,
        });
      }
    }
    if (partial) {
      const reach = Math.max(edge.box.maxX - edge.box.minX, edge.box.maxY - edge.box.minY);
      // Convert the geometric coincidence tolerance to the component's parameter scale.
      shareComponent(component, grid, eps, eps / reach, result);
    }
  }
  return result;
}

/**
 * A triangle mesh's boundary as one ring whose winding number at every point
 * is how many of its triangles cover that point. Edges two triangles share in
 * opposite directions cancel, so a union of the ring under the nonzero rule
 * sweeps only the mesh's outline rather than every interior edge, and none of
 * the near-parallel crossings a thin ribbon's overlapping triangles make.
 */
import type { Pair, Ring } from './adapter';

/**
 * The boundary of `rings`, each a closed triangle ring (as `junctionRings`
 * gives them), as one closed ring, or null when every edge cancels. Each
 * triangle counts once, whichever way it winds. Separate loops of the
 * boundary are joined by a bridge walked out and back, which adds nothing to
 * the winding.
 */
export function meshOutline(rings: readonly Ring[]): Ring | null {
  const { points, edges } = meshEdgeCounts(rings);
  const loops = walkLoops(edges).map((loop) => loop.map((k) => points.get(k)!));
  return loops.length === 0 ? null : bridge(loops);
}

/** A directed edge of a mesh's boundary, `n` times over. */
export interface MeshEdge {
  ax: number; ay: number; bx: number; by: number;
  n: number;
}

/** The directed edges of `rings`' boundary, as `meshOutline` walks them: each triangle counted once, wound
 *  counterclockwise, with every edge two triangles share in opposite directions cancelled. */
export function meshEdges(rings: readonly Ring[]): MeshEdge[] {
  const { points, edges } = meshEdgeCounts(rings);
  const out: MeshEdge[] = [];
  for (const [edge, n] of edges) {
    const [a, b] = edge.split('|');
    const [ax, ay] = points.get(a!)!, [bx, by] = points.get(b!)!;
    out.push({ ax, ay, bx, by, n });
  }
  return out;
}

function meshEdgeCounts(rings: readonly Ring[]): { points: Map<string, Pair>; edges: Map<string, number> } {
  const points = new Map<string, Pair>();
  // Directed edge counts, keyed `from|to`; an edge and its reverse cancel.
  const edges = new Map<string, number>();
  const keyOf = (p: Pair): string => {
    const k = `${p[0]},${p[1]}`;
    if (!points.has(k)) points.set(k, p);
    return k;
  };
  for (const ring of rings) {
    const keys = ring.slice(0, -1).map(keyOf);
    if (ringArea(ring) < 0) keys.reverse();
    for (let i = 0; i < keys.length; i++) {
      const a = keys[i], b = keys[(i + 1) % keys.length];
      if (a === b) continue;
      const back = `${b}|${a}`;
      const n = edges.get(back);
      if (n) {
        if (n === 1) edges.delete(back); else edges.set(back, n - 1);
      } else {
        const fwd = `${a}|${b}`;
        edges.set(fwd, (edges.get(fwd) ?? 0) + 1);
      }
    }
  }
  return { points, edges };
}

/** The directed edges left in `edges`, chained into closed loops of point keys. */
function walkLoops(edges: Map<string, number>): string[][] {
  const out = new Map<string, string[]>();
  for (const [edge, n] of edges) {
    const [a, b] = edge.split('|');
    let list = out.get(a);
    if (!list) {
      list = [];
      out.set(a, list);
    }
    for (let i = 0; i < n; i++) list.push(b);
  }
  const loops: string[][] = [];
  for (const start of out.keys()) {
    while ((out.get(start)?.length ?? 0) > 0) {
      const loop = [start];
      let at = out.get(start)!.pop()!;
      while (at !== start) {
        loop.push(at);
        const next = out.get(at);
        // Every point has as many edges in as out, so a walk can only end
        // where it began.
        at = next!.pop()!;
      }
      loops.push(loop);
    }
  }
  return loops;
}

/**
 * `loops` as one closed ring: each loop entered at its leftmost point from
 * the previous loop's, walked round, and left the way it came in, so every
 * bridge is crossed once each way.
 */
export function bridge(loops: Pair[][]): Ring {
  const entered = loops.map((loop) => {
    let k = 0;
    for (let i = 1; i < loop.length; i++) if (loop[i][0] < loop[k][0] || (loop[i][0] === loop[k][0] && loop[i][1] < loop[k][1])) k = i;
    return [...loop.slice(k), ...loop.slice(0, k)];
  });
  entered.sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1]);
  const ring: Ring = [];
  for (const loop of entered) {
    for (const p of loop) ring.push(p);
    ring.push(loop[0]);
  }
  for (let i = entered.length - 2; i >= 0; i--) ring.push(entered[i][0]);
  return ring;
}

/** Twice the ring's signed area, measured from its first point so that far from the origin no product rounds it away. */
function ringArea(ring: Ring): number {
  const [ox, oy] = ring[0];
  let a = 0;
  for (let i = 1; i + 2 < ring.length; i++) {
    a += (ring[i][0] - ox) * (ring[i + 1][1] - oy) - (ring[i + 1][0] - ox) * (ring[i][1] - oy);
  }
  return a;
}

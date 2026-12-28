import { createBvh } from '../bvh/bvh';
import { lerp } from '../scalar';

/** The cycles of a linked arrangement, the connected pieces they belong to, and each input's winding in each. */

/** Half-edges as `arrangement.ts` stores them: `h` runs from `origin[h]` to `origin[h ^ 1]`. */
export interface Linked {
  xs: readonly number[];
  ys: readonly number[];
  origin: readonly number[];
  next: readonly number[];
}

/**
 * The face on the left of each half-edge, as a cycle: a face's outer boundary
 * has positive area, and each connected piece of the arrangement has one
 * cycle of least area, its boundary seen from outside.
 */
export interface Cycles {
  cycleOf: Int32Array;
  cycles: number[][];
  area: Float64Array;
  /** Per cycle, the connected piece it lies in. */
  piece: Int32Array;
  /** Per piece, its outside cycle. */
  outside: Map<number, number>;
}

function pieceOfVertex(a: Linked): Int32Array {
  const parent = Int32Array.from({ length: a.xs.length }, (_, i) => i);
  const find = (v: number): number => {
    while (parent[v] !== v) { parent[v] = parent[parent[v]!]!; v = parent[v]!; }
    return v;
  };
  for (let h = 0; h < a.origin.length; h += 2) parent[find(a.origin[h]!)] = find(a.origin[h + 1]!);
  for (let v = 0; v < parent.length; v++) parent[v] = find(v);
  return parent;
}

export function cyclesOf(a: Linked): Cycles {
  const pieceOf = pieceOfVertex(a);
  const cycleOf = new Int32Array(a.origin.length).fill(-1);
  const cycles: number[][] = [];
  const area: number[] = [];
  const piece: number[] = [];
  for (let start = 0; start < a.origin.length; start++) {
    if (cycleOf[start] !== -1) continue;
    const c: number[] = [];
    let twice = 0;
    let h = start;
    const ox = a.xs[a.origin[start]!]!, oy = a.ys[a.origin[start]!]!;
    do {
      cycleOf[h] = cycles.length;
      c.push(h);
      const u = a.origin[h]!, v = a.origin[h ^ 1]!;
      twice += (a.xs[u]! - ox) * (a.ys[v]! - oy) - (a.xs[v]! - ox) * (a.ys[u]! - oy);
      h = a.next[h]!;
    } while (h !== start);
    cycles.push(c);
    area.push(twice / 2);
    piece.push(pieceOf[a.origin[start]!]!);
  }
  const outside = new Map<number, number>();
  piece.forEach((p, i) => {
    const best = outside.get(p);
    if (best === undefined || area[i]! < area[best]!) outside.set(p, i);
  });
  return { cycleOf, cycles, area: Float64Array.from(area), piece: Int32Array.from(piece), outside };
}

/** The leftmost, then lowest, vertex on cycle `c`. */
export function leftmost(a: Linked, cycle: readonly number[]): number {
  let best = a.origin[cycle[0]!]!;
  for (const h of cycle) {
    const v = a.origin[h]!;
    if (a.xs[v]! < a.xs[best]! || (a.xs[v]! === a.xs[best]! && a.ys[v]! < a.ys[best]!)) best = v;
  }
  return best;
}

/** The box of a cycle, in the arrangement's coordinates. */
export function cycleBounds(a: Linked, cycle: readonly number[]): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const h of cycle) {
    const v = a.origin[h]!, x = a.xs[v]!, y = a.ys[v]!;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}

function addRuns(winding: Map<number, number>, runs: readonly number[], sign: number): void {
  for (let k = 0; k < runs.length; k += 2) {
    const input = runs[k]!, count = (winding.get(input) ?? 0) + sign * runs[k + 1]!;
    if (count === 0) winding.delete(input);
    else winding.set(input, count);
  }
}

/** Read each cycle with one sparse winding map, updated as the walk crosses and retraces edges.
 *  `runs[e]` holds [input, count] pairs oriented along the forward half-edge. */
export function cycleWindings<T>(
  a: Linked, c: Cycles, runs: readonly (readonly number[])[], read: (winding: ReadonlyMap<number, number>) => T,
): T[] {
  const result: T[] = [];
  const done = new Uint8Array(c.cycles.length);
  const pieces = c.outside.size > 1
    ? createBvh(2, Array.from(c.outside, ([piece, start]) => [piece, cycleBounds(a, c.cycles[start]!)] as const))
    : undefined;
  const edges = new Map<number, number[]>();
  if (pieces) for (let e = 0; e < runs.length; e++) {
    const piece = c.piece[c.cycleOf[2 * e]!]!;
    const list = edges.get(piece);
    if (list) list.push(e);
    else edges.set(piece, [e]);
  }
  const winding = new Map<number, number>();
  for (const [piece, start] of c.outside) {
    winding.clear();
    const v = leftmost(a, c.cycles[start]!);
    const px = a.xs[v]!, py = a.ys[v]!;
    // A ray crossing an entire disjoint piece has zero net winding from it.
    pieces?.queryPoint([px, py], (other) => {
      if (other === piece) return;
      for (const e of edges.get(other)!) {
        const u = a.origin[2 * e]!, w = a.origin[2 * e + 1]!;
        const y0 = a.ys[u]!, y1 = a.ys[w]!;
        if ((y0 > py) === (y1 > py)) continue;
        const x = lerp(a.xs[u]!, a.xs[w]!, (py - y0) / (y1 - y0));
        if (x > px) addRuns(winding, runs[e]!, y1 > y0 ? 1 : -1);
      }
    });
    done[start] = 1;
    result[start] = read(winding);
    const stack = [{ cycle: start, index: 0, entered: -1 }];
    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const cycle = c.cycles[frame.cycle]!;
      if (frame.index === cycle.length) {
        const h = frame.entered;
        if (h >= 0) addRuns(winding, runs[h >> 1]!, h & 1 ? -1 : 1);
        stack.pop();
        continue;
      }
      const h = cycle[frame.index++]!, next = c.cycleOf[h ^ 1]!;
      if (done[next]) continue;
      addRuns(winding, runs[h >> 1]!, h & 1 ? 1 : -1);
      done[next] = 1;
      result[next] = read(winding);
      stack.push({ cycle: next, index: 0, entered: h });
    }
  }
  return result;
}

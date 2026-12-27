/** Coloring a triangulated fill along its outline where two outlines' edges meet, or one repeats a point. */

import type { AnchorSample, FlattenedContours } from './crossings';

/** A mesh as growing arrays, its anchors as `Mesh` has them. */
export interface MeshParts {
  coords: number[];
  indices: number[];
  anchorA: number[];
  anchorB: number[];
  anchorT: number[];
}

/**
 * `mesh`, the triangulated `flat`, with each boundary edge blending between its
 * own two samples. A vertex `flat.arriving` names takes two mesh vertices at one
 * position, one for the triangle on the edge arriving there and one for the
 * rest. A triangle on both of a corner's edges is split at a point inside it,
 * which leaves its sides whole, so no neighbor gains a T-junction. `meshOf` gives
 * the mesh vertex of each of `flat`'s, -1 for none.
 */
export function splitJunctions(mesh: MeshParts, flat: FlattenedContours, meshOf: (vertex: number) => number): MeshParts {
  const { arriving } = flat;
  if (!arriving) return mesh;
  const out: MeshParts = {
    coords: mesh.coords.slice(), indices: [],
    anchorA: mesh.anchorA.slice(), anchorB: mesh.anchorB.slice(), anchorT: mesh.anchorT.slice(),
  };
  const next = nextOnRing(flat, meshOf, mesh.coords.length / 2);
  const push = (x: number, y: number, s: AnchorSample): number => {
    out.anchorA.push(s.a); out.anchorB.push(s.b); out.anchorT.push(s.t);
    return out.coords.push(x, y) / 2 - 1;
  };
  /** The vertex an edge arriving at `v` ends on. */
  const arrival = new Map<number, number>();
  arriving.forEach((sample, vertex) => {
    const v = meshOf(vertex);
    if (v >= 0) arrival.set(v, push(mesh.coords[v * 2], mesh.coords[v * 2 + 1], sample));
  });
  const arrivalAt = (v: number): number => arrival.get(v) ?? v;

  for (let i = 0; i < mesh.indices.length; i += 3) {
    const tri = mesh.indices.slice(i, i + 3);
    const arrives = tri.map((v) => next[tri[0]] === v || next[tri[1]] === v || next[tri[2]] === v);
    const both = tri.findIndex((v, k) => arrives[k] && arrival.has(v) && tri.includes(next[v]));
    if (both < 0) {
      out.indices.push(...tri.map((v, k) => (arrives[k] ? arrivalAt(v) : v)));
      continue;
    }
    const before = tri.find((v) => next[v] === tri[both])!;
    const mid = (axis: number) => tri.reduce((sum, v) => sum + mesh.coords[v * 2 + axis] / 3, 0);
    const inner = push(mid(0), mid(1), { a: mesh.anchorA[before], b: mesh.anchorB[before], t: mesh.anchorT[before] });
    for (let k = 0; k < 3; k++) {
      const u = tri[k], w = tri[(k + 1) % 3];
      out.indices.push(next[w] === u ? arrivalAt(u) : u, next[u] === w ? arrivalAt(w) : w, inner);
    }
  }
  return out;
}

/** For each of `n` mesh vertices, the one after it on its ring; -1 for one on none. */
function nextOnRing({ coords, contourStarts }: FlattenedContours, meshOf: (vertex: number) => number, n: number): Int32Array {
  const next = new Int32Array(n).fill(-1);
  contourStarts.forEach((start, c) => {
    const end = c + 1 < contourStarts.length ? contourStarts[c + 1] : coords.length / 2;
    if (meshOf(start) < 0) return;
    for (let i = start; i < end; i++) next[meshOf(i)] = meshOf(i + 1 < end ? i + 1 : start);
  });
  return next;
}

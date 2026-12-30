import type { Mesh } from '@weasel-js/geom/tessellate';
import { createPart } from '@weasel-js/registry';

/** How far one triangle must reach into another to cover it, as a share of the largest coordinate: past float32's
 *  rounding of an edge two triangles share. */
const REACH = 2 ** -20;

/** Whether any two of a mesh's triangles cover the same ground, beyond the edges they share. Kept per mesh. */
export const coversTwice = createPart(({ vertices, indices }: Mesh): boolean => {
  const n = indices.length / 3;
  if (n < 2) return false;
  const boxes = new Float32Array(n * 4);
  const reachOf = new Float32Array(n);
  const all = [Infinity, Infinity, -Infinity, -Infinity];
  for (let t = 0; t < n; t++) {
    for (let axis = 0; axis < 2; axis++) {
      const a = vertices[indices[t * 3] * 2 + axis];
      const b = vertices[indices[t * 3 + 1] * 2 + axis];
      const c = vertices[indices[t * 3 + 2] * 2 + axis];
      reachOf[t] = Math.max(reachOf[t], Math.abs(a) * REACH, Math.abs(b) * REACH, Math.abs(c) * REACH);
      all[axis] = Math.min(all[axis], boxes[t * 4 + axis] = Math.min(a, b, c));
      all[axis + 2] = Math.max(all[axis + 2], boxes[t * 4 + axis + 2] = Math.max(a, b, c));
    }
  }
  // Swept along the longer side, where the fewest triangles share a stretch.
  const along = all[2] - all[0] >= all[3] - all[1] ? 0 : 1;
  const across = 1 - along;
  const order = Uint32Array.from({ length: n }, (_, t) => t).sort((s, t) => boxes[s * 4 + along] - boxes[t * 4 + along]);
  for (let i = 0; i < n; i++) {
    const s = order[i];
    const end = boxes[s * 4 + along + 2];
    for (let j = i + 1; j < n && boxes[order[j] * 4 + along] < end; j++) {
      const t = order[j];
      const reach = Math.max(reachOf[s], reachOf[t]);
      const sharedAlong = Math.min(end, boxes[t * 4 + along + 2]) - boxes[t * 4 + along];
      if (sharedAlong <= reach) continue;
      const shared = Math.min(boxes[s * 4 + across + 2], boxes[t * 4 + across + 2])
        - Math.max(boxes[s * 4 + across], boxes[t * 4 + across]);
      if (shared > reach && !apart(vertices, indices, s, t, reach) && !apart(vertices, indices, t, s, reach)) return true;
    }
  }
  return false;
});

/** Whether a line along one of triangle `s`'s edges has `s` on one side and `t`, but for `reach`, on the other. */
function apart(v: Float32Array, indices: Uint32Array, s: number, t: number, reach: number): boolean {
  for (let e = 0; e < 3; e++) {
    const a = indices[s * 3 + e] * 2, b = indices[s * 3 + (e + 1) % 3] * 2, c = indices[s * 3 + (e + 2) % 3] * 2;
    const dx = v[b] - v[a], dy = v[b + 1] - v[a + 1];
    const length = Math.hypot(dx, dy);
    if (length === 0) continue;
    const from = (p: number): number => ((v[p] - v[a]) * dy - (v[p + 1] - v[a + 1]) * dx) / length;
    const inside = from(c) < 0 ? -1 : 1;
    let most = -Infinity;
    for (let k = 0; k < 3; k++) most = Math.max(most, from(indices[t * 3 + k] * 2) * inside);
    if (most <= reach) return true;
  }
  return false;
}

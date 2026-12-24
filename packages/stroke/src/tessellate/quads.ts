import { outsideOf, type Seg } from './ribbon';

/**
 * Each segment's quad, from its four corners at `segBaseIdx`: +n start, −n start, +n end, −n end.
 *
 * Where a join is drawn from the joint itself (`inner` −1), its wedge ends partway along both quads' edges
 * there. An edge meeting the middle of another cracks open once the rasterizer snaps its vertices to its
 * grid, so those quads take a vertex at the joint too and share whole edges with the wedge. `added` is
 * called with the join after each such vertex is pushed to `out.verts`, to fill in the rest of it.
 */
export function emitQuads(
  segs: readonly Seg[], segBaseIdx: readonly number[], joinCount: number, inner: readonly number[],
  out: { verts: number[]; idx: number[] }, added: (join: number) => void,
): void {
  const { verts, idx } = out;
  const n = segs.length;
  const starts = new Array<number>(n).fill(-1), ends = new Array<number>(n).fill(-1);
  for (let j = 0; j < joinCount; j++) {
    const next = (j + 1) % n;
    const a = segs[j], b = segs[next];
    if (inner[j] >= 0 || outsideOf(a, b) === null) continue;
    // An offset can carry both edges to one side of the path, where the joint is not on the quad.
    const onA = a.posB > 0 && a.negB > 0, onB = b.posA > 0 && b.negA > 0;
    if (!onA && !onB) continue;
    const joint = verts.length / 2;
    verts.push(a.bx, a.by);
    added(j);
    if (onA) ends[j] = joint;
    if (onB) starts[next] = joint;
  }
  for (let s = 0; s < n; s++) {
    const base = segBaseIdx[s], start = starts[s], end = ends[s];
    if (start < 0) idx.push(base, base + 1, base + 2);
    else idx.push(base, start, base + 2, start, base + 1, base + 2);
    if (end < 0) idx.push(base + 1, base + 3, base + 2);
    else idx.push(base + 1, base + 3, end, base + 1, end, base + 2);
  }
}

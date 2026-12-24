import { IMPLICIT_ANCHOR } from './polyline';

/**
 * A tessellated representation of a Path, ready to upload to GL.
 *
 * - `vertices` is interleaved x,y in path-local coordinates.
 * - `indices` are triangle indices into `vertices`.
 * - `requiresStencil` is set for `'evenodd'` paths whose crossings were not
 *   resolved: doing so would take more work than `MAX_EVENODD_RESOLVE_WORK`
 *   allows, or the resolved boundary would not close into loops. Their
 *   triangulation is a *naive* per-contour fan rather than a clean
 *   inside/outside one, and the renderer must use a stencil two-pass for it.
 * - `anchorA` / `anchorB` / `anchorT` parameterize each mesh vertex by
 *   the two consecutive path anchors it lies between and the arc-length
 *   fraction along that segment (0 = at A, 1 = at B). Vertices that fall
 *   exactly on an anchor set A === B and t = 0. Anchors are the authored
 *   path's: a point a cut corner adds is on that corner's anchor. Used at draw time when
 *   the DrawCommand supplies per-anchor colors. Optional — emitted by the
 *   path tessellators.
 */
export interface Mesh {
  readonly vertices: Float32Array;
  readonly indices: Uint32Array;
  readonly requiresStencil?: boolean;
  readonly anchorA?: Uint32Array;
  readonly anchorB?: Uint32Array;
  readonly anchorT?: Float32Array;
  /** The point `vertices` are measured from, as `PolygonPath.origin`, which
   *  a mesh built from such a path carries. Absent is `(0, 0)`. */
  readonly origin?: { readonly x: number; readonly y: number };
}

/** `mesh` of a corner-resolved path, its anchors renumbered to the authored path's by `sources`, as
 *  `resolveCornersWithSources` gives them. A null `sources` answers `mesh` itself. */
export function withAuthoredAnchors(mesh: Mesh, sources: Uint32Array | null): Mesh {
  const { anchorA, anchorB, anchorT } = mesh;
  if (!sources || !anchorA || !anchorB || !anchorT) return mesh;
  const authored = (id: number): number => (id === IMPLICIT_ANCHOR ? id : sources[id]);
  const a = anchorA.map(authored);
  const b = anchorB.map(authored);
  return { ...mesh, anchorA: a, anchorB: b, anchorT: anchorT.map((t, i) => (a[i] === b[i] ? 0 : t)) };
}

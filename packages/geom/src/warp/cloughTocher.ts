/**
 * A smooth map through a deformed triangle mesh: the Clough–Tocher
 * interpolant (Farin's reduced form). Each triangle is split at its centroid
 * into three cubic pieces built from the vertices' positions and derivatives,
 * and the derivative across every edge, between triangles and inside one, is
 * the same on both sides, save at an edge where that would fold a triangle
 * over, which gets a kink instead. Only the triangle holding a point is read,
 * so a point costs what one cubic costs.
 */
import type { ArapMesh } from './arap';
import { PIECES, STRIDE, type RestFrames } from './cloughTocherOrdinates';
import { unfoldedOrdinates } from './cloughTocherUnfold';
import type { MeshSpot } from './meshMap';

/**
 * The cubic piece's value at weights `w` (on corners 0, 1, 2) inside the
 * triangle, plus its derivative along the weight step `d` where one is given.
 */
function evaluate(o: Float64Array, base: number, w: readonly number[], d: readonly number[] = [0, 0, 0]): { x: number; y: number } {
  const k = w[0] <= w[1] && w[0] <= w[2] ? 0 : w[1] <= w[2] ? 1 : 2;
  const a = (k + 1) % 3, b = (k + 2) % 3;
  const u = w[a] - w[k], v = w[b] - w[k], s = 3 * w[k];
  const du = d[a] - d[k], dv = d[b] - d[k], ds = 3 * d[k];
  const c0 = u * u * u + 3 * u * u * du;
  const c1 = v * v * v + 3 * v * v * dv;
  const c2 = s * s * s + 3 * s * s * ds;
  const c3 = 3 * (u * u * v + 2 * u * v * du + u * u * dv);
  const c4 = 3 * (u * v * v + v * v * du + 2 * u * v * dv);
  const c5 = 3 * (u * u * s + 2 * u * s * du + u * u * ds);
  const c6 = 3 * (u * s * s + s * s * du + 2 * u * s * ds);
  const c7 = 3 * (v * v * s + 2 * v * s * dv + v * v * ds);
  const c8 = 3 * (v * s * s + s * s * dv + 2 * v * s * ds);
  const c9 = 6 * (u * v * s + v * s * du + u * s * dv + u * v * ds);
  const q = PIECES[k];
  const sum = (c: number) =>
    c0 * o[base + q[0] + c] + c1 * o[base + q[1] + c] + c2 * o[base + q[2] + c] + c3 * o[base + q[3] + c]
    + c4 * o[base + q[4] + c] + c5 * o[base + q[5] + c] + c6 * o[base + q[6] + c] + c7 * o[base + q[7] + c]
    + c8 * o[base + q[8] + c] + c9 * o[base + q[9] + c];
  return { x: sum(0), y: sum(1) };
}

/**
 * The smooth map carrying `mesh` onto its vertices placed at `at`, read at a
 * point's spot. A spot outside its triangle, a point off the mesh, takes the
 * value and derivative at the closest point on its edge and steps on from
 * there in a straight line, so the map runs on smoothly past the outline
 * without the cubic's growth far from it.
 */
export function cloughTocherMap(mesh: ArapMesh, frames: RestFrames, at: Float64Array): (spot: MeshSpot) => { x: number; y: number } {
  const ordinates = unfoldedOrdinates(mesh, frames, at);
  return ({ tri, w0, w1, w2, boundary }) => {
    const base = STRIDE * tri;
    if (!boundary) return evaluate(ordinates, base, [w0, w1, w2]);
    return evaluate(ordinates, base, boundary, [w0 - boundary[0], w1 - boundary[1], w2 - boundary[2]]);
  };
}

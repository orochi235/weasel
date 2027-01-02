import { lerp, type Rect } from '@weasel-js/geom';

/**
 * Coons and tensor-product patch surfaces — PDF's shading types 6 and 7, as
 * pure geometry.
 *
 * A patch is a curved quadrilateral: four cubic Bézier edges and a color at
 * each corner. A Coons patch reads its interior off the boundary alone; a
 * tensor patch adds four interior control points that pull it around.
 */

/** A point in the patch's own space. */
export interface MeshPoint {
  x: number;
  y: number;
}

/** A Coons patch's twelve boundary points, in walk order. */
export type CoonsPatchPoints = readonly [
  MeshPoint, MeshPoint, MeshPoint, MeshPoint, MeshPoint, MeshPoint,
  MeshPoint, MeshPoint, MeshPoint, MeshPoint, MeshPoint, MeshPoint,
];

/** A tensor patch's sixteen points: the twelve of the boundary walk, then the four interior ones. */
export type TensorPatchPoints = readonly [...CoonsPatchPoints, MeshPoint, MeshPoint, MeshPoint, MeshPoint];

/** A patch's points: twelve or sixteen, and no other count, since every reader dereferences fixed indices. */
export type MeshPatchPoints = CoonsPatchPoints | TensorPatchPoints;

/**
 * One patch.
 *
 * `points` walks the boundary: corner 0, the two control points of the edge
 * leaving it, corner 1, its two, and so on — twelve points, ending with the
 * two controls that return to corner 0. A tensor patch appends its four
 * interior points. Indexing the bicubic control net `(i, j)` with `i` along
 * `u` (corner 0 toward corner 1) and `j` along `v` (corner 1 toward corner 2),
 * as `bicubicNet` does, they come in the order `(1,1)`, `(2,1)`, `(2,2)`,
 * `(1,2)`: each beside corner 0, 1, 2 and 3 in turn. That is PDF's order,
 * which PDF writes `p11 p12 p22 p21` because its subscripts put `v` first.
 * Twelve points is a Coons patch and sixteen is a tensor patch.
 *
 * `colors` are the corner colors in the same walk order.
 */
export interface MeshPatch<TColor = string> {
  points: MeshPatchPoints;
  colors: readonly [TColor, TColor, TColor, TColor];
}

/** `list` as a patch's points. It is how a patch is built or its points mapped (`patchPoints(patch.points.map(f))`)
 *  without casting: any count but twelve or sixteen throws a `RangeError`. */
export function patchPoints(list: readonly MeshPoint[]): MeshPatchPoints {
  if (list.length !== 12 && list.length !== 16) {
    throw new RangeError(`patchPoints: a patch has 12 or 16 points, not ${list.length}`);
  }
  return list as MeshPatchPoints;
}

/** Corner `i` of the boundary walk. */
export function patchCorner(patch: MeshPatch<unknown>, i: number): MeshPoint {
  return patch.points[(i & 3) * 3];
}

/** `true` when the patch carries the four interior points a tensor patch adds. */
export function isTensorPatch<T>(patch: MeshPatch<T>): patch is MeshPatch<T> & { points: TensorPatchPoints } {
  return patch.points.length === 16;
}

/** A patch is twelve finite boundary points, or sixteen with the interior, and four corner colors. Anything
 *  else, a document's patch with a list missing included, cannot be evaluated, and saying so here beats
 *  painting nonsense. It takes anything, so a reader of a document narrows what it read through it. */
export function isValidPatch(patch: unknown): patch is MeshPatch<unknown> {
  if (typeof patch !== 'object' || patch === null) return false;
  const { points, colors } = patch as { points?: unknown; colors?: unknown };
  if (!Array.isArray(points) || !Array.isArray(colors) || colors.length !== 4) return false;
  if (points.length !== 12 && points.length !== 16) return false;
  return points.every((p: Partial<MeshPoint> | null) => Number.isFinite(p?.x) && Number.isFinite(p?.y));
}

function bezier(p0: MeshPoint, p1: MeshPoint, p2: MeshPoint, p3: MeshPoint, t: number): MeshPoint {
  const s = 1 - t;
  const a = s * s * s;
  const b = 3 * s * s * t;
  const c = 3 * s * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

/** The edge leaving corner `i`, as its four control points. */
export function patchEdge(patch: MeshPatch<unknown>, i: number): [MeshPoint, MeshPoint, MeshPoint, MeshPoint] {
  const p = patch.points;
  const a = (i & 3) * 3;
  return [p[a], p[a + 1], p[a + 2], p[((i + 1) & 3) * 3]];
}

/**
 * The patch surface at `(u, v)`, both in `0..1`.
 *
 * `u` runs along the edge leaving corner 0 and `v` along the edge leaving
 * corner 1, so `(0,0)` is corner 0, `(1,0)` corner 1, `(1,1)` corner 2 and
 * `(0,1)` corner 3 — the same walk `colors` is in.
 */
export function evalPatch(patch: MeshPatch<unknown>, u: number, v: number): MeshPoint {
  return isTensorPatch(patch) ? evalTensor(patch, u, v) : evalCoons(patch, u, v);
}

function evalCoons(patch: MeshPatch<unknown>, u: number, v: number): MeshPoint {
  const [b0, b1, b2, b3] = patchEdge(patch, 0);        // corner 0 → 1, along u at v=0
  const [r0, r1, r2, r3] = patchEdge(patch, 1);        // corner 1 → 2, along v at u=1
  const [t0, t1, t2, t3] = patchEdge(patch, 2);        // corner 2 → 3, along u at v=1
  const [l0, l1, l2, l3] = patchEdge(patch, 3);        // corner 3 → 0, along v at u=0

  const bottom = bezier(b0, b1, b2, b3, u);
  const top = bezier(t0, t1, t2, t3, 1 - u);      // walks 2 → 3, so reverse it
  const right = bezier(r0, r1, r2, r3, v);
  const left = bezier(l0, l1, l2, l3, 1 - v);     // walks 3 → 0, so reverse it

  const c0 = patchCorner(patch, 0);
  const c1 = patchCorner(patch, 1);
  const c2 = patchCorner(patch, 2);
  const c3 = patchCorner(patch, 3);

  // The Coons construction: the two ruled surfaces between opposite edges,
  // minus the bilinear surface through the corners they both already carry.
  const ruledU = (a: number, b: number): number => (1 - v) * a + v * b;
  const ruledV = (a: number, b: number): number => (1 - u) * a + u * b;
  const corner = (k0: number, k1: number, k2: number, k3: number): number =>
    (1 - u) * (1 - v) * k0 + u * (1 - v) * k1 + u * v * k2 + (1 - u) * v * k3;

  return {
    x: ruledU(bottom.x, top.x) + ruledV(left.x, right.x)
      - corner(c0.x, c1.x, c2.x, c3.x),
    y: ruledU(bottom.y, top.y) + ruledV(left.y, right.y)
      - corner(c0.y, c1.y, c2.y, c3.y),
  };
}

/** The bicubic control net a tensor patch's sixteen points make, as
 *  `net[i][j]` with `i` along `u` and `j` along `v`. */
function tensorNet(patch: { points: TensorPatchPoints }): MeshPoint[][] {
  const p = patch.points;
  // Boundary, read off the same walk; interior from the four trailing points.
  return [
    [p[0], p[11], p[10], p[9]],
    [p[1], p[12], p[15], p[8]],
    [p[2], p[13], p[14], p[7]],
    [p[3], p[4], p[5], p[6]],
  ];
}

const BERNSTEIN = (t: number): [number, number, number, number] => {
  const s = 1 - t;
  return [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
};

/** The derivative of each of `BERNSTEIN`'s weights. */
const BERNSTEIN_SLOPE = (t: number): [number, number, number, number] => {
  const s = 1 - t;
  return [-3 * s * s, 3 * s * (s - 2 * t), 3 * t * (2 * s - t), 3 * t * t];
};

function evalTensor(patch: { points: TensorPatchPoints }, u: number, v: number): MeshPoint {
  const net = tensorNet(patch);
  const bu = BERNSTEIN(u);
  const bv = BERNSTEIN(v);
  let x = 0;
  let y = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const w = bu[i] * bv[j];
      x += w * net[i][j].x;
      y += w * net[i][j].y;
    }
  }
  return { x, y };
}

/**
 * The four corner weights at `(u, v)` — bilinear, in the corner walk order.
 */
export function cornerWeights(u: number, v: number): [number, number, number, number] {
  return [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v];
}

/** Axis-aligned bounds of a patch: the union, over a `steps` × `steps` split of it, of each piece's control
 *  net. A piece's net encloses the piece, so the box encloses the surface, and it closes in on it as the
 *  pieces shrink, where the control points of the whole patch alone bound it loosely. `steps` is a positive
 *  whole number, and anything else throws a `RangeError`. */
export function patchBounds(
  patch: MeshPatch<unknown>, steps = 8,
): Rect {
  if (!Number.isSafeInteger(steps) || steps < 1) {
    throw new RangeError(`patchBounds: steps must be a positive whole number, not ${steps}`);
  }
  const net = bicubicNet(patch);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < steps; i++) {
    const s0 = i / steps, s1 = (i + 1) / steps;
    const rows = net.map((row) => [0, 1, 2, 3].map((k) => blossomAt(row, k, s0, s1)));
    for (let j = 0; j < steps; j++) {
      const t0 = j / steps, t1 = (j + 1) / steps;
      for (let a = 0; a < 4; a++) {
        const column = [rows[0][a], rows[1][a], rows[2][a], rows[3][a]];
        for (let b = 0; b < 4; b++) {
          const p = blossomAt(column, b, t0, t1);
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
      }
    }
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** The bicubic net a patch evaluates as, indexed `[u][v]` as `tensorNet` is: a Coons patch's interior is the
 *  one that makes the tensor surface equal the Coons one (PDF's type 6 to type 7 rule). */
export function bicubicNet(patch: MeshPatch<unknown>): MeshPoint[][] {
  if (isTensorPatch(patch)) return tensorNet(patch);
  const p = patch.points;
  const n: MeshPoint[][] = [
    [p[0], p[11], p[10], p[9]],
    [p[1], p[1], p[1], p[8]],
    [p[2], p[2], p[2], p[7]],
    [p[3], p[4], p[5], p[6]],
  ];
  for (const i of [1, 2]) {
    for (const j of [1, 2]) {
      const I = i === 1 ? 0 : 3, J = j === 1 ? 0 : 3, fI = 3 - I, fJ = 3 - J;
      const mix = (k: 'x' | 'y'): number => (
        -4 * n[I][J][k] + 6 * (n[I][j][k] + n[i][J][k]) - 2 * (n[I][fJ][k] + n[fI][J][k])
        + 3 * (n[fI][j][k] + n[i][fJ][k]) - n[fI][fJ][k]
      ) / 9;
      n[i][j] = { x: mix('x'), y: mix('y') };
    }
  }
  return n;
}

/** Six distinct parameters: the cross product of a bicubic surface's partials has degree 5 in each, so one zero
 *  at all 6 × 6 of them is zero everywhere. */
const AREA_SAMPLES = [0.5, 0.3, 0.7, 0.1, 0.9, 0].map((t) => ({ at: BERNSTEIN(t), slope: BERNSTEIN_SLOPE(t) }));

/** Rounding a collapsed patch's partials can carry, in units of its coordinates' own rounding. */
const AREA_ROUNDING = 1024 * Number.EPSILON;

/** `false` for a valid patch collapsed onto a line, a curve, or a point, whose surface has no area anywhere. */
export function hasArea(patch: MeshPatch<unknown>): boolean {
  const net = bicubicNet(patch).flat();
  const x = unitAxis(net.map((p) => p.x));
  const y = unitAxis(net.map((p) => p.y));
  if (!x || !y) return false;
  const tolerance = AREA_ROUNDING * (x.reach + y.reach);
  return AREA_SAMPLES.some((u) => AREA_SAMPLES.some((v) => {
    const cross = weighNet(x.values, u.slope, v.at) * weighNet(y.values, u.at, v.slope)
      - weighNet(y.values, u.slope, v.at) * weighNet(x.values, u.at, v.slope);
    return Math.abs(cross) > tolerance;
  }));
}

/** One axis of a net scaled to an extent of 1, and how far from the origin it reaches in extents, which is what
 *  its rounding grows with. `null` when it has no extent. */
function unitAxis(values: readonly number[]): { values: number[]; reach: number } | null {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const extent = hi - lo;
  if (!(extent > 0)) return null;
  return { values: values.map((v) => (v - lo) / extent), reach: Math.max(Math.abs(lo), Math.abs(hi)) / extent };
}

/** A flattened net's values summed under the weights `wu` along `u` and `wv` along `v`. */
function weighNet(values: readonly number[], wu: readonly number[], wv: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) sum += wu[i] * wv[j] * values[i * 4 + j];
  return sum;
}

/** Control point `k` of the cubic `c` cut to `[a, b]`: its blossom at `a` taken `3 − k` times and `b` `k` times. */
export function blossomAt(c: readonly MeshPoint[], k: number, a: number, b: number): MeshPoint {
  const ts = [k > 2 ? b : a, k > 1 ? b : a, k > 0 ? b : a];
  let pts = c;
  for (const t of ts) {
    const next: MeshPoint[] = [];
    for (let m = 0; m + 1 < pts.length; m++) {
      next.push({ x: lerp(pts[m].x, pts[m + 1].x, t), y: lerp(pts[m].y, pts[m + 1].y, t) });
    }
    pts = next;
  }
  return pts[0];
}

/**
 * A warp as data: what a shape was warped by, held beside the shape so the
 * warp can be edited again later. Each kind names its controls in the same
 * space as the path it warps.
 */
import type { PolygonPath } from '../path';
import { pathToAnchors, type PenAnchor } from '../paths/anchors';
import { resolveCorners } from '../paths/corners';
import { cubicPointAt, type Point } from '../paths/cubicMath';
import { polynomialRoots01 } from '../polyRoots';
import { meshGridFrom, meshGridOver, bicubicMesh, coonsMesh, type MeshGrid } from './mesh';
import { bilinearQuad, squareToQuadHomography, type Quad, type UvMap } from './quad';
import type { Rect } from '../box';

/** An axis-aligned box: the area a plane warp or a cloth warp was laid over. */
export type WarpRect = Rect;

/** How a plane warp maps its box onto its corners. `free` is bilinear, and bends
 *  straight lines; `perspective` is projective, and keeps them straight. */
export type PlaneMode = 'free' | 'perspective';

/** How a cloth warp interpolates its mesh. See `bicubicMesh` and `coonsMesh`. */
export type ClothMapping = 'bicubic' | 'coons';

/** The box's four corners, each dragged on its own. */
export interface PlaneWarp {
  kind: 'plane';
  mode: PlaneMode;
  box: WarpRect;
  /** Where the box's top-left, top-right, bottom-right and bottom-left went. */
  corners: Quad;
}

/** A grid of control points laid over the box. */
export interface ClothWarp {
  kind: 'cloth';
  mapping: ClothMapping;
  box: WarpRect;
  mesh: MeshGrid;
}

/** A pin: where it was placed on the unwarped shape, and where it is now. */
export interface WarpPin {
  from: Point;
  to: Point;
}

/** Pins on the shape, each dragged on its own. */
export interface PinWarp {
  kind: 'pin';
  pins: readonly WarpPin[];
}

/** A warp laid over a box, which maps the plane whatever shape is under it. */
export type BoxWarp = PlaneWarp | ClothWarp;

/** Any of the warps a path can hold. */
export type PathWarp = BoxWarp | PinWarp;

/** A plane warp over `box` that leaves it where it is. */
export function planeOver(box: WarpRect, mode: PlaneMode = 'free'): PlaneWarp {
  const { x, y, width: w, height: h } = box;
  return {
    kind: 'plane',
    mode,
    box: { ...box },
    corners: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }],
  };
}

/** A cloth warp of `rows` × `cols` patches over `box` that leaves it where it is. */
export function clothOver(
  box: WarpRect,
  rows: number,
  cols: number,
  mapping: ClothMapping = 'bicubic',
): ClothWarp {
  return { kind: 'cloth', mapping, box: { ...box }, mesh: meshGridOver(box, rows, cols) };
}

/** `warp` with a mesh of `rows` × `cols` patches, placed where the current
 *  mesh carries an even grid, so the shape changes as little as a coarser or
 *  finer grid allows. */
export function resizeCloth(warp: ClothWarp, rows: number, cols: number): ClothWarp {
  if (warp.mesh.rows === rows && warp.mesh.cols === cols) return warp;
  return { ...warp, mesh: meshGridFrom(clothUvMap(warp), rows, cols) };
}

/** Where `warp`'s mesh puts each point of the unit square, `(u, v)` in [0, 1]², by its `mapping`: the map a cloth
 *  warp applies once its box is laid on the square. Sampling it directly draws the mesh even over a box of no width
 *  or height. */
export function clothUvMap(warp: ClothWarp): UvMap {
  return warp.mapping === 'coons' ? coonsMesh(warp.mesh) : bicubicMesh(warp.mesh);
}

function boxUv(box: WarpRect, uv: UvMap): (p: Point) => Point {
  const sx = box.width === 0 ? 0 : 1 / box.width;
  const sy = box.height === 0 ? 0 : 1 / box.height;
  return (p) => uv((p.x - box.x) * sx, (p.y - box.y) * sy);
}

/** Whether the segment from `a` to `b` stays where `w`, a linear function of the point, is positive. */
function staysPositive(w: (p: Point) => number, a: PenAnchor, b: PenAnchor): boolean {
  const c1 = a.outHandle ?? a, c2 = b.inHandle ?? b;
  const [w0, w1, w2, w3] = [w(a), w(c1), w(c2), w(b)];
  if (!(w0 > 0 && w3 > 0)) return false;
  if (w1 > 0 && w2 > 0) return true;
  const [d0, d1, d2] = [w1 - w0, w2 - w1, w3 - w2];
  return polynomialRoots01([d0, 2 * (d1 - d0), d0 - 2 * d1 + d2]).every((t) => w(cubicPointAt(a, c1, c2, b, t)) > 0);
}

/** Whether all of `source`'s drawn outline lies on the near side of the horizon of the projective map from `box`
 *  onto `corners`, where that map divides by zero. */
function shortOfHorizon(w: (p: Point) => number, source: PolygonPath): boolean {
  const { anchors, closed } = pathToAnchors(source);
  return anchors.every((sub, s) => (sub.length === 1 && !closed[s]) || sub.every((a, i) => {
    const next = sub[i + 1] ?? (closed[s] ? sub[0] : undefined);
    return next ? staysPositive(w, a, next) : w(a) > 0;
  }));
}

/**
 * Where `warp`, laid over `source`, sends each point of the plane. A
 * perspective plane warp is projective only while its corners make a convex
 * quad and all of `source`'s outline lies short of the horizon, past which
 * that map throws points to infinity and back from the far side; until both
 * hold it is the bilinear one. `pathWarpMap`, in `@weasel-js/geom/warp/pins`,
 * takes a pin warp too.
 */
export function boxWarpMap(warp: BoxWarp, source: PolygonPath, { expandCorners = false }: { expandCorners?: boolean } = {}): (p: Point) => Point {
  if (warp.kind === 'cloth') return boxUv(warp.box, clothUvMap(warp));
  const free = bilinearQuad(warp.corners);
  const m = warp.mode === 'perspective' ? squareToQuadHomography(warp.corners) : null;
  if (!m) return boxUv(warp.box, free);
  const [a, b, c, d, e, f, g, h] = m;
  const weight = (u: number, v: number) => g * u + h * v + 1;
  const { box } = warp;
  const sx = box.width === 0 ? 0 : 1 / box.width;
  const sy = box.height === 0 ? 0 : 1 / box.height;
  if (!shortOfHorizon((p) => weight((p.x - box.x) * sx, (p.y - box.y) * sy), expandCorners ? resolveCorners(source) : source)) {
    return boxUv(box, free);
  }
  return boxUv(box, (u, v) => {
    const w = weight(u, v);
    return w > 0 ? { x: (a * u + b * v + c) / w, y: (d * u + e * v + f) / w } : free(u, v);
  });
}

/** The points a user drags to change `warp`: a plane warp's corners, a
 *  cloth warp's mesh points, a pin warp's pins where they are now. */
export function warpControls(warp: PathWarp): readonly Point[] {
  switch (warp.kind) {
    case 'plane': return warp.corners;
    case 'cloth': return warp.mesh.points;
    case 'pin': return warp.pins.map((p) => p.to);
  }
}

/** `warp` with control `index` (as {@link warpControls} counts them) at `to`. */
export function moveWarpControl(warp: PathWarp, index: number, to: Point): PathWarp {
  const at = { x: to.x, y: to.y };
  switch (warp.kind) {
    case 'plane': {
      const corners = [...warp.corners] as [Point, Point, Point, Point];
      if (index < 0 || index > 3) return warp;
      corners[index] = at;
      return { ...warp, corners };
    }
    case 'cloth': {
      if (index < 0 || index >= warp.mesh.points.length) return warp;
      const points = [...warp.mesh.points];
      points[index] = at;
      return { ...warp, mesh: { ...warp.mesh, points } };
    }
    case 'pin': {
      if (index < 0 || index >= warp.pins.length) return warp;
      return { ...warp, pins: warp.pins.map((p, i) => (i === index ? { from: p.from, to: at } : p)) };
    }
  }
}

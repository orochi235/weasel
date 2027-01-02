/**
 * Moving a port from the node's bounding box onto the shape it is drawn as.
 *
 * A port is placed as a fraction of the node's bounds, which is what makes it
 * survive a resize. For a rect that is already on the outline; for anything
 * else it can be well outside the ink — a parallelogram's west port floats in
 * the gap beside its leaning edge, and an edge that ends there ends in empty
 * space. So the point is cast back onto the outline along the ray from the
 * center of where the outline is painted, which is the direction an edge leaves anyway.
 */
import type { Path } from '@weasel-js/core/math';
import { outlinePath, type Bounds, type Outline, type OutlineContext } from './outline';
import type { Port } from './types';
import { fillsOpenSubpaths, flatSubpaths } from '@weasel-js/geom';

/** Curve flattening tolerance, in world units. Finer than a port is wide. */
const TOLERANCE = 0.25;

/** The outline as one polyline, `[x0, y0, x1, y1, …]`: its subpaths one after
 *  another, as {@link outlineRings} gives them. Where the outline has more than
 *  one subpath, the step from one to the next is no part of it; cast rays at
 *  {@link outlineRings}, which keeps them apart. */
export function outlinePolyline(outline: Outline, bounds: Bounds, ctx?: OutlineContext): number[] {
  return outlineRings(outline, bounds, ctx).flat();
}

/** The outline as rings, one per subpath: `[[x0, y0, x1, y1, …], …]`, with corner shapes drawn as the painter draws
 *  them. A person's head and body are two. A closed subpath, and an open one the path's `openFill` fills, ends back
 *  at its start; any other open one is left open, the line it draws. */
export function outlineRings(outline: Outline, bounds: Bounds, ctx?: OutlineContext): number[][] {
  return flattenRings(outlinePath(outline, bounds, ctx));
}

/** `run` ending back at its start, so a ray leaving through its last edge still finds a crossing. */
function closeRing(run: readonly number[]): number[] {
  const n = run.length;
  return run[0] === run[n - 2] && run[1] === run[n - 1] ? [...run] : [...run, run[0]!, run[1]!];
}

function flattenRings(path: Path): number[][] {
  if (path.kind === 'rect') {
    const { x, y, width: w, height: h } = path;
    return [[x, y, x + w, y, x + w, y + h, x, y + h, x, y]];
  }
  const { closed, open } = flatSubpaths(path, TOLERANCE);
  const fills = fillsOpenSubpaths(path);
  // An open run of three points or more is a region when it fills, as `regionSubpaths` reads it.
  return [...closed.map(closeRing), ...open.map((run) => (fills && run.length >= 6 ? closeRing(run) : [...run]))];
}

/** How far off a ray a vertex may be and still be on it, as a share of the coordinates' size: a path stores them as
 *  float32, so two that should meet can miss by a few steps of that. */
const ON_RAY = 2 ** -22;

/**
 * Where the ray from `center` through `point` last crosses `poly`, or `null`
 * when it never does. `poly` is one closed polyline, or several rings
 * ({@link outlineRings}), crossed as one outline with no step between them.
 *
 * The *last* crossing rather than the first: a concave outline can be crossed
 * more than once, and the far side is the boundary an edge should attach to.
 *
 * A vertex the ray meets to within float32 rounding is a crossing, the end of
 * an open line included. One at `center` itself is not: the ray starts there,
 * as from a figure's spine, and an edge would attach to the middle of it.
 */
export function rayHit(
  poly: readonly number[] | readonly (readonly number[])[],
  center: { x: number; y: number },
  point: { x: number; y: number },
): { x: number; y: number } | null {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  if (dx === 0 && dy === 0) return null;
  const rings = (poly.length > 0 && typeof poly[0] !== 'number' ? poly : [poly]) as readonly (readonly number[])[];
  const length = Math.hypot(dx, dy);
  const size = Math.abs(center.x) + Math.abs(center.y);
  const slack = (x: number, y: number): number => ON_RAY * (size + Math.abs(x) + Math.abs(y));
  /** Which side of the ray's line a vertex is on, 0 for on it. */
  const side = (x: number, y: number): number => {
    const s = (x - center.x) * dy - (y - center.y) * dx;
    return Math.abs(s) <= slack(x, y) * length ? 0 : s;
  };
  let farthest = -Infinity;
  let hit: { x: number; y: number } | null = null;
  /** Take a crossing at `t` along the ray by the vertex `x`, `y`, unless it is where the ray starts. One `on` the
   *  vertex is the vertex, so the answer is on the outline. */
  const cross = (t: number, x: number, y: number, on: boolean): void => {
    if (t * length <= slack(x, y) || t <= farthest) return;
    farthest = t;
    hit = on ? { x, y } : { x: center.x + dx * t, y: center.y + dy * t };
  };
  for (const ring of rings) {
    for (let i = 0; i + 3 < ring.length; i += 2) {
      const ax = ring[i]!, ay = ring[i + 1]!;
      const bx = ring[i + 2]!, by = ring[i + 3]!;
      const sa = side(ax, ay);
      const sb = side(bx, by);
      if (sa === 0) cross(((ax - center.x) * dx + (ay - center.y) * dy) / (length * length), ax, ay, true);
      if (sb === 0) cross(((bx - center.x) * dx + (by - center.y) * dy) / (length * length), bx, by, true);
      if (!((sa > 0 && sb < 0) || (sa < 0 && sb > 0))) continue;
      const ex = bx - ax;
      const ey = by - ay;
      cross(((ax - center.x) * ey - (ay - center.y) * ex) / (dx * ey - dy * ex || sa - sb), ax, ay, false);
    }
  }
  return hit;
}

/** The box `rings` span: where an outline is painted, which a figure over a label strip draws in part of its node's
 *  bounds. `fallback` when they span no area. */
export function paintedBoundsOf(rings: readonly (readonly number[])[], fallback: Bounds): Bounds {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const ring of rings) {
    for (let i = 0; i + 1 < ring.length; i += 2) {
      x0 = Math.min(x0, ring[i]!); x1 = Math.max(x1, ring[i]!);
      y0 = Math.min(y0, ring[i + 1]!); y1 = Math.max(y1, ring[i + 1]!);
    }
  }
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : fallback;
}

/**
 * Every port moved onto `outline`: its place in `bounds` taken to the same place in the box the outline is
 * painted in, then cast from that box's center. A port the ray misses stays at that place: one at the center, with
 * no direction to cast along, or one beside a line figure. `portsOf` puts a node's perimeter ports in the same
 * places; one with a `row` it keeps level with that row instead.
 */
export function portsOnOutline(
  ports: readonly Port[],
  outline: Outline,
  bounds: Bounds,
  ctx?: OutlineContext,
): Port[] {
  if (bounds.width <= 0 || bounds.height <= 0) return [...ports];
  const poly = outlineRings(outline, bounds, ctx);
  const painted = paintedBoundsOf(poly, bounds);
  const center = { x: painted.x + painted.width / 2, y: painted.y + painted.height / 2 };
  return ports.map((port) => {
    const at = {
      x: painted.x + ((port.point.x - bounds.x) / bounds.width) * painted.width,
      y: painted.y + ((port.point.y - bounds.y) / bounds.height) * painted.height,
    };
    const hit = rayHit(poly, center, at);
    return { ...port, point: hit ?? at };
  });
}

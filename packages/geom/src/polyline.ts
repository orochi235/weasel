import { sign } from './scalar';

/**
 * Even-odd ray-cast point-in-polygon over an interleaved, unclosed contour
 * [x0,y0,x1,y1,…]. The closing edge (last→first) is implicit.
 *
 * `start`/`end` are vertex indices, not float offsets, and bound one contour
 * inside a buffer holding several.
 */
export function polygonContainsPoint(
  coords: ArrayLike<number>,
  px: number,
  py: number,
  start = 0,
  end = coords.length >> 1,
): boolean {
  if (end - start < 3) return false;
  let inside = false;
  for (let i = start, j = end - 1; i < end; j = i++) {
    const xi = coords[i * 2], yi = coords[i * 2 + 1];
    const xj = coords[j * 2], yj = coords[j * 2 + 1];
    const crosses =
      (yi > py) !== (yj > py) &&
      px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

/**
 * Signed shoelace area of an interleaved, unclosed ring, its closing edge
 * implicit as in {@link polygonContainsPoint}: positive when the ring runs
 * counterclockwise with y up, so clockwise on a y-down screen. `start`/`end`
 * are vertex indices bounding one ring in a buffer holding several. Each
 * vertex is measured from the ring's first, so the area keeps its sign and
 * size however far from 0 the ring lies.
 */
export function ringSignedArea(
  coords: ArrayLike<number>,
  start = 0,
  end = coords.length >> 1,
): number {
  if (end <= start) return 0;
  const ox = coords[start * 2], oy = coords[start * 2 + 1];
  let a = 0;
  for (let i = start; i < end; i++) {
    const j = i + 1 === end ? start : i + 1;
    a += (coords[i * 2] - ox) * (coords[j * 2 + 1] - oy) - (coords[j * 2] - ox) * (coords[i * 2 + 1] - oy);
  }
  return a * 0.5;
}

/**
 * True if segments (ax,ay)-(bx,by) and (cx,cy)-(dx,dy) intersect at a single
 * point. An endpoint landing on the other segment counts (a T-junction and a
 * shared endpoint both answer true) — hit-testing wants a grazing edge to
 * register, and so do two collinear segments meeting end to end. Collinear
 * overlap answers false: there is no single crossing point. So does a segment
 * of no length.
 */
export function segmentsCross(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): boolean {
  const d1 = sign((dx - cx) * (ay - cy) - (dy - cy) * (ax - cx));
  const d2 = sign((dx - cx) * (by - cy) - (dy - cy) * (bx - cx));
  const d3 = sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  const d4 = sign((bx - ax) * (dy - ay) - (by - ay) * (dx - ax));
  if (d1 === 0 && d2 === 0 && d3 === 0 && d4 === 0) return endToEnd(ax, ay, bx, by, cx, cy, dx, dy);
  return d1 !== d2 && d3 !== d4;
}

/** Whether (px,py) lies exactly on segment (ax,ay)-(bx,by), its ends included; a segment of no length is its one point. */
export function pointOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): boolean {
  return (bx - ax) * (py - ay) === (by - ay) * (px - ax)
    && px >= Math.min(ax, bx) && px <= Math.max(ax, bx) && py >= Math.min(ay, by) && py <= Math.max(ay, by);
}

/** Whether two collinear segments of some length share exactly one point, an end of each. */
function endToEnd(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): boolean {
  if ((ax === bx && ay === by) || (cx === dx && cy === dy)) return false;
  const ux = bx - ax, uy = by - ay;
  const at = (x: number, y: number) => (x - ax) * ux + (y - ay) * uy;
  const c = at(cx, cy), d = at(dx, dy), b = ux * ux + uy * uy;
  return Math.min(Math.max(c, d), b) === Math.max(Math.min(c, d), 0);
}

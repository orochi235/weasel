import type { Point, Rect } from '@weasel-js/geom';

/** The corners of a rect in perimeter order. */
export function rectPolygon({ x, y, width, height }: Rect): Point[] {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

export function polygonBounds(points: readonly Point[]): Rect {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

function clipEdge(points: readonly Point[], distance: (point: Point) => number): readonly Point[] {
  let prev = points.at(-1);
  if (!prev) return points;
  let before = distance(prev);
  const out: Point[] = [];
  for (const point of points) {
    const after = distance(point);
    if (before < 0 !== after < 0) {
      const t = before / (before - after);
      out.push({ x: prev.x + t * (point.x - prev.x), y: prev.y + t * (point.y - prev.y) });
    }
    if (after >= 0) out.push(point);
    prev = point;
    before = after;
  }
  return out.length === points.length && out.every((point, index) => point === points.at(index))
    ? points
    : out;
}

/** Clip in bitmap coordinates against the four edges of a viewport in its own coordinates. */
export function clipViewport(
  points: readonly Point[],
  toClient: (point: Point) => Point,
  width: number,
  height: number,
): readonly Point[] {
  if (!(width > 0 && height > 0)) return [];
  const insideLeft = clipEdge(points, (point) => toClient(point).x);
  const insideRight = clipEdge(insideLeft, (point) => width - toClient(point).x);
  const insideTop = clipEdge(insideRight, (point) => toClient(point).y);
  return clipEdge(insideTop, (point) => height - toClient(point).y);
}

const cross = (a: Point, b: Point, p: Point) =>
  (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

export function hasPolygonArea(points: readonly Point[]): boolean {
  const [first] = points;
  if (!first) return false;
  return points.some((point, index) => {
    const next = points.at(index + 1);
    return next !== undefined && cross(first, point, next) > 0;
  });
}

/** The clip keeps the winding of the bitmap rectangle. */
export function insideClip(points: readonly Point[], point: Point): boolean {
  let prev = points.at(-1);
  if (!prev) return false;
  for (const next of points) {
    if (cross(prev, next, point) < 0) return false;
    prev = next;
  }
  return true;
}

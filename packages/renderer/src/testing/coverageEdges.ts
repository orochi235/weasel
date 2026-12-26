/** How far either side of an edge its two sides are read, in pixels: a crack thinner than the rasterizer's own
 *  1/256 px snapping is no edge of the coverage. */
const BESIDE = 1 / 256;
/** How far outside a polygon still counts as in it, so float32 vertices that should meet do. */
const SLACK = BESIDE / 64;

/** A convex polygon as x, y pairs. */
export type ConvexPolygon = readonly number[];

interface Cover {
  /** Each side as `nx·x + ny·y + d`, the distance inside it. */
  sides: [nx: number, ny: number, d: number][];
  minX: number; minY: number; maxX: number; maxY: number;
}

/** What `points` cover, or `undefined` for a polygon that covers nothing: one with no side of positive length, or
 *  too thin to hold its slack. The one place that decides it, for the covers and for the edges alike. */
function coverOf(points: ConvexPolygon): Cover | undefined {
  const n = points.length / 2;
  let area = 0, longest = 0;
  const cover: Cover = { sides: [], minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const x = points[i * 2], y = points[i * 2 + 1], ex = points[j * 2] - x, ey = points[j * 2 + 1] - y;
    area += (x - points[0]) * ey - (y - points[1]) * ex;
    cover.minX = Math.min(cover.minX, x - SLACK); cover.maxX = Math.max(cover.maxX, x + SLACK);
    cover.minY = Math.min(cover.minY, y - SLACK); cover.maxY = Math.max(cover.maxY, y + SLACK);
    const length = Math.hypot(ex, ey);
    longest = Math.max(longest, length);
    if (length > 0) cover.sides.push([-ey / length, ex / length, (x * ey - y * ex) / length]);
  }
  // Slack would stretch a polygon thinner than this far past its tips; a point, with no length, covers nothing.
  if (Math.abs(area) <= longest * SLACK * 8) return undefined;
  if (area < 0) cover.sides = cover.sides.map(([nx, ny, d]) => [-nx, -ny, -d]);
  return cover;
}

/** The part of the segment inside `cover`, as fractions along it. */
function spanIn(cover: Cover, ax: number, ay: number, bx: number, by: number): [number, number] | undefined {
  if (Math.max(ax, bx) < cover.minX || Math.min(ax, bx) > cover.maxX
    || Math.max(ay, by) < cover.minY || Math.min(ay, by) > cover.maxY) return undefined;
  let from = 0, to = 1;
  for (const [nx, ny, d] of cover.sides) {
    const a = nx * ax + ny * ay + d + SLACK, b = nx * bx + ny * by + d + SLACK;
    if (a < 0 && b < 0) return undefined;
    if (a < 0) from = Math.max(from, a / (a - b));
    else if (b < 0) to = Math.min(to, a / (a - b));
  }
  return from < to ? [from, to] : undefined;
}

/** The parts of the segment no cover holds, as fractions along it, but for gaps shorter than `least`. */
function gapsIn(covers: readonly Cover[], ax: number, ay: number, bx: number, by: number, least: number): [number, number][] {
  const spans = covers.flatMap((cover) => {
    const span = spanIn(cover, ax, ay, bx, by);
    return span ? [span] : [];
  }).sort((a, b) => a[0] - b[0]);
  const gaps: [number, number][] = [];
  let at = 0;
  for (const [from, to] of [...spans, [1, 1]]) {
    if (from - at > least) gaps.push([at, from]);
    at = Math.max(at, to);
  }
  return gaps;
}

/**
 * The edges of what `polygons` cover together, as x0, y0, x1, y1: each covering polygon's edges, less every stretch
 * with the union on both sides of it. A polygon that covers nothing has no edges of its own.
 */
export function coverageEdges(polygons: readonly ConvexPolygon[]): number[] {
  const covering = polygons.flatMap((points) => {
    const cover = coverOf(points);
    return cover ? [{ points, cover }] : [];
  });
  const covers = covering.map(({ cover }) => cover);
  const out: number[] = [];
  for (const { points } of covering) {
    for (let i = 0; i < points.length; i += 2) {
      const j = (i + 2) % points.length;
      const ax = points[i], ay = points[i + 1], dx = points[j] - ax, dy = points[j + 1] - ay;
      const length = Math.hypot(dx, dy);
      if (length <= BESIDE) continue;
      for (const side of [BESIDE / length, -BESIDE / length]) {
        const x = ax - dy * side, y = ay + dx * side;
        for (const [from, to] of gapsIn(covers, x, y, x + dx, y + dy, BESIDE / length)) {
          out.push(ax + dx * from, ay + dy * from, ax + dx * to, ay + dy * to);
        }
      }
    }
  }
  return out;
}

/**
 * What the path-edit overlay's constraint marks are made of, in screen
 * pixels: each mark as the strokes it draws, so drawing a mark and finding
 * the one under a click read one geometry. A letter beside a horizontal or
 * vertical segment, paired strokes beside parallel ones, a foot beside
 * perpendicular ones, ticks across equal ones, a dimension bar beside a fixed
 * length, a pin by a fixed anchor, a ring by coincident ones, a line touching
 * a circle by a tangent one, and a dot on a line by one held on a segment.
 * Marks sit on the inside of the shape, toward the centroid of its anchors,
 * so a click on one lands on the shape rather than on empty canvas.
 */

import { constraintFits, type AnchorPair, type PathConstraint, type Point } from '@weasel-js/geom';

/** How far a mark sits off its segment or anchor. */
const OFFSET = 12;

/** One stroke of a mark: a polyline through `points`, closed back to its start when `closed`. */
export interface MarkStroke {
  points: readonly Point[];
  closed?: boolean;
}

const at = (p: Point, d: Point, k: number): Point => ({ x: p.x + d.x * k, y: p.y + d.y * k });

const line = (p: Point, q: Point): MarkStroke => ({ points: [p, q] });

function centroidOf(points: readonly Point[]): Point {
  const n = points.length || 1;
  return { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
}

/** The unit vector from `p` toward `to`, or straight down when they meet. */
function toward(p: Point, to: Point): Point {
  const len = Math.hypot(to.x - p.x, to.y - p.y);
  return len > 1e-9 ? { x: (to.x - p.x) / len, y: (to.y - p.y) / len } : { x: 0, y: 1 };
}

/** The segment's midpoint, direction, the inward normal its marks sit along, and where its mark sits. */
function frameOf(points: readonly Point[], [i, j]: AnchorPair, inside: Point) {
  const a = points[i];
  const c = points[j];
  const len = Math.hypot(c.x - a.x, c.y - a.y);
  const u = len > 1e-9 ? { x: (c.x - a.x) / len, y: (c.y - a.y) / len } : { x: 1, y: 0 };
  const m = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
  const left = { x: -u.y, y: u.x };
  const n = left.x * (inside.x - m.x) + left.y * (inside.y - m.y) < 0 ? { x: u.y, y: -u.x } : left;
  return { m, u, n, o: at(m, n, OFFSET) };
}

function segmentsOf(c: PathConstraint): readonly AnchorPair[] {
  switch (c.kind) {
    case 'fixed':
    case 'tangent':
    case 'onPath':
    case 'coincident': return [];
    case 'horizontal':
    case 'vertical':
    case 'length': return [c.segment];
    default: return c.segments;
  }
}

function letter(o: Point, which: 'H' | 'V'): MarkStroke[] {
  if (which === 'H') {
    return [
      line({ x: o.x - 3, y: o.y - 4 }, { x: o.x - 3, y: o.y + 4 }),
      line({ x: o.x + 3, y: o.y - 4 }, { x: o.x + 3, y: o.y + 4 }),
      line({ x: o.x - 3, y: o.y }, { x: o.x + 3, y: o.y }),
    ];
  }
  return [{ points: [{ x: o.x - 3, y: o.y - 4 }, { x: o.x, y: o.y + 4 }, { x: o.x + 3, y: o.y - 4 }] }];
}

function segmentMark(points: readonly Point[], kind: PathConstraint['kind'], s: AnchorPair, inside: Point): MarkStroke[] {
  const { m, u, n, o } = frameOf(points, s, inside);
  switch (kind) {
    case 'parallel':
      return [-2, 2].map((k) => line(at(at(o, n, k), u, -4), at(at(o, n, k), u, 4)));
    case 'perpendicular':
      return [line(at(o, u, -4), at(o, u, 4)), line(o, at(o, n, 7))];
    case 'equalLength':
      return [-2, 2].map((k) => line(at(at(m, u, k), n, -4), at(at(m, u, k), n, 4)));
    case 'length':
      return [line(at(o, u, -8), at(o, u, 8)), ...[-8, 8].map((k) => line(at(at(o, u, k), n, -3), at(at(o, u, k), n, 3)))];
    default:
      return letter(o, kind === 'vertical' ? 'V' : 'H');
  }
}

function circle(o: Point, r: number): MarkStroke {
  const points: Point[] = [];
  for (let k = 0; k <= 12; k++) points.push({ x: o.x + r * Math.cos((k * Math.PI) / 6), y: o.y + r * Math.sin((k * Math.PI) / 6) });
  return { points };
}

/** The mark of a constraint on one anchor, standing off anchor `p` along `d`, toward the inside of the shape. */
function anchorMark(kind: 'fixed' | 'coincident' | 'tangent' | 'onPath', p: Point, d: Point): MarkStroke[] {
  const side = { x: -d.y, y: d.x };
  switch (kind) {
    case 'fixed':
      // A pin standing on the anchor, pointing at it.
      return [
        { points: [at(p, d, 6), at(at(p, d, 14), side, -5), at(at(p, d, 14), side, 5)], closed: true },
        line(at(at(p, d, 17), side, -7), at(at(p, d, 17), side, 7)),
      ];
    case 'coincident':
      // A ring, tied to the anchor by a short stem.
      return [line(at(p, d, 6), at(p, d, 9)), circle(at(p, d, 13), 4)];
    case 'tangent': {
      // A circle and a line touching it on the anchor's side.
      const ring = at(p, d, 13);
      const touch = at(ring, d, -4);
      return [line(at(touch, side, -6), at(touch, side, 6)), circle(ring, 4)];
    }
    case 'onPath': {
      // A dot on a short line.
      const dot = at(p, d, 13);
      return [line(at(dot, side, -7), at(dot, side, 7)), circle(dot, 2.5)];
    }
  }
}

function markStrokes(points: readonly Point[], c: PathConstraint, inside: Point): MarkStroke[] {
  if (c.kind === 'fixed' || c.kind === 'tangent' || c.kind === 'onPath' || c.kind === 'coincident') {
    const p = points[c.kind === 'coincident' ? c.anchors[0] : c.anchor];
    return anchorMark(c.kind, p, toward(p, inside));
  }
  return segmentsOf(c).flatMap((s) => segmentMark(points, c.kind, s, inside));
}

/**
 * The strokes of each of `constraints`' marks, for anchors at the screen
 * positions `points`, in order; null for a constraint naming an anchor
 * `points` does not have.
 */
export function constraintMarkStrokes(points: readonly Point[], constraints: readonly PathConstraint[]): (MarkStroke[] | null)[] {
  const inside = centroidOf(points);
  return constraints.map((c) => (constraintFits(c, points.length) ? markStrokes(points, c, inside) : null));
}

/**
 * What the path-edit overlay's constraint marks are made of, in screen
 * pixels: each mark as the strokes it draws, so drawing a mark and finding
 * the one under a click read one geometry. A letter beside a horizontal or
 * vertical segment, paired strokes beside parallel ones, a foot beside
 * perpendicular ones, ticks across equal ones, a dimension bar beside a fixed
 * length, a pin by a fixed anchor, a ring by coincident ones, a line touching
 * a circle by a tangent one, and a dot on a line by one held on a segment.
 * Marks sit on the inside of the shape, so a click on one lands on the shape
 * rather than on empty canvas: on the side that tests inside its fill, or,
 * for an open path or where neither side or both do, toward the centroid of
 * its anchors. Where
 * several constraints mark one segment or one anchor, each later mark sits
 * one step further along the segment or around the anchor, so each draws,
 * and is picked, apart.
 */

import { constraintFits, type AnchorPair, type PathConstraint, type Point } from '@weasel-js/geom';

/** How far a mark sits off its segment or anchor. */
const OFFSET = 12;
/** How far along its segment each later mark on one segment sits from the one before. */
const SEGMENT_STEP = 20;
/** How far round its anchor, in radians, each later mark on one anchor sits from the one before. */
const ANCHOR_STEP = Math.PI / 2;

/** Whether a screen point lies inside the shape's fill. */
export type InsideTest = (p: Point) => boolean;

/** Where a mark goes to be inside the shape: toward `centroid`, unless `contains` says another side is. */
interface Inside {
  centroid: Point;
  contains?: InsideTest;
}

/** Of `d` and its reverse, the way from `p` that `inside.contains` puts inside at `reach` when only it is; else `d`. */
function inward(p: Point, d: Point, reach: number, inside: Inside): Point {
  const back = { x: -d.x, y: -d.y };
  const test = inside.contains;
  return test && !test(at(p, d, reach)) && test(at(p, back, reach)) ? back : d;
}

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

/**
 * The segment's direction, from its lower-numbered anchor, the inward normal its marks sit along, and, for the
 * `slot`th mark on it, the point on the segment it sits by and where it sits off it.
 */
function frameOf(points: readonly Point[], [i, j]: AnchorPair, inside: Inside, slot: number) {
  const a = points[Math.min(i, j)];
  const c = points[Math.max(i, j)];
  const len = Math.hypot(c.x - a.x, c.y - a.y);
  const u = len > 1e-9 ? { x: (c.x - a.x) / len, y: (c.y - a.y) / len } : { x: 1, y: 0 };
  const m = at({ x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }, u, slot * SEGMENT_STEP);
  const left = { x: -u.y, y: u.x };
  const to = inside.centroid;
  const n = inward(m, left.x * (to.x - m.x) + left.y * (to.y - m.y) < 0 ? { x: u.y, y: -u.x } : left, OFFSET, inside);
  return { m, u, n, o: at(m, n, OFFSET) };
}

/** `d` turned `slot` steps round. */
function turned(d: Point, slot: number): Point {
  const cos = Math.cos(slot * ANCHOR_STEP);
  const sin = Math.sin(slot * ANCHOR_STEP);
  return { x: d.x * cos - d.y * sin, y: d.x * sin + d.y * cos };
}

/** Counts the marks laid on each segment and anchor so far: `take` answers how many came before, and counts one more. */
function createSlots() {
  const taken = new Map<string, number>();
  return (key: string): number => {
    const slot = taken.get(key) ?? 0;
    taken.set(key, slot + 1);
    return slot;
  };
}

const segmentKey = ([i, j]: AnchorPair) => `s${Math.min(i, j)}:${Math.max(i, j)}`;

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

function segmentMark(
  points: readonly Point[], kind: PathConstraint['kind'], s: AnchorPair, inside: Inside, slot: number,
): MarkStroke[] {
  const { m, u, n, o } = frameOf(points, s, inside, slot);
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

function markStrokes(points: readonly Point[], c: PathConstraint, inside: Inside, take: (key: string) => number): MarkStroke[] {
  if (c.kind === 'fixed' || c.kind === 'tangent' || c.kind === 'onPath' || c.kind === 'coincident') {
    const anchor = c.kind === 'coincident' ? c.anchors[0] : c.anchor;
    const p = points[anchor];
    return anchorMark(c.kind, p, inward(p, turned(toward(p, inside.centroid), take(`a${anchor}`)), OFFSET, inside));
  }
  return segmentsOf(c).flatMap((s) => segmentMark(points, c.kind, s, inside, take(segmentKey(s))));
}

/**
 * The strokes of each of `constraints`' marks, for anchors at the screen
 * positions `points`, in order; null for a constraint naming an anchor
 * `points` does not have. `contains` tests a screen point against the
 * shape's fill; absent, as for an open path, marks go by the anchors'
 * centroid.
 */
export function constraintMarkStrokes(
  points: readonly Point[],
  constraints: readonly PathConstraint[],
  contains?: InsideTest,
): (MarkStroke[] | null)[] {
  const inside: Inside = { centroid: centroidOf(points), ...(contains ? { contains } : {}) };
  const take = createSlots();
  return constraints.map((c) => (constraintFits(c, points.length) ? markStrokes(points, c, inside, take) : null));
}

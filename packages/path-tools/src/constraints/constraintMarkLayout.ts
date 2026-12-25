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
 * its anchors. Where several constraints mark one segment or one anchor, each
 * takes a place of its own along the segment's stroke or around the anchor,
 * and further in once those are full, so each draws, and is picked, apart.
 */

import { constraintFits, type AnchorPair, type ConstraintPoint, type PathConstraint, type Point } from '@weasel-js/geom';
import { at, createMarkPlaces, type MarkedShape, type MarkPlaces, type SharedMarkPlaces } from './constraintMarkPlaces';

/** One stroke of a mark: a polyline through `points`, closed back to its start when `closed`. */
export interface MarkStroke {
  points: readonly Point[];
  closed?: boolean;
}

const line = (p: Point, q: Point): MarkStroke => ({ points: [p, q] });

/** The anchor pairs `c` marks as segments. */
export function segmentsOf(c: PathConstraint): readonly AnchorPair[] {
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

/** How far along its segment each mark reaches to either side; a letter's where a kind is not listed. */
const HALF_WIDTH: Partial<Record<PathConstraint['kind'], number>> = { parallel: 4, perpendicular: 4, equalLength: 2, length: 8 };
const LETTER_HALF = 4;

function segmentMark(kind: PathConstraint['kind'], s: AnchorPair, places: MarkPlaces): MarkStroke[] {
  const { m, u, n, o } = places.onSegment(s, HALF_WIDTH[kind] ?? LETTER_HALF, kind === 'equalLength');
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

function markStrokes(c: PathConstraint, places: MarkPlaces): MarkStroke[] {
  if (c.kind === 'fixed' || c.kind === 'tangent' || c.kind === 'onPath' || c.kind === 'coincident') {
    const { p, d } = places.atAnchor(c.kind === 'coincident' ? c.anchors[0] : c.anchor);
    return anchorMark(c.kind, p, d);
  }
  return segmentsOf(c).flatMap((s) => segmentMark(c.kind, s, places));
}

/**
 * The strokes of each of `constraints`' marks, for anchors at the screen
 * positions `points`, handles included, in order; null for a constraint
 * naming an anchor `points` does not have. `shape` tells what is drawn
 * between and around them; `shared`, the places other marks drawn with these
 * took (see {@link createMarkPlaces}).
 */
export function constraintMarkStrokes(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  shape: MarkedShape = {},
  shared?: SharedMarkPlaces,
): (MarkStroke[] | null)[] {
  const places = createMarkPlaces(points, shape, shared);
  return constraints.map((c) => (constraintFits(c, points.length) ? markStrokes(c, places) : null));
}

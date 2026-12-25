/**
 * The path-edit overlay's constraint marks, drawn, and the one a click lands
 * on: both read the strokes `constraintMarkStrokes` lays out, so a click
 * anywhere on a mark's drawn strokes finds it.
 */

import type { DrawCommand } from '@weasel-js/renderer';
import { PathBuilder, pointSegmentDistance, type ConstraintPoint, type PathConstraint, type Point } from '@weasel-js/geom';
import { constraintMarkStrokes, type MarkStroke } from './constraintMarkLayout';
import type { MarkedShape, SharedMarkPlaces } from './constraintMarkPlaces';

/** Colors for the constraint marks. */
export interface ConstraintGlyphStyle {
  /** A constraint that holds. */
  stroke: string;
  /** One that does not: it conflicts with the others. */
  conflictStroke: string;
}

function pathOf(strokes: readonly MarkStroke[]) {
  const b = new PathBuilder();
  for (const { points, closed } of strokes) {
    b.moveTo(points[0].x, points[0].y);
    for (let k = 1; k < points.length; k++) b.lineTo(points[k].x, points[k].y);
    if (closed) b.close();
  }
  return b.build();
}

/** How far `p` is from the nearest of `strokes`. */
function distanceTo(strokes: readonly MarkStroke[], p: Point): number {
  let best = Infinity;
  for (const { points, closed } of strokes) {
    const n = points.length;
    for (let k = 0; k < (closed ? n : n - 1); k++) {
      const a = points[k];
      const b = points[(k + 1) % n];
      best = Math.min(best, pointSegmentDistance(p.x, p.y, a.x, a.y, b.x, b.y));
    }
  }
  return best;
}

/**
 * Draw commands marking `constraints` on anchors at the screen positions
 * `points`, one per constraint, in `style.conflictStroke` for those listed
 * in `unsatisfied` and `style.stroke` for the rest; the one at `selected` is
 * drawn heavier. A constraint naming an anchor `points` does not have draws
 * nothing. `shape` tells what is drawn between and around the anchors, for
 * where marks sit, and `shared` the places marks drawn with them took.
 */
export function constraintGlyphs(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  unsatisfied: ReadonlySet<number>,
  style: ConstraintGlyphStyle,
  selected: number | null = null,
  shape?: MarkedShape,
  shared?: SharedMarkPlaces,
): DrawCommand[] {
  const out: DrawCommand[] = [];
  constraintMarkStrokes(points, constraints, shape, shared).forEach((strokes, i) => {
    if (!strokes) return;
    const color = unsatisfied.has(i) ? style.conflictStroke : style.stroke;
    out.push({ kind: 'path', path: pathOf(strokes), stroke: { paint: { kind: 'solid', color }, width: i === selected ? 3 : 1.5 } });
  });
  return out;
}

/**
 * The index of the constraint whose drawn mark is nearest `p`, within
 * `radius` of its strokes, for marks drawn on anchors at the screen
 * positions `points` of `shape`; -1 for none.
 */
export function constraintMarkAt(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  p: Point,
  radius: number,
  shape?: MarkedShape,
): number {
  let best = -1;
  let bestD = radius;
  constraintMarkStrokes(points, constraints, shape).forEach((strokes, i) => {
    const d = strokes ? distanceTo(strokes, p) : Infinity;
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** What the Girth tool's overlay marks: the stroke it last touched, read as the scene and the view stand. */
import { meanScale, type Point, type PolygonPath } from '@weasel-js/geom';
import type { HalfWidths, VertexWidth } from '@weasel-js/paint';
import type { GirthDragShown, GirthFocus } from './girthActions';
import { anchorNormals, anchorPoints, girthTargetOf, isWidthSet, outlineAt, widthEdgeOn, widthsOf, type GirthTarget } from './widthEdit';

/** An anchor's dot, and the ends of the line across the stroke there where it has a width of its own and draws. */
export interface WidthMark {
  at: Point;
  set: boolean;
  line: readonly [Point, Point] | null;
}

/** The marks of a focus, in world space. */
export interface GirthMarks {
  anchors: readonly WidthMark[];
  /** Over an edge, or while one is dragged: the point on it, and the width point it moves. */
  grab: { edge: Point; at: Point } | null;
}

/** `focus`'s marks at the view scale `scale`; null once its node is gone, locked, or hidden, or no longer a stroke. */
export function girthMarksOf(focus: GirthFocus, scale: Point): GirthMarks | null {
  const mean = meanScale(scale);
  const target = girthTargetOf(focus.scene, focus.id, mean);
  if (!target) return null;
  if (focus.drag) {
    const shown = focus.drag();
    return shown && dragMarks(target, shown);
  }
  const { hover } = focus;
  const hit = hover && widthEdgeOn(target, hover.at.x, hover.at.y, mean, { px: hover.reachPx, scale });
  return { ...marksOn(target, target.path), grab: hit ? { edge: hit.edge.outline, at: hit.at } : null };
}

function dragMarks(target: GirthTarget, { path, widths, index, side, normal }: GirthDragShown): GirthMarks {
  const { anchors, sides } = marksOn(target, path, widths, index);
  const at = anchors[index].at;
  const out = sides[index]?.[side] ?? 0;
  return { anchors, grab: { edge: { x: at.x + normal.x * out, y: at.y + normal.y * out }, at } };
}

/** Each anchor of `path` marked as `target`'s stroke draws it with `widths`, and its edges' distances at each one set
 *  or at `held`. */
function marksOn(
  target: GirthTarget, path: PolygonPath, widths?: readonly VertexWidth[], held?: number,
): { anchors: WidthMark[]; sides: (HalfWidths | null)[] } {
  const points = anchorPoints(path);
  const own = widths ?? widthsOf(target, points.length);
  const normals = anchorNormals(path);
  const sides = outlineAt(target, path, own, (i) => i === held || isWidthSet(own[i]));
  const anchors = points.map((at, i): WidthMark => {
    const set = isWidthSet(own[i]);
    const side = set ? sides[i] : null;
    const n = normals[i];
    const out = (d: number): Point => ({ x: at.x + n.x * d, y: at.y + n.y * d });
    return { at, set, line: side && [out(-side.left), out(side.right)] };
  });
  return { anchors, sides };
}

/** What the Girth tool's overlay marks: the stroke it last touched, read as the scene and the view stand. */
import { meanScale, type Point } from '@weasel-js/geom';
import type { GirthDragShown, GirthFocus } from './girthActions';
import { anchorWidthsOf, girthTargetOf, widthEdgeOn, widthsOf, type AnchorWidth, type GirthTarget } from './widthEdit';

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
  const anchors = anchorWidthsOf(target, target.path, widthsOf(target)).map(markOf);
  return { anchors, grab: hit ? { edge: hit.edge.outline, at: hit.at } : null };
}

function dragMarks(target: GirthTarget, { path, widths, index, side, normal }: GirthDragShown): GirthMarks {
  const anchors = anchorWidthsOf(target, path, widths, index);
  const { at, drawn } = anchors[index];
  const out = drawn?.[side] ?? 0;
  return { anchors: anchors.map(markOf), grab: { edge: { x: at.x + normal.x * out, y: at.y + normal.y * out }, at } };
}

function markOf({ at, normal: n, set, drawn }: AnchorWidth): WidthMark {
  const out = (d: number): Point => ({ x: at.x + n.x * d, y: at.y + n.y * d });
  return { at, set, line: set && drawn ? [out(-drawn.left), out(drawn.right)] : null };
}

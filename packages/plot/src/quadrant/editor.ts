/** Dragging a quadrant chart's points, and editing its text in place. */
import { withTitle } from '../chartTitle';
import { stayedAt } from '../editing/dragPosition';
import type { PlotEditor } from '../editing/editors';
import { compileQuadrant, quadrantPointPosition, quadrantValueAt } from './compile';
import { setQuadrantAxisLabel, setQuadrantLabel, setQuadrantPointAt, setQuadrantPointName } from './edit';
import { removeQuadrantPoint } from './structure';
import type { QuadrantData } from './types';

const pointOf = (data: QuadrantData, datum: unknown): number | null => {
  const p = (datum as { point?: unknown } | undefined)?.point;
  return typeof p === 'number' && data.points[p] !== undefined ? p : null;
};

/** A point takes a press and moves with the pointer; the title, axis labels, quadrant labels and point names take a text edit. */
export const quadrantEditor: PlotEditor<QuadrantData> = {
  handle(data, { trait, pose }) {
    if (trait.kind !== 'point' || pointOf(data, trait.datum) === null) return null;
    return { at: { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 }, cursor: 'move' };
  },
  drag(data, trait, size, theme, measure) {
    const point = pointOf(data, trait.datum);
    if (point === null) return null;
    const { layout } = compileQuadrant(data, size, theme, measure);
    const value = data.points[point]!;
    const original = quadrantPointPosition(layout, value);
    return (at) => {
      const sameX = stayedAt(original.x, at.x), sameY = stayedAt(original.y, at.y);
      if (sameX && sameY) return data;
      const next = quadrantValueAt(layout, at);
      return setQuadrantPointAt(data, point, { x: sameX ? value.x : next.x, y: sameY ? value.y : next.y });
    };
  },
  text(data, datum, text) {
    const t = text.trim();
    switch (datum.edit) {
      case 'title': return withTitle(data, text);
      case 'axis':
        return (datum.axis === 'x' || datum.axis === 'y') && (datum.end === 'low' || datum.end === 'high')
          ? setQuadrantAxisLabel(data, datum.axis, datum.end, t) : data;
      case 'quadrant':
        return typeof datum.quadrant === 'number' && [1, 2, 3, 4].includes(datum.quadrant) ? setQuadrantLabel(data, datum.quadrant, t) : data;
      case 'point': {
        const point = pointOf(data, datum);
        return point === null || t === '' ? data : setQuadrantPointName(data, point, t);
      }
      default: return data;
    }
  },
  remove(data, datum) {
    const point = pointOf(data, datum);
    return point === null ? null : { list: 'point', at: [point], without: (d) => removeQuadrantPoint(d, point) };
  },
};

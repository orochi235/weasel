/** Dragging a radar's points along their axes, and its title and labels edited in place. */
import { withTitle } from '../chartTitle';
import { clamp } from '@weasel-js/geom';
import { stayedAt } from '../editing/dragPosition';
import type { PlotEditor } from '../editing/editors';
import { compileRadar, radarDomain } from './compile';
import { radarValueAt, setRadarAxisLabel, setRadarCurveLabel, setRadarValue } from './edit';
import { removeRadarAxis, removeRadarCurve } from './structure';
import type { RadarData } from './types';

const curveAxis = (datum: unknown): { curve: number; axis: number } | null => {
  const d = datum as { curve?: unknown; axis?: unknown } | undefined;
  return typeof d?.curve === 'number' && typeof d.axis === 'number' ? { curve: d.curve, axis: d.axis } : null;
};

/** Each curve's points take a press; a drag moves the value along its axis. */
export const radarEditor: PlotEditor<RadarData> = {
  handle(_data, { trait, pose }) {
    if (trait.kind !== 'point' || curveAxis(trait.datum) === null) return null;
    return { at: { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 }, cursor: 'move' };
  },
  drag(data, trait, size, theme, measure) {
    const which = curveAxis(trait.datum);
    if (which === null) return null;
    const { layout } = compileRadar(data, size, theme, measure);
    const value = data.curves[which.curve]?.values[which.axis];
    if (value === undefined) return null;
    const { scale } = layout;
    const [a, b] = scale.domain;
    const original = scale.point(which.axis, clamp(value, Math.min(a, b), Math.max(a, b)));
    const angle = scale.angle(which.axis);
    const dx = Math.sin(angle), dy = -Math.cos(angle);
    return (at) => {
      const delta = (at.x - original.x) * dx + (at.y - original.y) * dy;
      return stayedAt(0, delta) ? data : setRadarValue(data, which.curve, which.axis, radarValueAt(layout, which.axis, at, data.max === undefined));
    };
  },
  hold: (data) => ({ domain: radarDomain(data) }),
  text(data, datum, text) {
    if (datum.edit === 'title') return withTitle(data, text);
    if (datum.edit === 'axis' && typeof datum.axis === 'number') return setRadarAxisLabel(data, datum.axis, text);
    if (datum.edit === 'curve' && typeof datum.curve === 'number') return setRadarCurveLabel(data, datum.curve, text);
    return data;
  },
  // A point is its curve's; only an axis's own label stands for the axis.
  remove(data, { curve, axis }) {
    if (typeof curve === 'number') return data.curves[curve] === undefined ? null : { list: 'curve', at: [curve], without: (d) => removeRadarCurve(d, curve) };
    if (typeof axis !== 'number' || data.axes[axis] === undefined) return null;
    return { list: 'axis', at: [axis], without: (d) => removeRadarAxis(d, axis) };
  },
};

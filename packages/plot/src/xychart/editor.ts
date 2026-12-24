/** Dragging an xychart's bar ends and line points to change their values. */
import { withTitle } from '../chartTitle';
import type { PlotEditor } from '../editing/editors';
import { compileXyChart, xyValueDomain } from './compile';
import { setXyValue, xyRows, xyValueAt } from './edit';
import { removeXyRow, removeXySeries } from './structure';
import type { XyChartData } from './types';

const seriesIndex = (datum: unknown): { series: number; index: number } | null => {
  const d = datum as { series?: unknown; index?: unknown } | undefined;
  return typeof d?.series === 'number' && typeof d.index === 'number' ? { series: d.series, index: d.index } : null;
};

/** A bar's value end and a line's points take a press; a drag moves the value along the value axis. */
export const xyEditor: PlotEditor<XyChartData> = {
  handle(data, { trait, pose }) {
    if ((trait.kind !== 'bar' && trait.kind !== 'point') || seriesIndex(trait.datum) === null) return null;
    const vertical = data.orientation !== 'horizontal';
    const cursor = vertical ? 'ns-resize' : 'ew-resize';
    const cx = pose.x + pose.width / 2;
    const cy = pose.y + pose.height / 2;
    if (trait.kind === 'point') return { at: { x: cx, y: cy }, cursor };
    // The value end is the one away from the baseline, which sits at zero clamped into the value domain.
    const [d0, d1] = xyValueDomain(data);
    const baseline = Math.min(Math.max(0, Math.min(d0, d1)), Math.max(d0, d1));
    const far = (Number(trait.datum?.value ?? 0) >= baseline) === (d0 <= d1);
    return vertical
      ? { at: { x: cx, y: far ? pose.y : pose.y + pose.height }, cursor }
      : { at: { x: far ? pose.x + pose.width : pose.x, y: cy }, cursor };
  },
  drag(data, trait, size, theme, measure) {
    const which = seriesIndex(trait.datum);
    if (which === null) return null;
    const { layout } = compileXyChart(data, size, theme, measure);
    const vertical = layout.orientation === 'vertical';
    // A set end holds the value, as the bar is cut there; past a fitted end the value grows and the axis refits.
    return (at) => setXyValue(data, which.series, which.index, xyValueAt(layout.value, vertical ? at.y : at.x, data.y));
  },
  hold: (data) => ({ domain: xyValueDomain(data) }),
  text: (data, datum, text) => (datum.edit === 'title' ? withTitle(data, text) : data),
  // A bar or a point is a row's, the value every series has there; a line is its series.
  remove(data, datum) {
    const { series } = datum;
    if (typeof series !== 'number' || data.series[series] === undefined) return null;
    const index = seriesIndex(datum)?.index;
    if (index === undefined) return { list: 'series', at: [series], without: (d) => removeXySeries(d, series) };
    return index < xyRows(data) ? { list: 'row', at: [index], without: (d) => removeXyRow(d, index) } : null;
  },
};

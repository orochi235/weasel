/** A gantt's time axis fitted across its width: only as many ticks as their labels have room for, and the timeline
 *  inset so the labels at either end stay on the chart. */
import { timeScale, type TimeScale } from '@weasel-js/scale';
import type { PlotMeasure } from '../measure';
import type { PlotTheme } from '../theme';
import { strftime } from './dates';
import { crowding, fitLabels, insetRange, type AlongBounds } from '../axisLabels';

/** The tick counts tried, most first; the scale's own default is 5. */
const COUNTS = [5, 4, 3, 2, 1];

/** A time scale over `domain` whose labels read in strftime `axisFormat`, when one is given. */
export function ganttTimeScale(domain: readonly [number, number], range: readonly [number, number], axisFormat?: string): TimeScale {
  const scale = timeScale({ domain, range });
  return axisFormat ? { ...scale, format: (v: number) => strftime(v, axisFormat) } : scale;
}

/** Where the timeline runs and the scale its axis is drawn with. `from` and `to` bound the timeline; `min` and `max`
 *  bound every label. The axis scale's ticks are the ones that fit, whatever count it is asked for; `tickGap` is the
 *  step of the tick count chosen, before any were dropped to part their labels (0 for fewer than two). */
export function fitGanttAxis(
  domain: readonly [number, number], axisFormat: string | undefined,
  bounds: AlongBounds, theme: PlotTheme, measure: PlotMeasure,
): { left: number; right: number; axis: TimeScale; tickGap: number } {
  const unit = ganttTimeScale(domain, [0, 1], axisFormat);
  const tried = COUNTS.map((count) => {
    const write = unit.tickFormat?.(count) ?? unit.format;
    const values = unit.ticks(count);
    const labels = values.map((value) => ({ at: unit.position(value), extent: measure(write(value), theme.font).width }));
    return { values, labels, write, ...insetRange(labels, bounds) };
  });
  // A small count can give no tick at all on a short span, which is no fit while a larger one gives any.
  const some = tried.filter((t) => t.values.length > 0);
  const chosen = some.find((t) => crowding(t.labels, t.left, t.right) <= 1) ?? some[some.length - 1] ?? tried[0]!;
  const { values: all, write } = chosen;
  // Even the fewest ticks the scale gives can crowd: keep every second, third, … until they part.
  const { kept, left, right } = fitLabels(chosen.labels, bounds);
  const values = kept.map((i) => all[i]!);
  const axis = ganttTimeScale(domain, [left, right], axisFormat);
  const gaps = all.slice(1).map((v, i) => Math.abs(v - all[i]!));
  return { left, right, axis: { ...axis, ticks: () => values, tickFormat: () => write }, tickGap: gaps.length > 0 ? Math.min(...gaps) : 0 };
}

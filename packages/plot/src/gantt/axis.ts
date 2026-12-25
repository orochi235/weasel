/** A gantt's time axis fitted across its width: only as many ticks as their labels have room for, and the timeline
 *  inset so the labels at either end stay on the chart. */
import { timeScale, type TimeScale, type TimeUnit } from '@weasel-js/scale';
import type { PlotMeasure } from '../measure';
import type { PlotTheme } from '../theme';
import { strftime } from './dates';
import { fitLabels, type AlongBounds } from '../axisLabels';

/** The tick counts tried, most first; the scale's own default is 5. */
const COUNTS = [5, 4, 3, 2, 1];

/** A time scale over `domain` whose labels read in strftime `axisFormat`, when one is given. */
export function ganttTimeScale(domain: readonly [number, number], range: readonly [number, number], axisFormat?: string): TimeScale {
  const scale = timeScale({ domain, range });
  return axisFormat ? { ...scale, format: (v: number) => strftime(v, axisFormat) } : scale;
}

/** The furthest instant from the epoch a `Date` holds, either way. */
const MAX_INSTANT = 8.64e15;

/** Where the timeline runs and the scale its axis is drawn with. `from` and `to` bound the timeline; `min` and `max`
 *  bound every label. The axis scale's ticks are the ones that fit, whatever count it is asked for; `tickUnit` is the
 *  calendar unit the chosen count's ticks step in, before any were dropped to part their labels, and `labeled` the ticks
 *  written, none where no label fits the chart. Where no count gives a
 *  tick (a span finer than a millisecond), one stands at the domain's start, in milliseconds. */
export function fitGanttAxis(
  domain: readonly [number, number], axisFormat: string | undefined,
  bounds: AlongBounds, theme: PlotTheme, measure: PlotMeasure,
): { left: number; right: number; axis: TimeScale; labeled: number[]; tickUnit: TimeUnit } {
  const unit = ganttTimeScale(domain, [0, 1], axisFormat);
  const trial = (values: number[], write: (value: number) => string, tickUnit: TimeUnit) => {
    const labels = values.map((value) => ({ at: unit.position(value), extent: measure(write(value), theme.font).width }));
    return { values, labels, write, tickUnit, fit: fitLabels(labels, bounds) };
  };
  const tried = COUNTS.map((count) => trial(unit.ticks(count), unit.tickFormat?.(count) ?? unit.format, unit.tickUnit(count)));
  // A small count can give no tick at all on a short span, which is no fit while a larger one gives any.
  const some = tried.filter((t) => t.values.length > 0);
  const start = Math.min(domain[0], domain[1]);
  if (some.length === 0 && Math.abs(start) <= MAX_INSTANT) some.push(trial([start], tried[0]!.write, 'millisecond'));
  // The most ticks that all fit; else the fewest of which any label fits, every second, third, … kept until they
  // part; else the fewest, unlabeled.
  const chosen = some.find((t) => t.fit.kept.length === t.labels.length)
    ?? some.filter((t) => t.fit.kept.length > 0).at(-1) ?? some.at(-1) ?? tried[0]!;
  const { values: all, write, fit: { kept, left, right } } = chosen;
  const values = kept.length > 0 ? kept.map((i) => all[i]!) : all;
  const labeled = kept.length > 0 ? values.map((_, i) => i) : [];
  const axis = ganttTimeScale(domain, [left, right], axisFormat);
  return { left, right, axis: { ...axis, ticks: () => values, tickFormat: () => write }, labeled, tickUnit: chosen.tickUnit };
}

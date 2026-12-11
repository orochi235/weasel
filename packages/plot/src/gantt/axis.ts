/** A gantt's time axis fitted across its width: only as many ticks as their labels have room for, and the timeline
 *  inset so the labels at either end stay on the chart. */
import { lerp } from '@weasel-js/geom';
import { timeScale, type TimeScale } from '@weasel-js/scale';
import type { PlotMeasure } from '../measure';
import type { PlotTheme } from '../theme';
import { strftime } from './dates';

/** The least room between two tick labels. */
const LABEL_GAP = 8;
/** The tick counts tried, most first; the scale's own default is 5. */
const COUNTS = [5, 4, 3, 2, 1];

/** A time scale over `domain` whose labels read in strftime `axisFormat`, when one is given. */
export function ganttTimeScale(domain: readonly [number, number], range: readonly [number, number], axisFormat?: string): TimeScale {
  const scale = timeScale({ domain, range });
  return axisFormat ? { ...scale, format: (v: number) => strftime(v, axisFormat) } : scale;
}

interface Tick { value: number; along: number; width: number }

/** Where the timeline runs and the scale its axis is drawn with. `from` and `to` bound the timeline; `min` and `max`
 *  bound every label. The axis scale's ticks are the ones that fit, whatever count it is asked for; `tickGap` is the
 *  step of the tick count chosen, before any were dropped to part their labels (0 for fewer than two). */
export function fitGanttAxis(
  domain: readonly [number, number], axisFormat: string | undefined,
  bounds: { from: number; to: number; min: number; max: number }, theme: PlotTheme, measure: PlotMeasure,
): { left: number; right: number; axis: TimeScale; tickGap: number } {
  const unit = ganttTimeScale(domain, [0, 1], axisFormat);
  const tried = COUNTS.map((count) => {
    const write = unit.tickFormat?.(count) ?? unit.format;
    const ticks = unit.ticks(count).map((value) => ({ value, along: unit.position(value), width: measure(write(value), theme.font).width }));
    return { ticks, write, ...placed(ticks, bounds) };
  });
  // A small count can give no tick at all on a short span, which is no fit while a larger one gives any.
  const some = tried.filter((t) => t.ticks.length > 0);
  let fit = some.find((t) => overlapFree(t.ticks, t.left, t.right)) ?? some[some.length - 1] ?? tried[0]!;
  const { ticks: all, write } = fit;
  // Even the fewest ticks the scale gives can crowd: keep every second, third, … until they part.
  for (let stride = 2; !overlapFree(fit.ticks, fit.left, fit.right); stride++) {
    const ticks = all.filter((_, i) => i % stride === 0);
    fit = { ticks, write, ...placed(ticks, bounds) };
  }
  const { left, right } = fit;
  const values = fit.ticks.map((t) => t.value);
  const axis = ganttTimeScale(domain, [left, right], axisFormat);
  const gaps = all.slice(1).map((t, i) => Math.abs(t.value - all[i]!.value));
  return { left, right, axis: { ...axis, ticks: () => values, tickFormat: () => write }, tickGap: gaps.length > 0 ? Math.min(...gaps) : 0 };
}

/** The timeline inside `bounds`, inset so the first and last labels, centered on their ticks, stay within `min` and
 *  `max`. */
function placed(ticks: readonly Tick[], bounds: { from: number; to: number; min: number; max: number }): { left: number; right: number } {
  const first = ticks[0]?.width ?? 0;
  const last = ticks[ticks.length - 1]?.width ?? 0;
  const left = Math.max(bounds.from, bounds.min + first / 2);
  return { left, right: Math.max(left + 1, Math.min(bounds.to, bounds.max - last / 2)) };
}

/** Whether every two neighboring labels, centered on their ticks along `left`..`right`, stand apart. */
function overlapFree(ticks: readonly Tick[], left: number, right: number): boolean {
  const at = (t: Tick) => lerp(left, right, t.along);
  return ticks.every((t, i) => i === 0 || Math.abs(at(t) - at(ticks[i - 1]!)) >= (t.width + ticks[i - 1]!.width) / 2 + LABEL_GAP);
}

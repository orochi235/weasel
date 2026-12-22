/** An xychart compiled to its scales and marks. */
import type { PlotHold } from '../hold';
import { maxOf, type Rect } from '@weasel-js/geom';
import { axisMarks, axisRoom } from '../axes';
import { barMark, pointMark } from '../marks/boxes';
import { lineMark } from '../marks/paths';
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { clippedXyLine, xyBarEnd, xyLineRuns, xyPoint } from './geometry';
import type { PlotMark } from '../marks/types';
import type { PlotMeasure } from '../measure';
import { bandScale } from '@weasel-js/scale';
import { linearScale, niceDomain, type LinearScale } from '@weasel-js/scale';
import type { Scale } from '@weasel-js/scale';
import { seriesColor, type PlotTheme } from '../theme';
import type { XyChartData } from './types';
import { appendMarks } from '../marks/append';

/** An xychart's data mapped to positions, with no box: each axis is one-dimensional, so a host lays it along whichever
 *  direction of its own space it likes. */
export interface XyScales {
  /** Values along the value axis. */
  value: LinearScale;
  /** The category axis: a band per row, or the range axis's numbers. */
  category: Scale<string> | Scale<number>;
  /** Each value index's center along the category axis. */
  slots: readonly number[];
  /** How much of the category axis each index's bars share. */
  slotWidth: number;
}

/** Where an xychart's parts landed: the plot area, the value scale, and each value index's place across it. */
export interface XyLayout extends Pick<XyScales, 'value' | 'slots' | 'slotWidth'> {
  orientation: 'vertical' | 'horizontal';
  /** The area the marks are drawn in, inside the axes. The value axis runs along its y for a vertical chart, along its
   *  x for a horizontal one. */
  plot: Rect;
}

const BAND_PADDING = 0.2;

/** How many values the longest series holds. */
export const xyLength = (data: XyChartData): number => Math.max(0, maxOf(data.series, (s) => s.values.length));

/** The labels of the category bands, one per row: the axis's own, and past its last, numbers from 1. */
function categoriesOf(data: XyChartData): string[] {
  const own = data.x?.kind === 'band' ? data.x.categories : [];
  return Array.from({ length: Math.max(own.length, xyLength(data)) }, (_, i) => own[i] ?? String(i + 1));
}

/** The value axis's domain: its own ends, and where one is missing, the values' reach with zero in it, made round,
 *  or a unit past the set end where that reach falls short of it. */
export function xyValueDomain(data: XyChartData): [number, number] {
  // A loop, not a spread: a spread of a long series overflows the call stack.
  let lo = 0;
  let hi = 0;
  for (const s of data.series) {
    for (const v of s.values) {
      if (!Number.isFinite(v)) continue;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  }
  const [niceLo, niceHi] = niceDomain([lo, hi === lo ? lo + 1 : hi]);
  const set = data.y ?? {};
  const min = set.min ?? (set.max !== undefined && niceLo >= set.max ? set.max - 1 : niceLo);
  const max = set.max ?? (set.min !== undefined && niceHi <= set.min ? set.min + 1 : niceHi);
  return min === max ? [min, min + 1] : [min, max];
}

/** `data`'s scales: its values over `valueRange`, on `domain` where given (else {@link xyValueDomain}), and its
 *  category axis over `categoryRange`. */
export function xyScales(
  data: XyChartData, valueRange: [number, number], categoryRange: [number, number], domain?: readonly [number, number],
): XyScales {
  const values: [number, number] = domain === undefined ? xyValueDomain(data) : [domain[0], domain[1]];
  return { value: linearScale({ domain: values, range: valueRange }), ...categoryAxis(data, categoryRange) };
}

/** The category axis's scale over `range`, and each value index's center and share along it. */
function categoryAxis(data: XyChartData, range: [number, number]): Omit<XyScales, 'value'> {
  const n = xyLength(data);
  if (data.x?.kind === 'range') {
    const category = linearScale({ domain: [data.x.min, data.x.max], range });
    const step = (range[1] - range[0]) / Math.max(1, n);
    const slots = Array.from({ length: n }, (_, i) => range[0] + step * (i + 0.5));
    return { category, slots, slotWidth: Math.abs(step) * (1 - BAND_PADDING) };
  }
  // Banded by row, so a label written twice still gets two bands.
  const categories = categoriesOf(data);
  const bands = bandScale({ domain: categories.map((_, i) => String(i)), range, paddingInner: BAND_PADDING });
  const category: Scale<string> = { ...bands, format: (row) => categories[Number(row)] ?? row };
  const slots = Array.from({ length: n }, (_, i) => bands.position(String(i)));
  return { category, slots, slotWidth: bands.bandwidth };
}

/** Lays out an xychart in a box of `size`: its title, axes, bars, lines and points; its value axis over `hold`'s
 *  domain where given. */
export function compileXyChart(
  data: XyChartData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure, hold?: PlotHold,
): { marks: PlotMark[]; layout: XyLayout } {
  const { marks, layout } = xyFrame(data, size, theme, measure, hold);
  appendMarks(marks, seriesMarks(data, layout, theme));
  return { marks, layout };
}

/** An xychart's title and axes, and where they leave its series. */
export function xyFrame(
  data: XyChartData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure, hold?: PlotHold,
): { marks: PlotMark[]; layout: XyLayout } {
  const vertical = data.orientation !== 'horizontal';
  const { marks, top } = chartTitle(data.title, size.width, theme, measure);
  const base = { theme, measure, at: 0 };
  const valueTitle = data.y?.title !== undefined ? { title: data.y.title } : {};
  const categoryTitle = data.x?.title !== undefined ? { title: data.x.title } : {};
  const probe = xyScales(data, [0, 1], [0, 1], hold?.domain);
  const valueRoom = axisRoom({ ...base, ...valueTitle, scale: probe.value, side: vertical ? 'left' : 'bottom' });
  const categoryRoom = axisRoom({ ...base, ...categoryTitle, scale: probe.category as Scale<unknown>, side: vertical ? 'bottom' : 'left' });
  const left = PAD + (vertical ? valueRoom : categoryRoom);
  const bottom = size.height - PAD - (vertical ? categoryRoom : valueRoom);
  const plot = { x: left, y: top, width: Math.max(1, size.width - PAD - left), height: Math.max(1, bottom - top) };
  const right = plot.x + plot.width;
  // The plot's own foot, which a box too short for its axes holds below its top.
  const foot = plot.y + plot.height;

  const { value, category, slots, slotWidth } = xyScales(data, vertical ? [foot, top] : [left, right], vertical ? [left, right] : [top, foot], hold?.domain);
  appendMarks(marks, axisMarks({ ...base, ...valueTitle, key: 'axis:value', scale: value, side: vertical ? 'left' : 'bottom', at: vertical ? left : foot, gridTo: vertical ? right : top }));
  appendMarks(marks, axisMarks({ ...base, ...categoryTitle, key: 'axis:category', scale: category as Scale<unknown>, side: vertical ? 'bottom' : 'left', at: vertical ? foot : left }));

  return { marks, layout: { orientation: vertical ? 'vertical' : 'horizontal', plot, value, slots, slotWidth } };
}

/** Where a bar rises from on the value axis: zero, or the end of the domain nearest it. */
export function xyBaseline({ domain: [d0, d1] }: Pick<LinearScale, 'domain'>): number {
  return Math.min(Math.max(0, Math.min(d0, d1)), Math.max(d0, d1));
}

/** The bars, lines and points of every series, in series order. */
function seriesMarks(data: XyChartData, layout: XyLayout, theme: PlotTheme): PlotMark[] {
  const { value, slots, slotWidth } = layout;
  const [d0, d1] = value.domain;
  const inside = (v: number) => v >= Math.min(d0, d1) && v <= Math.max(d0, d1);
  const baseline = value.position(xyBaseline(value));
  let barCount = 0;
  const barSlot = data.series.map((s) => (s.kind === 'bar' ? barCount++ : -1));
  const barWidth = slotWidth / Math.max(1, barCount);
  const categories = categoriesOf(data);
  const marks: PlotMark[] = [];
  data.series.forEach((series, s) => {
    const color = seriesColor(theme, s);
    const datum = (i: number) => ({ series: s, index: i, value: series.values[i]!, category: categories[i] ?? String(i + 1) });
    const placed = series.values.map((v, i) => ({ v, i })).filter(({ v, i }) => Number.isFinite(v) && Number.isFinite(slots[i] ?? Number.NaN));
    if (series.kind === 'bar') {
      const j = barSlot[s]!;
      for (const { v, i } of placed) {
        marks.push(barMark({
          key: `bar:${s}:${i}`, x: slots[i]! - slotWidth / 2 + j * barWidth, width: barWidth, from: baseline, to: xyBarEnd(layout, v), color,
          datum: datum(i), orient: layout.orientation,
        }));
      }
      return;
    }
    let k = 0;
    for (const run of xyLineRuns(series.values, layout)) {
      for (const points of clippedXyLine(run, layout)) {
        marks.push(lineMark({ key: k === 0 ? `line:${s}` : `line:${s}:${k}`, points, color, datum: { series: s } }));
        k++;
      }
    }
    for (const { v, i } of placed) {
      if (inside(v)) marks.push(pointMark({ key: `point:${s}:${i}`, ...xyPoint(layout, slots[i]!, v), radius: 3.5, color, datum: datum(i) }));
    }
  });
  return marks;
}

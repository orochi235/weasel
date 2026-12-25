/** An xychart compiled to its scales and marks. */
import type { PlotHold } from '../hold';
import { maxOf, type Rect } from '@weasel-js/geom';
import { alongLabels, axisMarks, axisRoom, type AxisOptions } from '../axes';
import { fitLabels, type AlongLabel } from '../axisLabels';
import { barMark, pointMark } from '../marks/boxes';
import { lineMark } from '../marks/paths';
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { clippedXyLine, xyBarEnd, xyLineRuns, xyPoint } from './geometry';
import type { PlotMark } from '../marks/types';
import type { PlotMeasure } from '../measure';
import { bandScale } from '@weasel-js/scale';
import { linearScale, niceDomain, type LinearScale } from '@weasel-js/scale';
import type { Scale } from '@weasel-js/scale';
import { seriesColor, type PlotFont, type PlotTheme } from '../theme';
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
    // Equal ends from a file or a host span nothing, so widen them as the value axis does.
    const { min, max } = data.x;
    const category = linearScale({ domain: [min, max === min ? min + 1 : max], range });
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
  appendMarks(marks, seriesMarks(data, layout, theme, hold?.domain !== undefined));
  return { marks, layout };
}

/** An xychart's title and axes, and where they leave its series. The axis along x writes only the labels that stand
 *  apart, and the plot is inset so the first and last of them stay inside the chart's padding. */
export function xyFrame(
  data: XyChartData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure, hold?: PlotHold,
): { marks: PlotMark[]; layout: XyLayout } {
  const vertical = data.orientation !== 'horizontal';
  const { marks, top } = chartTitle(data.title, size.width, theme, measure);
  const base = { theme, measure: remembered(measure), at: 0 };
  const valueAxis = { ...base, ...(data.y?.title !== undefined ? { title: data.y.title } : {}), side: vertical ? 'left' : 'bottom' } as const;
  const categoryAxis = { ...base, ...(data.x?.title !== undefined ? { title: data.x.title } : {}), side: vertical ? 'bottom' : 'left' } as const;
  const probe = xyScales(data, [0, 1], [0, 1], hold?.domain);
  const alongX = alongLabels(vertical ? { ...categoryAxis, scale: probe.category as Scale<unknown> } : { ...valueAxis, scale: probe.value as Scale<unknown> });
  // The axis along x writes the labels the inset kept, which the fit within the chart's bounds chose.
  const axes = ({ scales, labeled }: { scales: XyScales; labeled: number[] }) => {
    const value = { ...valueAxis, scale: scales.value as Scale<unknown>, ...(vertical ? {} : { labeled }) };
    const category = { ...categoryAxis, scale: scales.category as Scale<unknown>, ...(vertical ? { labeled } : {}) };
    return vertical ? { x: category, y: value } : { x: value, y: category };
  };
  const place = (room: { x: number; y: number }) => xyPlace(data, size, top, room, alongX, vertical, hold);
  // Which labels an axis writes depends on the room the other leaves it, so take room until each has what it draws.
  let room = { x: 0, y: 0 };
  let placed = place(room);
  for (let pass = 0; pass < 4; pass++) {
    const { x, y } = axes(placed);
    const took = { x: axisRoom(x), y: axisRoom(y) };
    if (took.x <= room.x && took.y <= room.y) break;
    room = { x: Math.max(room.x, took.x), y: Math.max(room.y, took.y) };
    placed = place(room);
  }

  const { plot, scales } = placed;
  const { x, y } = axes(placed);
  const [left, right, foot] = [plot.x, plot.x + plot.width, plot.y + plot.height];
  const valueAt: Pick<AxisOptions<unknown>, 'at' | 'gridTo'> = vertical ? { at: left, gridTo: right } : { at: foot, gridTo: top };
  appendMarks(marks, axisMarks({ ...(vertical ? y : x), ...valueAt, key: 'axis:value' }));
  appendMarks(marks, axisMarks({ ...(vertical ? x : y), at: vertical ? foot : left, key: 'axis:category' }));
  const { value, slots, slotWidth } = scales;
  return { marks, layout: { orientation: vertical ? 'vertical' : 'horizontal', plot, value, slots, slotWidth } };
}

/** The plot area and scales of an xychart whose axes take `room` below and left of it, under a title ending at `top`:
 *  inset along x so the labels `alongX` keeps at either end stay inside the padding. */
function xyPlace(
  data: XyChartData, size: { width: number; height: number }, top: number, room: { x: number; y: number },
  alongX: readonly AlongLabel[], vertical: boolean, hold: PlotHold | undefined,
): { plot: Rect; scales: XyScales; labeled: number[] } {
  const { kept: labeled, left, right } = fitLabels(alongX, { from: PAD + room.y, to: size.width - PAD, min: PAD, max: size.width - PAD });
  const bottom = size.height - PAD - room.x;
  const plot = { x: left, y: top, width: right - left, height: Math.max(1, bottom - top) };
  // The plot's own foot, which a box too short for its axes holds below its top.
  const foot = plot.y + plot.height;
  return { plot, scales: xyScales(data, vertical ? [foot, top] : [left, right], vertical ? [left, right] : [top, foot], hold?.domain), labeled };
}

/** `measure`, remembering what it gave for each text in each face, since an axis's labels are measured on every pass
 *  of its layout. */
function remembered(measure: PlotMeasure): PlotMeasure {
  const faces = new Map<PlotFont, Map<string, { width: number; height: number }>>();
  return (text, font) => {
    let sizes = faces.get(font);
    if (sizes === undefined) faces.set(font, (sizes = new Map()));
    let size = sizes.get(text);
    if (size === undefined) sizes.set(text, (size = measure(text, font)));
    return size;
  };
}

/** Where a bar rises from on the value axis: zero, or the end of the domain nearest it. */
export function xyBaseline({ domain: [d0, d1] }: Pick<LinearScale, 'domain'>): number {
  return Math.min(Math.max(0, Math.min(d0, d1)), Math.max(d0, d1));
}

/** The bars, lines and points of every series, in series order. A point past the value axis is not drawn, unless the
 *  chart is `held` from a drag's press and the end it passed is fitted (no `y.min` or `y.max` set): there it is drawn on
 *  that end, so the dragged point stays in reach until the commit refits the axis to it. */
function seriesMarks(data: XyChartData, layout: XyLayout, theme: PlotTheme, held: boolean): PlotMark[] {
  const { value, slots, slotWidth } = layout;
  const [d0, d1] = value.domain;
  const inside = (v: number) => v >= Math.min(d0, d1) && v <= Math.max(d0, d1);
  // The end a value outside the axis passed is the nearer one; d0 is the axis's min end, d1 its max.
  const shownAt = (v: number): number | null => {
    if (inside(v)) return v;
    if (!held) return null;
    const pastMin = Math.abs(v - d0) < Math.abs(v - d1);
    if (pastMin) return data.y?.min === undefined ? d0 : null;
    return data.y?.max === undefined ? d1 : null;
  };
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
      const at = shownAt(v);
      if (at !== null) marks.push(pointMark({ key: `point:${s}:${i}`, ...xyPoint(layout, slots[i]!, at), radius: 3.5, color, datum: datum(i) }));
    }
  });
  return marks;
}

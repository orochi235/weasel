/**
 * An xychart's series drawn as a summary, where its marks would stand closer than a view can tell apart: each bin along
 * the category axis shows the reach of its values and their mean. Here the bins become 2D paths; `bins.ts` knows no
 * dimension.
 */
import type { DrawCommand } from '@weasel-js/core';
import { lerp, PathBuilder, type Path } from '@weasel-js/geom';
import type { PlotPoint } from '../marks/types';
import type { PlotMeasure } from '../measure';
import { seriesColor, type PlotTheme } from '../theme';
import { binXySeries, type XyBins } from './bins';
import { xyBaseline, xyFrame, type XyLayout } from './compile';
import { clippedXyLine, xyBarEnd, xyLineRuns } from './geometry';
import type { XyChartData } from './types';

/** How strongly the reach of a bin's values is painted beside their mean. */
const REACH_OPACITY = 0.35;
/** The stroke of a mean drawn as a line, in the plot's units: a line mark's own. */
const LINE_WIDTH = 2;

/** Somewhere along the category axis and somewhere along the value axis, as the point of the plot it is. */
type Place = (along: number, across: number) => readonly [number, number];
type BinEdges = (i: number) => readonly [number, number];

/** The outline of steps from `low` to `high`, joining adjacent bins into one region. */
function stepsPath(count: number, edges: BinEdges, low: (i: number) => number, high: (i: number) => number, at: Place): Path {
  const b = new PathBuilder();
  let from = 0;
  while (from < count) {
    let to = from + 1;
    while (to < count && edges(to)[0] <= edges(to - 1)[1]) to++;
    for (let i = from; i < to; i++) {
      const [left, right] = edges(i);
      const [x0, y0] = at(left, high(i));
      const [x1, y1] = at(right, high(i));
      if (i === from) b.moveTo(x0, y0);
      else b.lineTo(x0, y0);
      b.lineTo(x1, y1);
    }
    for (let i = to - 1; i >= from; i--) {
      const [left, right] = edges(i);
      const [x0, y0] = at(left, low(i));
      const [x1, y1] = at(right, low(i));
      b.lineTo(x1, y1).lineTo(x0, y0);
    }
    b.close();
    from = to;
  }
  return b.build();
}

function meanPath(bins: XyBins, edges: BinEdges, at: Place): Path {
  const b = new PathBuilder();
  let from = 0;
  while (from < bins.start.length) {
    let to = from + 1;
    while (to < bins.start.length && edges(to)[0] <= edges(to - 1)[1]) to++;
    if (to === from + 1) {
      const [left, right] = edges(from);
      const y = bins.mean[from]!;
      b.moveTo(...at(left, y)).lineTo(...at(right, y));
    } else {
      for (let i = from; i < to; i++) {
        const [left, right] = edges(i);
        const [x, y] = at((left + right) / 2, bins.mean[i]!);
        if (i === from) b.moveTo(x, y);
        else b.lineTo(x, y);
      }
    }
    from = to;
  }
  return b.build();
}

/** The bars' summary: solid from the baseline to each bin's mean, and fainter over everything its bars cover. */
function barSummary(bins: XyBins, edges: BinEdges, base: number, color: string, at: Place): DrawCommand[] {
  const [lo, hi] = [(i: number) => bins.min[i]!, (i: number) => bins.max[i]!];
  const steps = (low: (i: number) => number, high: (i: number) => number) => stepsPath(bins.start.length, edges, low, high, at);
  return [
    { kind: 'path', path: steps((i) => Math.min(base, lo(i), hi(i)), (i) => Math.max(base, lo(i), hi(i))), fill: solid(color, REACH_OPACITY) },
    { kind: 'path', path: steps(() => base, (i) => bins.mean[i]!), fill: solid(color) },
  ];
}

/** A line's summary: a band over its values' reach in each bin, and a line through their means. */
function lineSummary(bins: XyBins, edges: BinEdges, color: string, at: Place): DrawCommand[] {
  return [
    { kind: 'path', path: stepsPath(bins.start.length, edges, (i) => bins.min[i]!, (i) => bins.max[i]!, at), fill: solid(color, REACH_OPACITY) },
    { kind: 'path', path: meanPath(bins, edges, at), stroke: { paint: { kind: 'solid', color }, width: LINE_WIDTH, join: 'round', cap: 'round' } },
  ];
}

const solid = (color: string, opacity?: number) => ({ paint: { kind: 'solid' as const, color, ...(opacity === undefined ? {} : { opacity }) } });

function categoryEdges(layout: XyLayout, bins: XyBins, slice = 0, slices = 1): BinEdges {
  const { plot } = layout;
  const vertical = layout.orientation === 'vertical';
  const min = vertical ? plot.x : plot.y;
  const max = min + (vertical ? plot.width : plot.height);
  return (i) => {
    const left = Math.max(min, bins.start[i]!);
    const right = Math.min(max, bins.start[i]! + bins.size);
    return [
      lerp(left, right, slice / slices),
      lerp(left, right, (slice + 1) / slices),
    ];
  };
}

function binClippedLine(run: readonly PlotPoint[], layout: XyLayout, size: number): XyBins {
  const vertical = layout.orientation === 'vertical';
  const along = (p: PlotPoint) => vertical ? p.x : p.y;
  const across = (p: PlotPoint) => vertical ? p.y : p.x;
  const slots: number[] = [];
  const values: number[] = [];
  for (const points of clippedXyLine(run, layout)) {
    let previous: PlotPoint | undefined;
    for (const point of points) {
      const x = along(point);
      const y = across(point);
      if (previous !== undefined) {
        const start = along(previous);
        // A crossing contributes to the reach on both sides of the bin edge.
        const from = Math.floor(Math.min(start, x) / size) + 1;
        const to = Math.floor(Math.max(start, x) / size);
        for (let b = from; b <= to; b++) {
          const edge = (b * size - start) / (x - start);
          const crossed = lerp(across(previous), y, edge);
          slots.push((b - 0.5) * size, (b + 0.5) * size);
          values.push(crossed, crossed);
        }
      }
      slots.push(x);
      values.push(y);
      previous = point;
    }
  }
  return binXySeries(values, slots, size);
}

/** `data` in a box of `size` as its series' summaries, binned `bin` apart, in the plot's own coordinates: where its marks
 *  would stand, between the axes they would stand between. */
export function xySummary(
  data: XyChartData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure, bin: number,
): DrawCommand[] {
  const { layout } = xyFrame(data, size, theme, measure);
  const { value, slots } = layout;
  const at: Place = layout.orientation === 'vertical' ? (along, across) => [along, across] : (along, across) => [across, along];
  const bars = data.series.filter((s) => s.kind === 'bar').length;
  let bar = 0;
  return data.series.flatMap((series, s) => {
    const color = seriesColor(theme, s);
    if (series.kind === 'bar') {
      const ends = series.values.map((v) => Number.isFinite(v) ? xyBarEnd(layout, v) : NaN);
      const bins = binXySeries(ends, slots, bin);
      return barSummary(bins, categoryEdges(layout, bins, bar++, bars), value.position(xyBaseline(value)), color, at);
    }
    const commands: DrawCommand[] = [];
    for (const run of xyLineRuns(series.values, layout)) {
      const bins = binClippedLine(run, layout, bin);
      if (bins.start.length === 0) continue;
      for (const command of lineSummary(bins, categoryEdges(layout, bins), color, at)) commands.push(command);
    }
    return commands;
  });
}

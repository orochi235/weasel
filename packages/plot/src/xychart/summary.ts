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

/** The outline of steps from `low` to `high`, written into `b`, joining adjacent bins into one region. */
function steps(b: PathBuilder, count: number, edges: BinEdges, low: (i: number) => number, high: (i: number) => number, at: Place): void {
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
}

/** The line through each bin's mean, written into `b`: across a lone bin, else from one bin's middle to the next. */
function means(b: PathBuilder, bins: XyBins, edges: BinEdges, at: Place): void {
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
}

/** The bars' summary: solid from the baseline to each bin's mean, and fainter over everything its bars cover. */
function barSummary(bins: XyBins, edges: BinEdges, base: number, color: string, at: Place): DrawCommand[] {
  const [lo, hi] = [(i: number) => bins.min[i]!, (i: number) => bins.max[i]!];
  const path = (low: (i: number) => number, high: (i: number) => number) => {
    const b = new PathBuilder();
    steps(b, bins.start.length, edges, low, high, at);
    return b.build();
  };
  return [
    { kind: 'path', path: path((i) => Math.min(base, lo(i), hi(i)), (i) => Math.max(base, lo(i), hi(i))), fill: solid(color, REACH_OPACITY) },
    { kind: 'path', path: path(() => base, (i) => bins.mean[i]!), fill: solid(color) },
  ];
}

/** A line's summary: a band over its values' reach in each bin, and a line through their means. */
function lineSummary(reach: Path, mean: Path, color: string): DrawCommand[] {
  return [
    { kind: 'path', path: reach, fill: solid(color, REACH_OPACITY) },
    { kind: 'path', path: mean, stroke: { paint: { kind: 'solid', color }, width: LINE_WIDTH, join: 'round', cap: 'round' } },
  ];
}

const solid = (color: string, opacity?: number) => ({ paint: { kind: 'solid' as const, color, ...(opacity === undefined ? {} : { opacity }) } });

/** Each bin's edges along the category axis: its share `slice` of `slices` across the bin, held to the plot and, where
 *  given, to `extent`, the reach of the piece of line it was binned from. */
function categoryEdges(layout: XyLayout, bins: XyBins, slice = 0, slices = 1, extent?: readonly [number, number]): BinEdges {
  const { plot } = layout;
  const vertical = layout.orientation === 'vertical';
  const min = Math.max(vertical ? plot.x : plot.y, extent?.[0] ?? Number.NEGATIVE_INFINITY);
  const max = Math.min((vertical ? plot.x + plot.width : plot.y + plot.height), extent?.[1] ?? Number.POSITIVE_INFINITY);
  return (i) => {
    const left = Math.max(min, bins.start[i]!);
    const right = Math.min(max, bins.start[i]! + bins.size);
    return [
      lerp(left, right, slice / slices),
      lerp(left, right, (slice + 1) / slices),
    ];
  };
}

/** One piece of a line left inside the plot, binned on its own, and how far it reaches along the category axis. */
interface LinePiece { bins: XyBins; extent?: readonly [number, number] }

/**
 * The pieces of a line run the plot leaves, each binned `size` apart on its own, so no mean joins two of them. Only the
 * run's own samples count toward a bin's mean and count; where the line crosses a bin's edge, and the ends the plot's
 * edge cuts it at, only reach. A piece that is one point keeps its whole bin.
 */
function binClippedLine(run: readonly PlotPoint[], layout: XyLayout, size: number): LinePiece[] {
  const vertical = layout.orientation === 'vertical';
  const along = (p: PlotPoint) => vertical ? p.x : p.y;
  const across = (p: PlotPoint) => vertical ? p.y : p.x;
  const forward = run.length < 2 || along(run[run.length - 1]!) >= along(run[0]!);
  const pieces: LinePiece[] = [];
  // The pieces come in the run's order, so one cursor walks the run's samples once across all of them.
  let k = 0;
  for (const points of clippedXyLine(run, layout)) {
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const point of points) {
      const x = along(point);
      if (x < lo) lo = x;
      if (x > hi) hi = x;
    }
    // A sample on the plot's edge comes back from the clipper a rounding away from where it was.
    const slack = 1e-9 * Math.max(1, Math.abs(lo), Math.abs(hi));
    const before = (x: number) => (forward ? x < lo - slack : x > hi + slack);
    const within = (x: number) => x >= lo - slack && x <= hi + slack;
    while (k < run.length && before(along(run[k]!))) k++;
    const values: number[] = [];
    const slots: number[] = [];
    while (k < run.length && within(along(run[k]!))) {
      slots.push(along(run[k]!));
      values.push(across(run[k]!));
      k++;
    }
    const reach = { slots: [] as number[], values: [] as number[] };
    let previous: PlotPoint | undefined;
    for (const point of points) {
      const x = along(point);
      const y = across(point);
      if (previous !== undefined) {
        const start = along(previous);
        // A crossing reaches into the bins on both sides of the edge.
        const from = Math.floor(Math.min(start, x) / size) + 1;
        const to = Math.floor(Math.max(start, x) / size);
        for (let b = from; b <= to; b++) {
          const crossed = lerp(across(previous), y, (b * size - start) / (x - start));
          reach.slots.push((b - 0.5) * size, (b + 0.5) * size);
          reach.values.push(crossed, crossed);
        }
      }
      reach.slots.push(x);
      reach.values.push(y);
      previous = point;
    }
    const bins = binXySeries(values, slots, size, reach);
    if (bins.start.length > 0) pieces.push(hi > lo ? { bins, extent: [lo, hi] } : { bins });
  }
  return pieces;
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
    // Every piece of the line goes into one reach path and one mean path, so the translucent reach never adds up.
    const reach = new PathBuilder();
    const mean = new PathBuilder();
    let drawn = false;
    for (const run of xyLineRuns(series.values, layout)) {
      for (const { bins, extent } of binClippedLine(run, layout, bin)) {
        const edges = categoryEdges(layout, bins, 0, 1, extent);
        steps(reach, bins.start.length, edges, (i) => bins.min[i]!, (i) => bins.max[i]!, at);
        means(mean, bins, edges, at);
        drawn = true;
      }
    }
    return drawn ? lineSummary(reach.build(), mean.build(), color) : [];
  });
}

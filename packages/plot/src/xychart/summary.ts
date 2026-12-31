/**
 * An xychart's series drawn as a summary, where its marks would stand closer than a view can tell apart: each bin along
 * the category axis shows the reach of its values and their mean. Here the bins become 2D paths; `bins.ts` knows no
 * dimension.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import { lerp, PathBuilder, type Path } from '@weasel-js/geom';
import type { PlotPoint } from '../marks/types';
import type { PlotMeasure } from '../measure';
import type { PlotHold } from '../hold';
import { seriesColor, type PlotTheme } from '../theme';
import { binXySeries, XyBinStream, type XyBins } from './bins';
import { xyBaseline, xyFrame, type XyLayout } from './compile';
import { clippedXyLine, xyBarEnd, xyLineRuns, xyShownValue } from './geometry';
import type { XyChartData } from './types';

/** How strongly the reach of a bin's values is painted beside their mean. */
const REACH_OPACITY = 0.35;
/** The stroke of a mean drawn as a line, in the plot's units: a line mark's own. */
const LINE_WIDTH = 2;
/** How far a summary paints past its plot's area: half its mean line's round-capped stroke. */
export const XY_SUMMARY_REACH = LINE_WIDTH / 2;

/** Somewhere along the category axis and somewhere along the value axis, as the point of the plot it is. */
type Place = (along: number, across: number) => readonly [number, number];
type BinEdges = (i: number) => readonly [number, number];
/** Bins as columns, an `XyBins` or an `XyBinStream`'s. */
interface BinColumns {
  readonly size: number;
  readonly start: ArrayLike<number>;
  readonly min: ArrayLike<number>;
  readonly max: ArrayLike<number>;
  readonly mean: ArrayLike<number>;
}

/** The outline of steps from `low` to `high` over bins `first` up to `last`, written into `b`, joining adjacent bins
 *  into one region. */
function steps(
  b: PathBuilder, first: number, last: number, edges: BinEdges, low: (i: number) => number, high: (i: number) => number, at: Place,
): void {
  let from = first;
  while (from < last) {
    let to = from + 1;
    while (to < last && edges(to)[0] <= edges(to - 1)[1]) to++;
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

/** The line through the means of bins `first` up to `last`, written into `b`: across a lone bin, else from one bin's
 *  middle to the next. */
function means(b: PathBuilder, mean: ArrayLike<number>, first: number, last: number, edges: BinEdges, at: Place): void {
  let from = first;
  while (from < last) {
    let to = from + 1;
    while (to < last && edges(to)[0] <= edges(to - 1)[1]) to++;
    if (to === from + 1) {
      const [left, right] = edges(from);
      const y = mean[from]!;
      b.moveTo(...at(left, y)).lineTo(...at(right, y));
    } else {
      for (let i = from; i < to; i++) {
        const [left, right] = edges(i);
        const [x, y] = at((left + right) / 2, mean[i]!);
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
    steps(b, 0, bins.start.length, edges, low, high, at);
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
function categoryEdges(layout: XyLayout, bins: BinColumns, slice = 0, slices = 1, extent?: readonly [number, number]): BinEdges {
  const { plot } = layout;
  const vertical = layout.orientation === 'vertical';
  const min = Math.max(vertical ? plot.x : plot.y, extent?.[0] ?? Number.NEGATIVE_INFINITY);
  const max = Math.min(vertical ? plot.x + plot.width : plot.y + plot.height, extent?.[1] ?? Number.POSITIVE_INFINITY);
  return (i) => {
    const left = Math.max(min, bins.start[i]!);
    const right = Math.min(max, bins.start[i]! + bins.size);
    return [
      lerp(left, right, slice / slices),
      lerp(left, right, (slice + 1) / slices),
    ];
  };
}

/** Bins `first` up to `last` of a line's stream: one piece of it the plot leaves, and how far that piece reaches along
 *  the category axis, absent for a piece that is one point, which keeps its whole bin. */
interface LinePiece { first: number; last: number; extent?: readonly [number, number] }

/**
 * Bins into `stream` the pieces of a line run the plot leaves, each on its own, so no mean joins two of them, and says
 * which bins each piece took. Only the run's own samples count toward a bin's mean and count; where the line crosses a
 * bin's edge, and the ends the plot's edge cuts it at, only reach.
 */
function binClippedLine(run: readonly PlotPoint[], layout: XyLayout, stream: XyBinStream, pieces: LinePiece[]): void {
  const size = stream.size;
  const vertical = layout.orientation === 'vertical';
  const along = (p: PlotPoint) => vertical ? p.x : p.y;
  const across = (p: PlotPoint) => vertical ? p.y : p.x;
  // Bins are taken in order along the axis, so walk the run that way.
  const ordered = run.length > 1 && along(run[run.length - 1]!) < along(run[0]!) ? [...run].reverse() : run;
  // The pieces come in the run's order, so one cursor matches the run's samples once across all of them.
  let k = 0;
  for (const points of clippedXyLine(ordered, layout)) {
    const first = stream.start.length;
    let previous: PlotPoint | undefined;
    for (const point of points) {
      const x = along(point);
      const y = across(point);
      if (previous !== undefined) {
        const start = along(previous);
        // A crossing reaches into the bins on both sides of the edge.
        for (let b = Math.floor(start / size) + 1, to = Math.floor(x / size); b <= to; b++) {
          const crossed = lerp(across(previous), y, (b * size - start) / (x - start));
          stream.take(b - 1, crossed, false);
          stream.take(b, crossed, false);
        }
      }
      // A sample on the plot's edge comes back from the clipper a rounding away from where it was; an end the clipper
      // made stands where no sample does.
      const slack = 1e-9 * Math.max(1, Math.abs(x));
      while (k < ordered.length && along(ordered[k]!) < x - slack) k++;
      const sample = k < ordered.length && along(ordered[k]!) <= x + slack;
      if (sample) k++;
      stream.take(Math.floor(x / size), y, sample);
      previous = point;
    }
    stream.cut();
    const lo = along(points[0]!);
    const hi = along(points[points.length - 1]!);
    pieces.push(hi > lo ? { first, last: stream.start.length, extent: [lo, hi] } : { first, last: stream.start.length });
  }
}

/** `data` in a box of `size` as its series' summaries, binned `bin` apart, in the plot's own coordinates: where its marks
 *  would stand, between the axes they would stand between; its value axis over `hold`'s domain where given, as a drag's
 *  preview lays its marks out. */
export function xySummary(
  data: XyChartData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure, bin: number, hold?: PlotHold,
): DrawCommand[] {
  const { layout } = xyFrame(data, size, theme, measure, hold);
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
    const stream = new XyBinStream(bin);
    const pieces: LinePiece[] = [];
    for (const run of xyLineRuns(series.values, layout)) binClippedLine(run, layout, stream, pieces);
    if (hold?.domain !== undefined) {
      series.values.forEach((sample, index) => {
        const slot = slots[index];
        if (!Number.isFinite(sample) || slot === undefined || !Number.isFinite(slot)) return;
        const shown = xyShownValue(layout, data.y, true, sample);
        if (shown === null || shown === sample) return;
        const first = stream.start.length;
        stream.take(Math.floor(slot / bin), value.position(shown), true);
        stream.cut();
        pieces.push({ first, last: stream.start.length });
      });
    }
    if (stream.start.length === 0) return [];
    // Every piece of the line goes into one reach path and one mean path, so the translucent reach never adds up.
    const reach = new PathBuilder();
    const mean = new PathBuilder();
    const [lo, hi] = [(i: number) => stream.min[i]!, (i: number) => stream.max[i]!];
    for (const { first, last, extent } of pieces) {
      const edges = categoryEdges(layout, stream, 0, 1, extent);
      steps(reach, first, last, edges, lo, hi, at);
      means(mean, stream.mean, first, last, edges, at);
    }
    return lineSummary(reach.build(), mean.build(), color);
  });
}

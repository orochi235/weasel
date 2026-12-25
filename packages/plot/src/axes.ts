/** Axes as marks: a rule along a scale's range, a tick at each of its ticks and a label at as many as stand apart, grid
 *  lines, a title. */
import { maxOf } from '@weasel-js/geom';
import { fitLabels, type AlongLabel } from './axisLabels';
import { ruleMark } from './marks/paths';
import { textMark } from './marks/text';
import type { PlotMark } from './marks/types';
import type { PlotMeasure } from './measure';
import type { Scale } from '@weasel-js/scale';
import type { PlotTheme } from './theme';

/** Which side of the plot an axis runs along. Its scale's range runs along x for top and bottom, along y otherwise. */
export type AxisSide = 'top' | 'bottom' | 'left' | 'right';

/** Options for {@link axisMarks} and {@link axisRoom}. */
export interface AxisOptions<T> {
  scale: Scale<T>;
  side: AxisSide;
  /** Where the axis line stands across its scale: a y for top and bottom, an x for left and right. */
  at: number;
  /** Draw a grid line at each tick, from the axis across to here. */
  gridTo?: number;
  title?: string;
  /** How many ticks to ask the scale for. */
  ticks?: number;
  /** Which ticks, by index, are written, as a fit within the chart's bounds chose them; absent, every first, second,
   *  third, … that stands apart. A tick left out keeps its tick and grid line. */
  labeled?: readonly number[];
  /** Prefixes every mark's key. Default `axis:<side>`. */
  key?: string;
  theme: PlotTheme;
  measure: PlotMeasure;
}

const TICK = 5;
const GAP = 4;

const isHorizontal = (side: AxisSide) => side === 'top' || side === 'bottom';
/** Which way leads away from the plot across the axis. */
const outward = (side: AxisSide) => (side === 'bottom' || side === 'right' ? 1 : -1);

/** One tick of an axis: its value, where that stands along the scale's range, and how it is written. */
export interface AxisTick<T> {
  value: T;
  position: number;
  label: string;
}

/** The ticks an axis asks `scale` for, placed and written: what any renderer draws an axis from, in whatever space it
 *  lays the scale's range. */
export function axisTicks<T>({ scale, ticks }: Pick<AxisOptions<T>, 'scale' | 'ticks'>): AxisTick<T>[] {
  const write = scale.tickFormat?.(ticks) ?? ((value: T) => scale.format(value));
  return scale.ticks(ticks).map((value) => ({ value, position: scale.position(value), label: write(value) }));
}

/** Each of an axis's tick labels where its tick stands on the scale's range, and how far it reaches along the axis. */
export function alongLabels<T>(opts: Pick<AxisOptions<T>, 'scale' | 'ticks' | 'side' | 'theme' | 'measure'>): AlongLabel[] {
  const h = isHorizontal(opts.side);
  return axisTicks(opts).map((t) => {
    const size = opts.measure(t.label, opts.theme.font);
    return { at: t.position, extent: h ? size.width : size.height };
  });
}

/** An axis's ticks, which of them it writes a label at (every first, second, third, … that stands apart from the
 *  next along the axis), and how far its ticks and labels reach out from its line: nothing with no ticks. */
function axisLabels<T>(opts: AxisOptions<T>): { ticks: AxisTick<T>[]; kept: number[]; reach: number } {
  const { side, theme, measure } = opts;
  const ticks = axisTicks(opts);
  const sizes = ticks.map((t) => measure(t.label, theme.font));
  const h = isHorizontal(side);
  const kept = opts.labeled?.filter((i) => i >= 0 && i < ticks.length)
    ?? fitLabels(ticks.map((t, i) => ({ at: t.position, extent: h ? sizes[i]!.width : sizes[i]!.height }))).kept;
  const across = kept.length === 0 ? 0 : maxOf(kept, (i) => (h ? sizes[i]!.height : sizes[i]!.width));
  return { ticks, kept, reach: ticks.length === 0 ? 0 : TICK + GAP + across };
}

/** How far an axis reaches out from its line: the ticks and labels it draws, and its title. */
export function axisRoom<T>(opts: AxisOptions<T>): number {
  const title = opts.title ? GAP + opts.measure(opts.title, opts.theme.font).height : 0;
  return axisLabels(opts).reach + title;
}

/** Every mark one axis is drawn with, in 2D, from {@link axisTicks}: a tick at each, and a label at each of those whose
 *  labels stand apart along the axis. Keys: `<key>:rule`, `<key>:tick:<i>`, `<key>:label:<i>`, `<key>:grid:<i>`,
 *  `<key>:title`, where a label's `i` is its tick's. */
export function axisMarks<T>(opts: AxisOptions<T>): PlotMark[] {
  const { scale, side, at, theme, measure } = opts;
  const key = opts.key ?? `axis:${side}`;
  const h = isHorizontal(side);
  const out = outward(side);
  const pt = (along: number, across: number) => (h ? { x: along, y: across } : { x: across, y: along });
  const [r0, r1] = scale.range;
  const marks: PlotMark[] = [];
  const { ticks, kept, reach } = axisLabels(opts);
  if (opts.gridTo !== undefined) {
    const gridTo = opts.gridTo;
    ticks.forEach(({ position: p }, i) => {
      marks.push(ruleMark({ key: `${key}:grid:${i}`, from: pt(p, at), to: pt(p, gridTo), color: theme.grid }));
    });
  }
  marks.push(ruleMark({ key: `${key}:rule`, from: pt(r0, at), to: pt(r1, at), color: theme.axis }));
  ticks.forEach(({ position: p }, i) => {
    marks.push(ruleMark({ key: `${key}:tick:${i}`, from: pt(p, at), to: pt(p, at + out * TICK), color: theme.axis }));
  });
  for (const i of kept) {
    const { position: p, label: text } = ticks[i]!;
    marks.push(textMark({
      key: `${key}:label:${i}`, text, ...pt(p, at + out * (TICK + GAP)), font: theme.font, color: theme.text, measure,
      anchor: h ? 'middle' : out > 0 ? 'start' : 'end',
      baseline: h ? (out > 0 ? 'top' : 'bottom') : 'middle',
    }));
  }
  if (opts.title) {
    const across = at + out * (reach + GAP);
    marks.push(textMark({
      key: `${key}:title`, text: opts.title, ...pt((r0 + r1) / 2, across), font: theme.font, color: theme.text, measure,
      anchor: 'middle', baseline: out > 0 ? 'top' : 'bottom', vertical: !h,
    }));
  }
  return marks;
}

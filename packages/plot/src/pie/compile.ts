/** A pie compiled to its slices and legend. */
import { percent, present } from '@weasel-js/quantity';
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { legendCellAt, legendEntryFor, legendGridFor, legendShare, type LegendGrid } from '../legendGrid';
import { spanMark } from '../marks/boxes';
import { arcMark } from '../marks/paths';
import { textMark } from '../marks/text';
import type { PlotMark, PlotPoint } from '../marks/types';
import { scaledText, type PlotMeasure } from '../measure';
import { seriesColor, type PlotTheme } from '../theme';
import type { PieData } from './types';
import { appendMarks } from '../marks/append';

/** Where a pie's parts landed: its center and radius, and each slice's angles, clockwise from twelve o'clock. */
export interface PieLayout {
  center: PlotPoint;
  radius: number;
  /** One per slice; a zero-valued slice's two angles are equal. */
  angles: readonly { start: number; end: number }[];
}

const SWATCH = 12;
const GAP = 6;
const LEGEND_GAP = 16;
const LABEL_RADIUS = 0.75;

/** A slice's share of the whole, as Mermaid writes it: rounded to a whole percent. */
export const piePercent = (value: number, total: number): string => present(total > 0 ? value / total : 0, percent()).text;

/** A slice's value as the legend shows it with `showData`. */
export const pieValueText = (value: number): string => `[${value}]`;

/** Each slice's share of the whole, 0 to 1; all zero when nothing has a value. A sum past what a number holds is
 *  taken over the values divided by the largest, so the shares still add up to one. */
function pieShares(data: PieData): number[] {
  let values = data.slices.map((s) => (Number.isFinite(s.value) && s.value > 0 ? s.value : 0));
  let total = values.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(total)) {
    const largest = values.reduce((a, b) => Math.max(a, b), 0);
    values = values.map((v) => v / largest);
    total = values.reduce((a, b) => a + b, 0);
  }
  return values.map((v) => (total > 0 ? v / total : 0));
}

/** Each slice's start and end angle, in order clockwise from twelve o'clock; all zero when nothing has a value. */
export function pieAngles(data: PieData): { start: number; end: number }[] {
  return anglesOf(pieShares(data));
}

function anglesOf(shares: readonly number[]): { start: number; end: number }[] {
  let at = 0;
  return shares.map((share) => {
    const start = at;
    at += share * 2 * Math.PI;
    return { start, end: at };
  });
}

/** The room kept between a slice's share and its edges. */
const LABEL_MARGIN = 2;

/** Whether segment `a`–`b` shares a point with the box from `lo` to `hi`. */
function segmentMeetsBox(a: PlotPoint, b: PlotPoint, lo: PlotPoint, hi: PlotPoint): boolean {
  let t0 = 0, t1 = 1;
  const d = { x: b.x - a.x, y: b.y - a.y };
  for (const [p, q] of [[-d.x, a.x - lo.x], [d.x, hi.x - a.x], [-d.y, a.y - lo.y], [d.y, hi.y - a.y]] as const) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

/** Whether `box`, with {@link LABEL_MARGIN} around it, lies in the slice of a circle at `center` of `radius` from
 *  angle `start` to `end`: every corner within the radius and, short of a full turn, neither bounding radius crossing
 *  it. A slice past a half turn is not convex, so the corners alone do not decide it. */
function boxInSlice(box: { x: number; y: number; width: number; height: number }, center: PlotPoint, radius: number, start: number, end: number): boolean {
  const lo = { x: box.x - LABEL_MARGIN, y: box.y - LABEL_MARGIN };
  const hi = { x: box.x + box.width + LABEL_MARGIN, y: box.y + box.height + LABEL_MARGIN };
  for (const x of [lo.x, hi.x]) for (const y of [lo.y, hi.y]) if (Math.hypot(x - center.x, y - center.y) > radius) return false;
  if (end - start >= 2 * Math.PI) return true;
  const rim = (angle: number) => ({ x: center.x + radius * Math.sin(angle), y: center.y - radius * Math.cos(angle) });
  return !segmentMeetsBox(center, rim(start), lo, hi) && !segmentMeetsBox(center, rim(end), lo, hi);
}

/** The legend: a swatch and a label per slice, and with `showData` its value, which a text edit sets. */
function legendMarks(data: PieData, grid: LegendGrid, x: number, midY: number, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  if (grid.columns === 0) return [];
  const top = midY - grid.height / 2;
  const text = scaledText(theme.font, measure, grid.scale);
  const swatch = SWATCH * grid.scale;
  const marks: PlotMark[] = [];
  data.slices.forEach((slice, i) => {
    const cell = legendCellAt(grid, i);
    const at = x + cell.x;
    const mid = top + cell.y + grid.row / 2;
    const base = { ...text, color: theme.text, anchor: 'start', baseline: 'middle' } as const;
    marks.push(spanMark({ key: `legend:swatch:${i}`, x0: at, x1: at + swatch, y: mid - swatch / 2, height: swatch, color: seriesColor(theme, i), datum: { slice: i } }));
    const label = textMark({ ...base, key: `legend:label:${i}`, text: slice.label, x: at + swatch + grid.gap, y: mid, datum: { edit: 'label', slice: i } });
    marks.push(label);
    if (data.showData) {
      marks.push(textMark({
        ...base, key: `legend:value:${i}`, text: pieValueText(slice.value), x: label.pose.x + label.pose.width + grid.gap, y: mid,
        datum: { edit: 'value', slice: i },
      }));
    }
  });
  return marks;
}

/** The legend's cell at full size: its swatch, then its label, and with `showData` its value, each as measured. */
function legendEntry(data: PieData, theme: PlotTheme, measure: PlotMeasure): { column: number; row: number } {
  return legendEntryFor(data.slices.map((s) => {
    const label = measure(s.label, theme.font);
    if (!data.showData) return label;
    const value = measure(pieValueText(s.value), theme.font);
    return { width: label.width + GAP + value.width, height: Math.max(label.height, value.height) };
  }), SWATCH, GAP);
}

/** Lays out a pie in a box of `size`: its title, a slice per value with its share written on it where it fits, and
 *  a legend at the right. */
export function compilePie(
  data: PieData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure,
): { marks: PlotMark[]; layout: PieLayout } {
  const { marks, top } = chartTitle(data.title, size.width, theme, measure);
  const height = Math.max(0, size.height - PAD - top);
  const grid = legendGridFor(
    data.slices.length, { ...legendEntry(data, theme, measure), gap: GAP },
    { width: legendShare(size.width, LEGEND_GAP), height },
  );
  const legend = grid.width;
  const right = size.width - PAD - (legend > 0 ? legend + LEGEND_GAP : 0);
  const area = { width: Math.max(0, right - PAD), height };
  const center = { x: PAD + area.width / 2, y: top + area.height / 2 };
  const radius = Math.min(area.width, area.height) / 2;
  const shares = pieShares(data);
  const angles = anglesOf(shares);
  data.slices.forEach((_, i) => {
    const { start, end } = angles[i]!;
    if (end <= start || radius < 1) return;
    marks.push(arcMark({ key: `slice:${i}`, center, innerRadius: 0, outerRadius: radius, startAngle: start, endAngle: end, color: seriesColor(theme, i), datum: { slice: i } }));
    const text = piePercent(shares[i]!, 1);
    const mid = (start + end) / 2;
    const r = radius * LABEL_RADIUS;
    const label = textMark({
      key: `percent:${i}`, text, x: center.x + r * Math.sin(mid), y: center.y - r * Math.cos(mid), font: theme.font, color: theme.text, measure,
      datum: { slice: i },
    });
    if (boxInSlice(label.pose, center, radius, start, end)) marks.push(label);
  });
  appendMarks(marks, legendMarks(data, grid, right + (legend > 0 ? LEGEND_GAP : 0), center.y, theme, measure));
  return { marks, layout: { center, radius, angles } };
}

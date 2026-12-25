/** A radar compiled to its scales and marks. */
import type { PlotHold } from '../hold';
import { lerp } from '@weasel-js/geom';
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { legendCellAt, legendEntryFor, legendGridFor, legendShare } from '../legendGrid';
import { circleArea, clipPolygon, clipPolyline, type ConvexArea } from '../marks/clip';
import { pointMark } from '../marks/boxes';
import { areaMark, lineMark, ruleMark } from '../marks/paths';
import { textMark } from '../marks/text';
import type { PlotMark, PlotPoint } from '../marks/types';
import { scaledText, type PlotMeasure } from '../measure';
import { polarScale, type PolarScale } from '@weasel-js/scale';
import { seriesColor, type PlotTheme } from '../theme';
import type { RadarData } from './types';
import { appendMarks } from '../marks/append';

/** Where a radar's parts landed: the scale its spokes are drawn on. */
export interface RadarLayout {
  scale: PolarScale;
}

const GAP = 6;
const SWATCH = 10;
const RING_STEPS = 72;

/** The most rings a radar draws: 20 on a 150 px radius sits them 7.5 px apart, about as close as they stay apart to the eye. */
export const RADAR_MAX_RINGS = 20;

/** How many rings `data` draws: its `ticks`, held to 1 to {@link RADAR_MAX_RINGS}, else 5. */
const radarRings = (data: RadarData): number => {
  const n = Math.floor(data.ticks ?? 5);
  return Number.isNaN(n) ? 5 : Math.min(RADAR_MAX_RINGS, Math.max(1, n));
};

/** The value range a radar spans: its own ends, else 0 out to its largest value. A missing `max` fits the largest value;
 *  a missing `min` under a `max` at or below 0 fits the smallest value below it, else lies a unit inside. Two equal set
 *  ends, from a file or a host, keep the rim and put the center a unit inside. */
export function radarDomain(data: RadarData): [number, number] {
  let min = data.min ?? 0;
  if (data.min === undefined && data.max !== undefined && data.max <= 0) {
    min = data.max;
    for (const c of data.curves) for (const v of c.values) if (Number.isFinite(v) && v < min) min = v;
    if (min === data.max) min = data.max - 1;
  }
  let max = data.max ?? min;
  if (data.max === undefined) for (const c of data.curves) for (const v of c.values) if (Number.isFinite(v) && v > max) max = v;
  if (max !== min) return [min, max];
  // Equal explicit ends keep the rim asked for and widen inward.
  return data.min !== undefined && data.max !== undefined ? [max - 1, max] : [min, min + 1];
}

const labelOf = (item: { id: string; label?: string }): string => item.label ?? item.id;

/** The legend down the right edge from `top`, above `bottom` and within its share of `width`, and how wide it is. */
function legend(data: RadarData, top: number, bottom: number, width: number, theme: PlotTheme, measure: PlotMeasure): { marks: PlotMark[]; width: number } {
  if (data.showLegend === false || data.curves.length === 0) return { marks: [], width: 0 };
  const sizes = data.curves.map((c) => measure(labelOf(c), theme.font));
  const grid = legendGridFor(data.curves.length, { ...legendEntryFor(sizes, SWATCH, GAP), gap: GAP }, { width: legendShare(width, GAP), height: bottom - top });
  if (grid.columns === 0) return { marks: [], width: 0 };
  const text = scaledText(theme.font, measure, grid.scale);
  const swatch = SWATCH * grid.scale;
  const x = width - PAD - grid.width;
  const marks: PlotMark[] = [];
  data.curves.forEach((c, i) => {
    const cell = legendCellAt(grid, i);
    const at = x + cell.x;
    const y = top + cell.y + grid.row / 2;
    const color = seriesColor(theme, i);
    marks.push(pointMark({ key: `legend:${i}:swatch`, x: at + swatch / 2, y, radius: swatch / 2, color, datum: { curve: i } }));
    marks.push(textMark({
      key: `legend:${i}:label`, text: labelOf(c), x: at + swatch + grid.gap, y, anchor: 'start', ...text, color: theme.text,
      datum: { edit: 'curve', curve: i },
    }));
  });
  return { marks, width: grid.width + GAP };
}

/** Which side of its anchor an axis label at `angle` grows toward, so it reads outward from the rim. */
function labelPlacement(angle: number): { anchor: 'start' | 'middle' | 'end'; baseline: 'top' | 'middle' | 'bottom' } {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  return {
    anchor: s > 0.1 ? 'start' : s < -0.1 ? 'end' : 'middle',
    baseline: c > 0.1 ? 'bottom' : c < -0.1 ? 'top' : 'middle',
  };
}

/** Whether `data`'s rings, and so its rim, are polygons through the spokes rather than circles. */
const polygonal = (data: RadarData): boolean => data.graticule === 'polygon' && data.axes.length >= 3;

/** How far past the drawn rim the clip stands, as a share of the radius, so a value at the rim survives rounding. */
const RIM_SLACK = 1e-7;

/** The rim the graticule draws, as the convex area a curve is cut to: the outer polygon through the spokes, or the
 *  circle. Either stands a hair outside the drawn rim, so a curve whose values all sit at the rim keeps its outline whole. */
function rimArea(data: RadarData, scale: PolarScale): ConvexArea {
  const { center } = scale;
  if (!polygonal(data)) return circleArea(center, scale.radius[1] * (1 + RIM_SLACK));
  return data.axes.map((_, i) => {
    const p = scale.point(i, scale.domain[1]);
    return { x: center.x + (p.x - center.x) * (1 + RIM_SLACK), y: center.y + (p.y - center.y) * (1 + RIM_SLACK) };
  });
}

/** The rings at each tick, the spokes, and the axis labels beyond the rim. */
function graticule(data: RadarData, scale: PolarScale, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  const n = data.axes.length;
  const rings = radarRings(data);
  const [d0, d1] = scale.domain;
  const { center } = scale;
  const marks: PlotMark[] = [];
  for (let k = 1; k <= rings; k++) {
    const v = lerp(d0, d1, k / rings);
    const r = scale.radiusAt(v);
    const points: PlotPoint[] = polygonal(data)
      ? Array.from({ length: n + 1 }, (_, i) => scale.point(i % n, v))
      : Array.from({ length: RING_STEPS + 1 }, (_, j) => {
        const a = (2 * Math.PI * j) / RING_STEPS;
        return { x: center.x + r * Math.sin(a), y: center.y - r * Math.cos(a) };
      });
    marks.push(lineMark({ key: `grid:ring:${k}`, points, color: theme.grid, width: 1 }));
  }
  data.axes.forEach((axis, i) => {
    marks.push(ruleMark({ key: `grid:spoke:${i}`, from: scale.point(i, d0), to: scale.point(i, d1), color: theme.axis }));
    const a = scale.angle(i);
    const r = scale.radius[1] + GAP;
    marks.push(textMark({
      key: `axis:${i}:label`, text: labelOf(axis), x: center.x + r * Math.sin(a), y: center.y - r * Math.cos(a),
      ...labelPlacement(a), font: theme.font, color: theme.text, measure, datum: { edit: 'axis', axis: i },
    }));
  });
  return marks;
}

/** Each curve's filled polygon, its outline, and a point on each of its values. A point past the rim is not drawn,
 *  unless the chart is `held` from a drag's press and its rim is fitted (no `max`): there it is drawn on the rim, so the
 *  dragged point stays under the pointer's reach until the commit refits the rim to it. */
function curveMarks(data: RadarData, scale: PolarScale, theme: PlotTheme, held: boolean): PlotMark[] {
  const marks: PlotMark[] = [];
  const [d0, d1] = scale.domain;
  // A value short of the center's sits at the center, as a drag holds it there. Past the rim, data is cut to it here,
  // so no renderer or export draws past it.
  const inner = (v: number) => (d0 <= d1 ? Math.max(d0, v) : Math.min(d0, v));
  const inside = (v: number) => (d0 <= d1 ? v <= d1 : v >= d1);
  const onRim = held && data.max === undefined;
  const rim = rimArea(data, scale);
  // A radius a value far past the rim overflows is held finite, still along its spoke.
  const spokePoint = (i: number, v: number) => {
    const r = Math.min(1e300, scale.radiusAt(v));
    const a = scale.angle(i);
    return { x: scale.center.x + r * Math.sin(a), y: scale.center.y - r * Math.cos(a) };
  };
  data.curves.forEach((curve, c) => {
    const color = seriesColor(theme, c);
    const placed = data.axes.flatMap((_, i) => {
      const v = curve.values[i];
      return v !== undefined && Number.isFinite(v) ? [{ i, v: inner(v), at: spokePoint(i, inner(v)) }] : [];
    });
    if (placed.length === 0) return;
    const ring = placed.map((p) => p.at);
    const fill = clipPolygon(rim, ring);
    if (fill.length > 0) marks.push(areaMark({ key: `curve:${c}`, top: fill, color, datum: { curve: c } }));
    clipPolyline(rim, [...ring, ring[0]!]).forEach((run, k) => {
      marks.push(lineMark({ key: k === 0 ? `curve:${c}:outline` : `curve:${c}:outline:${k}`, points: run, color, datum: { curve: c } }));
    });
    for (const { i, v, at } of placed) {
      const shown = inside(v) ? at : onRim ? spokePoint(i, d1) : null;
      if (shown !== null) marks.push(pointMark({ key: `point:${c}:${i}`, ...shown, radius: 3.5, color, datum: { curve: c, axis: i } }));
    }
  });
  return marks;
}

/** Where a label's box lies from its anchor, as [low, high] along each axis, by how it is placed. */
function labelSpan(size: { width: number; height: number }, angle: number): { x: [number, number]; y: [number, number] } {
  const { anchor, baseline } = labelPlacement(angle);
  const { width: w, height: h } = size;
  return {
    x: anchor === 'start' ? [0, w] : anchor === 'end' ? [-w, 0] : [-w / 2, w / 2],
    y: baseline === 'top' ? [0, h] : baseline === 'bottom' ? [-h, 0] : [-h / 2, h / 2],
  };
}

/**
 * The largest radius at which the rim and every axis label stay inside a box of half-extents `half` about the center.
 * A label's anchor stands at radius + GAP along its angle, and its box grows from there as {@link labelPlacement}
 * says, so each side the label grows toward bounds the radius by itself. A side a label overflows even at radius 0
 * (a centered label wider than the box) is not one the radius can fix, so it bounds nothing. At least 1.
 */
function outerRadius(labels: readonly { width: number; height: number }[], angleOf: (i: number) => number, half: { x: number; y: number }): number {
  let r = Math.min(half.x, half.y);
  // The bound `a * (R + GAP) + b <= c` puts on R, where a larger R pushes the label's edge out (a > 0).
  const bound = (a: number, b: number, c: number) => {
    if (a <= 0 || a * GAP + b > c) return;
    r = Math.min(r, (c - b) / a - GAP);
  };
  labels.forEach((size, i) => {
    const a = angleOf(i);
    const s = Math.sin(a);
    const c = Math.cos(a);
    const span = labelSpan(size, a);
    bound(s, span.x[1], half.x); // right edge
    bound(-s, -span.x[0], half.x); // left edge
    bound(c, -span.y[0], half.y); // top edge: the label rises as cos grows
    bound(-c, span.y[1], half.y); // bottom edge
  });
  return Math.max(1, r);
}

/** Lays out a radar in a box of `size`: its title, graticule, axis labels, curves and legend; its radius over `hold`'s
 *  domain where given. */
export function compileRadar(
  data: RadarData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure, hold?: PlotHold,
): { marks: PlotMark[]; layout: RadarLayout } {
  const { marks, top } = chartTitle(data.title, size.width, theme, measure);
  const key = legend(data, top, size.height - PAD, size.width, theme, measure);
  const labels = data.axes.map((a) => measure(labelOf(a), theme.font));
  const box = { x: PAD, y: top, width: size.width - 2 * PAD - key.width, height: size.height - PAD - top };
  const placing = { center: { x: box.x + box.width / 2, y: box.y + box.height / 2 }, axes: data.axes.length };
  const angles = polarScale({ ...placing, radius: [0, 1], domain: [0, 1] });
  const outer = outerRadius(labels, (i) => angles.angle(i), { x: box.width / 2, y: box.height / 2 });
  const scale = polarScale({
    ...placing, radius: [0, outer], domain: hold?.domain === undefined ? radarDomain(data) : [hold.domain[0], hold.domain[1]],
  });
  appendMarks(marks, graticule(data, scale, theme, measure), curveMarks(data, scale, theme, hold?.domain !== undefined), key.marks);
  return { marks, layout: { scale } };
}

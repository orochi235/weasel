import { lerp } from '@weasel-js/geom';

/**
 * Coordinate transforms (model ↔ plot) for Plot2D. Pure / deterministic —
 * no DOM, no React, no state.
 *
 * Model space: caller-defined xRange × yRange. Y axis goes UP.
 * Plot space: 0..width × 0..height in CSS pixels. Y axis goes DOWN (SVG).
 */

export interface Point {
  x: number;
  y: number;
}

/**
 * The caller-defined extent of model space, the coordinate system a plot's
 * data lives in.
 */
export interface ModelRange {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

/** The plot's drawing area in CSS pixels. */
export interface PlotSize {
  width: number;
  height: number;
}

/** How far `v` lies from `lo` to `hi`, as a fraction. A range with no span, as constant data's extent gives, puts
 *  every value at its middle. */
function fractionOf(v: number, lo: number, hi: number): number {
  return hi === lo ? 0.5 : (v - lo) / (hi - lo);
}

/**
 * Maps a model-space point into plot space, flipping the y axis so model y
 * grows upward while SVG y grows downward.
 */
export function modelToPlot(p: Point, m: ModelRange, plot: PlotSize): Point {
  const xFrac = fractionOf(p.x, m.xMin, m.xMax);
  const yFrac = fractionOf(p.y, m.yMin, m.yMax);
  return {
    x: xFrac * plot.width,
    // Invert y so model y=0 sits at plot bottom (SVG y grows downward).
    y: (1 - yFrac) * plot.height,
  };
}

/** The inverse of {@link modelToPlot}. */
export function plotToModel(p: Point, m: ModelRange, plot: PlotSize): Point {
  const xFrac = p.x / plot.width;
  const yFrac = 1 - p.y / plot.height;
  return {
    x: lerp(m.xMin, m.xMax, xFrac),
    y: lerp(m.yMin, m.yMax, yFrac),
  };
}

/** A client point in plot space, given the plot's drawn `rect`. CSS can size the svg unlike `plot`; its viewBox then
 *  scales uniformly to fit and centers, as `preserveAspectRatio`'s default does. A rect with no size, or none, maps
 *  unscaled from its origin. */
export function clientToPlotPoint(
  e: { clientX: number; clientY: number },
  rect: { left: number; top: number; width: number; height: number } | undefined,
  plot: PlotSize,
): Point {
  const left = rect?.left ?? 0;
  const top = rect?.top ?? 0;
  if (!rect || !(rect.width > 0) || !(rect.height > 0)) return { x: e.clientX - left, y: e.clientY - top };
  const k = Math.min(rect.width / plot.width, rect.height / plot.height);
  const ox = (rect.width - plot.width * k) / 2;
  const oy = (rect.height - plot.height * k) / 2;
  return { x: (e.clientX - left - ox) / k, y: (e.clientY - top - oy) / k };
}

import { useMemo, useState } from 'react';
import { lineShape, trackRun, type TrackRun, type TrackShape } from '@weasel-js/geom';
import { rowRun } from '../Along/rowRun';
import { curvedGeometry, lineGeometry, type SliderGeometry } from './sliderGeometry';
import { fractionToPosition } from './stops';
import type { TrackCtx } from './types';
import type { BoxSize } from './useBoxes';

/** What picks a slider's geometry: the shape it lies along, how its thumbs fit the ends, and the elements it measures. */
export interface SliderGeometryArgs {
  shape: TrackShape | undefined;
  thumbFit: 'inside' | 'overhang';
  /** A thumb's untransformed width in px, as `--rp-thumb-size` sets it. */
  thumbLength: number;
  /** The inline direction it reads in: values run from the right end under `'rtl'`. */
  direction: 'ltr' | 'rtl';
  rail: () => HTMLElement | null;
  /** On a line, an SVG drawn across the rail: what pointers are measured through. */
  railFrame: () => SVGGraphicsElement | null;
  /** On a curve, the band's face: what pointers are measured through. */
  band: () => SVGGraphicsElement | null;
  /** Whether stop ticks are drawn across the track. */
  ticked: boolean;
}

/** The slider's geometry, one identity per shape, fit, thumb length and whether ticks are drawn, and along a shape the value span it runs over:
 *  from the shape's own start, as a row along it reads, or from its end under `'rtl'`. */
export function useSliderGeometry(args: SliderGeometryArgs): { geometry: SliderGeometry; run: TrackRun | null } {
  const { shape, thumbFit, thumbLength, direction, ticked } = args;
  const [els] = useState(() => ({ rail: args.rail, railFrame: args.railFrame, band: args.band }));
  const line = useMemo(() => lineGeometry(els.rail, els.railFrame, direction), [els, direction]);
  const run = useMemo(() => {
    if (!shape) return null;
    if (thumbFit === 'overhang') return rowRun(shape, direction);
    // Capped at the middle, so a shape shorter than a thumb collapses there instead of inverting.
    const i = Math.min(0.5, thumbLength / 2 / shape.length);
    return rowRun(shape, direction, { from: i, to: 1 - i });
  }, [shape, thumbFit, thumbLength, direction]);
  const geometry = useMemo(() => (run ? curvedGeometry(run, els.band, ticked) : line), [run, els, line, ticked]);
  return { geometry, run };
}

/** What a track painter is handed. With no shape the span runs along the rail, centered in the painted layer, from its
 *  right end under `'rtl'`. */
export function trackCtxOf(run: TrackRun | null, track: BoxSize | undefined, layer: BoxSize | undefined, rail: BoxSize | undefined, valueToFraction: (v: number) => number, direction: 'ltr' | 'rtl' = 'ltr'): TrackCtx {
  if (run) return { shape: run, trackWidth: run.length, valueToFraction, fractionToPosition, along: true };
  const w = layer?.width ?? 0;
  const h = layer?.height ?? 0;
  const railW = rail?.width ?? 0;
  const i = (w - railW) / 2;
  const shape = trackRun(lineShape({ x: i, y: h / 2 }, { x: i + railW, y: h / 2 }), 0, 1, { direction });
  const position = direction === 'rtl' ? (f: number) => fractionToPosition(1 - f) : fractionToPosition;
  return { shape, trackWidth: track?.width ?? 0, valueToFraction, fractionToPosition: position, along: false };
}

import type { CSSProperties } from 'react';
import { boxPoint } from '../Along/boxPoint';
import { placeOnRun } from '../Along/placeOnRun';
import { lineShape, trackRun, type Point, type TrackRun } from '@weasel-js/geom';
import { layoutBox } from './useBoxes';

/** Where a client point falls on a slider's value span. */
export interface SliderMeasure {
  /** 0..1 along the value span in reading order. */
  g: number;
  /** The same, unclamped past the ends (a line extends straight, an arc by angle): what shift-drag differences. */
  gRaw: number;
  /** Distance from the point to its nearest spot on the span, in px. */
  distance: number;
  /** Distance off the span along its normal, in px. */
  across: number;
  /** The span's length in px: what the stop-snap distance is divided by. */
  length: number;
  /** The band's thickness in px. */
  thickness: number;
  /** How far the slider reaches across its span in px: the band or the stop ticks over it, whichever is thicker.
   *  What a drag has to clear to drop a thumb. */
  reach: number;
}

/** What a slider's pointers and parts ask of the shape it lies along. */
export interface SliderGeometry {
  readonly curved: boolean;
  /** The value span's end meets its start, fractions 0 and 1 one point: a whole ring. False for a line or a stretch. */
  readonly closed: boolean;
  /** The inline direction values run in: from the right end under `'rtl'`. */
  readonly direction: 'ltr' | 'rtl';
  /** The style that puts a part at `g` along the span. */
  place(g: number): CSSProperties;
  /** Null before the slider is mounted. On a closed curve `gRaw` is the turn nearest `about`, by default the middle. */
  measure(clientX: number, clientY: number, about?: number): SliderMeasure | null;
  /** How far fraction `to` lies past `from` along the span, signed: the short way round on a closed one. */
  toward(from: number, to: number): number;
}

/** How far fraction `to` lies past `from`, signed, the short way round where the span is `closed`. */
export function towardOn(closed: boolean, from: number, to: number): number {
  const d = to - from;
  return closed ? d - Math.round(d) : d;
}

const OPEN = { open: true };

/** Reaches off the centerline past which a drag drops a thumb. */
export const DROP_OFF = 1.5;

/** A straight geometry along the rail's centerline, in the rail's own px, its values running from the right end under
 *  `'rtl'`. A pointer is mapped through the screen matrix of `frame`, an SVG drawn across the rail, so a rotated ancestor
 *  maps it back. */
export function lineGeometry(rail: () => HTMLElement | null, frame: () => SVGGraphicsElement | null, direction: 'ltr' | 'rtl' = 'ltr'): SliderGeometry {
  return {
    curved: false,
    closed: false,
    direction,
    toward: (from, to) => to - from,
    place: (g) => ({ left: `${(direction === 'rtl' ? 1 - g : g) * 100}%` }),
    measure: (clientX, clientY) => {
      const el = rail();
      if (!el) return null;
      // Without a screen matrix (jsdom) the rail's client rect is the frame, as it is for any untransformed rail.
      const f = frame();
      const matrixed = f?.getScreenCTM?.() ? f : null;
      const p = boxPoint(matrixed ?? el, clientX, clientY);
      if (!p) return null;
      const { width, height } = matrixed ? layoutBox(el) : el.getBoundingClientRect();
      const run = trackRun(lineShape({ x: 0, y: height / 2 }, { x: width, y: height / 2 }), 0, 1, { direction });
      const { f: g, distance: dist } = run.nearest(p);
      return { g, gRaw: run.nearest(p, OPEN).f, distance: dist, across: acrossAt(run, g, p), length: width, thickness: height, reach: height };
    },
  };
}

/** How far `p` lies off `run` along its normal at `g`. */
function acrossAt(run: TrackRun, g: number, p: Point): number {
  const { point, normal } = run.at(g);
  return Math.abs((p.x - point.x) * normal.x + (p.y - point.y) * normal.y);
}

/** Where no stylesheet applies, the stop tick length `Slider.module.css` defaults to, and its band: half of it. */
const UNSTYLED_TICK = 14;
const UNSTYLED_THICKNESS = UNSTYLED_TICK / 2;

/** A px custom property on `style`, or null where it is unset or not in px. */
export function pxProperty(style: CSSStyleDeclaration, name: string): number | null {
  const value = style.getPropertyValue(name).trim();
  return /^[\d.]+px$/.test(value) ? Number.parseFloat(value) : null;
}

/** A band's thickness: the face's stroke width, whatever its size, where the stylesheet applies (it sets `--rp-band` on
 *  the curved root, which the face inherits). A px track height is read straight off the custom property, the
 *  `trackHeight` prop's ahead of a caller's, so it is right where no stylesheet applies; there the face's stroke width
 *  is the initial 1px or nothing at all. */
export function thicknessOf(band: SVGElement | null): number {
  if (!band) return UNSTYLED_THICKNESS;
  const style = getComputedStyle(band);
  const own = style.getPropertyValue('--_rp-track-height').trim() !== '';
  const height = pxProperty(style, own ? '--_rp-track-height' : '--rp-track-height');
  if (height !== null) return height;
  if (style.getPropertyValue('--rp-band').trim() === '') return UNSTYLED_THICKNESS;
  const w = Number.parseFloat(style.strokeWidth);
  return Number.isFinite(w) ? w : UNSTYLED_THICKNESS;
}

/** A stop tick's length as the stylesheet draws it, in px whatever unit `--rp-tick-length` is given in: the computed
 *  height of one of the ticks on the root `band` is drawn in. Where none is laid out, a px `--rp-tick-length`, or null. */
function tickLengthOf(band: SVGElement): number | null {
  const tick = band.ownerSVGElement?.parentElement?.querySelector(':scope > [data-slider-ticks] > [data-slider-tick]');
  const drawn = tick ? getComputedStyle(tick).height.trim() : '';
  if (/^[\d.]+px$/.test(drawn)) return Number.parseFloat(drawn);
  return pxProperty(getComputedStyle(band), '--rp-tick-length');
}

/** What a curved slider reaches across its run: its band, or its stop ticks where they are longer. */
function reachOf(band: SVGElement | null, thickness: number): number {
  return Math.max(thickness, (band && tickLengthOf(band)) ?? UNSTYLED_TICK);
}

/** A geometry along `run`, in the coordinates of the box `band` is drawn across: parts are tipped to the run, pointers
 *  projected onto it. `ticked` says whether stop ticks are drawn over the band, for what a drag has to clear. */
export function curvedGeometry(run: TrackRun, band: () => SVGGraphicsElement | null, ticked = true): SliderGeometry {
  return {
    curved: true,
    closed: run.closed,
    direction: run.direction,
    toward: (from, to) => towardOn(run.closed, from, to),
    place: (g) => placeOnRun(run, g),
    measure: (clientX, clientY, about) => {
      const el = band();
      if (!el) return null;
      const p = boxPoint(el, clientX, clientY);
      if (!p) return null;
      const { f: g, distance: dist } = run.nearest(p);
      const thickness = thicknessOf(el);
      return { g, gRaw: run.nearest(p, { open: true, about }).f, distance: dist, across: acrossAt(run, g, p), length: run.length, thickness, reach: ticked ? reachOf(el, thickness) : thickness };
    },
  };
}

/**
 * Uniform scaling of the lengths a node holds in its data instead of its
 * geometry: stroke width, dashes, and head sizes, font size, and letter spacing. A scale
 * applied to coordinates alone (a baked transform, a fit-to-viewport import)
 * leaves these at source size unless they are taken through it too.
 *
 * A `{ px }` length is pinned to the screen and never scaled.
 */
import type { PathEffect } from '@weasel-js/core';
import {
  scaledDash, scaleVertexWidth, type MarkerDrawing, type MarkerRef, type ScreenLength, type Stroke, type VertexWidth,
} from '@weasel-js/paint';
import type { MarkerPaint } from '@weasel-js/stroke';
import type { StyledRun, TextStyle } from '@weasel-js/text';
import { placedPaintThrough } from '@weasel-js/renderer';
import { DEFAULT_BEND_TOLERANCE } from '@weasel-js/geom';
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { resolveTextStyle } from '@weasel-js/text';
import { carryUserScale } from './userScale';

export function scaleLength(v: ScreenLength, scale: number): ScreenLength {
  return typeof v === 'number' ? v * scale : v;
}

interface StrokeMetrics {
  width?: ScreenLength;
  dash?: number[];
  dashOffset?: number;
  vertexWidths?: VertexWidth[];
  markerStart?: MarkerRef;
  markerMid?: MarkerRef;
  markerEnd?: MarkerRef;
  trim?: Stroke['trim'];
}

type TrimEdge = NonNullable<Stroke['trim']>['start'];

/** `trim` with each edge stated as a length scaled; a fraction, an anchor or a subpath follows the path by itself. */
function scaledTrim(trim: NonNullable<Stroke['trim']>, scale: number): NonNullable<Stroke['trim']> {
  const edge = (at: TrimEdge): TrimEdge => (typeof at === 'object' && 'length' in at ? { length: at.length * scale } : at);
  return {
    ...trim,
    ...(trim.start !== undefined ? { start: edge(trim.start) } : {}),
    ...(trim.end !== undefined ? { end: edge(trim.end) } : {}),
  };
}

/** `drawing` with its own gradients and patterns, which a head's size leaves in place, scaled with the head. */
function scaledDrawing(drawing: MarkerDrawing, scale: number): MarkerDrawing {
  const through = (paint: MarkerPaint | undefined): MarkerPaint | undefined =>
    (typeof paint === 'object' ? placedPaintThrough(paint, [scale, 0, 0, scale, 0, 0], { scale }) : paint);
  const fill = through(drawing.fill);
  const ring = through(drawing.outline?.paint);
  if (fill === drawing.fill && ring === drawing.outline?.paint) return drawing;
  return { ...drawing, ...(fill ? { fill } : {}), ...(ring ? { outline: { ...drawing.outline!, paint: ring } } : {}) };
}

/** The heads that scale with the stroke: one sized by a world length, and the paint a head's drawing carries. An
 *  unsized head's own size follows the width by itself. */
function scaledHeads(stroke: StrokeMetrics, scale: number): Pick<StrokeMetrics, 'markerStart' | 'markerMid' | 'markerEnd'> {
  const out: Pick<StrokeMetrics, 'markerStart' | 'markerMid' | 'markerEnd'> = {};
  for (const role of ['markerStart', 'markerMid', 'markerEnd'] as const) {
    const ref = stroke[role];
    if (typeof ref !== 'object' || typeof (ref.size ?? stroke.width) === 'object') continue;
    const { size, drawing } = ref;
    out[role] = {
      ...ref,
      ...(typeof size === 'number' ? { size: size * scale } : {}),
      ...(drawing ? { drawing: scaledDrawing(drawing, scale) } : {}),
    };
  }
  return out;
}

/** `T` with every length {@link scaleStroke} scales widened to its type in a stroke, since a scale leaves no literal value
 *  standing. Each stays optional, or takes `undefined`, only where `T` let it. */
type ScaledStroke<T> = {
  [K in keyof T]: K extends keyof StrokeMetrics ? NonNullable<StrokeMetrics[K]> | Extract<T[K], undefined> : T[K];
};

export function scaleStroke<T extends StrokeMetrics>(stroke: T, scale: number): ScaledStroke<T> {
  // A screen-pinned width takes its dashes with it.
  const { width, vertexWidths, trim } = stroke;
  // Unscaled, every length holds the value `T` gave it.
  if (scale === 1) return stroke as ScaledStroke<T>;
  // Per-vertex widths, sized heads, and trim lengths are world units on any stroke, a `{ px }` one included.
  const scaledVertices = {
    ...(vertexWidths ? { vertexWidths: vertexWidths.map((n) => scaleVertexWidth(n, scale)) } : {}),
    ...(trim ? { trim: scaledTrim(trim, scale) } : {}),
    ...scaledHeads(stroke, scale),
  };
  // A spread of a generic `T` is not something the compiler maps; each replaces only fields `ScaledStroke` widens.
  if (typeof width === 'object') return carryUserScale(stroke, { ...stroke, ...scaledVertices } as ScaledStroke<T>, scale);
  // An absent width is 1, which the scale moves like any other.
  const out = { ...stroke, ...scaledVertices, width: (width ?? 1) * scale };
  return carryUserScale(stroke, scaledDash(out, scale) as ScaledStroke<T>, scale);
}

/** Whether `stroke` holds a length in world units, which {@link scaleStroke} would scale. */
export const holdsWorldLength = (stroke: StrokeMetrics): boolean =>
  typeof stroke.width !== 'object' || !deepEqual(scaleStroke(stroke, 2), stroke);

export function scaleRuns(runs: readonly StyledRun[], scale: number): StyledRun[] {
  return runs.map((r) => {
    const out = { ...r };
    // `fontScale` and `baselineShift` are relative to the node's size and ride it.
    if (out.fontSize !== undefined) out.fontSize = scaleLength(out.fontSize, scale);
    if (out.letterSpacing !== undefined) out.letterSpacing = scaleLength(out.letterSpacing, scale);
    if (out.stroke) out.stroke = scaleStroke(out.stroke, scale);
    return out;
  });
}

/** `style` with its size stated, since an absent one means the unscaled default. */
export function scaleTextStyle(style: TextStyle | undefined, scale: number): TextStyle {
  const out: TextStyle = { ...style };
  out.fontSize = scaleLength(out.fontSize ?? resolveTextStyle(out).fontSize, scale);
  if (out.letterSpacing !== undefined) out.letterSpacing = scaleLength(out.letterSpacing, scale);
  return out;
}

// Keyed by every kind, so a kind added to `PathEffect` fails to compile until its lengths are listed here.
/** The fields of each kind of path effect that are world lengths. */
const EFFECT_LENGTHS: { readonly [K in PathEffect['kind']]: readonly (keyof Extract<PathEffect, { kind: K }>)[] } = {
  roughen: ['size'], zigzag: ['size'], puckerBloat: [], bendAlong: ['tolerance'], repeatAlong: ['spacing', 'offset'],
  textAlong: ['shift'], tween: ['distance'],
};

/** `effect` deriving from sources `scale` times the size what it derived before, `scale` times the size. */
export function scalePathEffect(effect: PathEffect, scale: number): PathEffect {
  if (scale === 1) return effect;
  // An absent bend tolerance is a world length too, which the scale moves like a stated one.
  const stated = effect.kind === 'bendAlong' ? { ...effect, tolerance: effect.tolerance ?? DEFAULT_BEND_TOLERANCE } : effect;
  const out: Record<string, unknown> = { ...stated };
  for (const name of getOwn(EFFECT_LENGTHS, effect.kind) ?? []) {
    const length = getOwn(out, name);
    if (typeof length === 'number') setOwn(out, name, length * scale);
  }
  return out as unknown as PathEffect;
}

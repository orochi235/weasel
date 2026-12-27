/**
 * Scale the opacity of what a node paints: how an element or group `opacity` reaches
 * leaves whose data has no opacity of its own. Where a fill and a stroke
 * overlap this is not SVG's group compositing, which flattens first.
 */
import type { MarkerDrawing, MarkerPaint, MarkerRef, Paint, Stroke } from '@weasel-js/core';
import type { StyledRun } from '@weasel-js/text';
import type { SvgKitLeafData } from '../export/fromKit';

/** A fade's strengths: on the node's fill and stroke, on each run's, and on the whole element, which is all that
 *  reaches an image, a background, a border, a shadow, and what a marker paints in a paint of its own. */
export interface FadeStrength {
  readonly fill: number;
  readonly stroke: number;
  readonly whole: number;
  /** Beside the data's runs. Absent, each takes `whole`. */
  readonly runs?: readonly (readonly [fill: number, stroke: number])[];
}

const isObject = (v: unknown): v is object => typeof v === 'object' && v !== null;

const paintTo = (paint: Paint, base: Paint | undefined, k: number): Paint => ({ ...paint, opacity: (base?.opacity ?? 1) * k });

/** `held` with its paint at `k` times the opacity `base`'s has. */
function holderTo<T extends { paint?: Paint }>(held: T, base: unknown, k: number): T {
  return held.paint ? { ...held, paint: paintTo(held.paint, (base as T | null | undefined)?.paint, k) } : held;
}

/** A marker paint that is its own. The line's already carries the line's fade. */
const ownPaint = (paint: MarkerPaint | undefined): Paint | undefined => (isObject(paint) ? paint : undefined);

const drawingOf = (ref: MarkerRef | undefined): MarkerDrawing | undefined => (typeof ref === 'object' ? ref.drawing : undefined);

function markerTo(ref: MarkerRef, base: MarkerRef | undefined, k: number): MarkerRef {
  const drawing = drawingOf(ref);
  const from = drawingOf(base);
  const fill = ownPaint(drawing?.fill);
  const outline = ownPaint(drawing?.outline?.paint);
  if (typeof ref !== 'object' || !drawing || (!fill && !outline)) return ref;
  return { ...ref, drawing: {
    ...drawing,
    ...(fill ? { fill: paintTo(fill, ownPaint(from?.fill), k) } : {}),
    ...(outline ? { outline: { ...drawing.outline!, paint: paintTo(outline, ownPaint(from?.outline?.paint), k) } } : {}),
  } };
}

/** `stroke` with its line at `line` times the opacity `base`'s has, and its markers' own paints at `whole` times theirs. */
function strokeTo(stroke: Stroke, base: unknown, line: number, whole: number): Stroke {
  const from = isObject(base) ? base as Stroke : undefined;
  const out = { ...holderTo(stroke, from, line) };
  for (const role of ['markerStart', 'markerMid', 'markerEnd'] as const) {
    const ref = out[role];
    if (ref !== undefined) out[role] = markerTo(ref, from?.[role], whole);
  }
  return out;
}

function runTo(run: StyledRun, base: StyledRun | undefined, fill: number, stroke: number, whole: number): StyledRun {
  return {
    ...run,
    ...(run.fill ? { fill: holderTo(run.fill, base?.fill, fill) } : {}),
    ...(run.stroke ? { stroke: strokeTo(run.stroke, base?.stroke, stroke, whole) } : {}),
  };
}

/** `data` with everything it paints at `strength` times the opacity it has in `unfaded`: the one list of what an
 *  opacity reaches. */
export function fadeData<T extends SvgKitLeafData>(data: T, unfaded: SvgKitLeafData, strength: FadeStrength): T {
  const { fill, stroke, whole, runs } = strength;
  const out: T = { ...data };
  if (isObject(data.fill)) out.fill = holderTo(data.fill, unfaded.fill, fill);
  if (isObject(data.stroke)) out.stroke = strokeTo(data.stroke, unfaded.stroke, stroke, whole);
  if (data.runs) {
    out.runs = data.runs.map((r, i) => runTo(r, unfaded.runs?.[i], runs?.[i]?.[0] ?? whole, runs?.[i]?.[1] ?? whole, whole));
  }
  if (data.image) out.image = { ...data.image, opacity: (unfaded.image?.opacity ?? 1) * whole };
  if (data.background) out.background = holderTo(data.background, unfaded.background, whole);
  if (data.border) out.border = strokeTo(data.border, unfaded.border, whole, whole);
  if (data.shadow && unfaded.shadow) out.shadow = { ...data.shadow, alpha: unfaded.shadow.alpha * whole };
  return out;
}

/** `data` faded as a whole by `k`. */
export const fadeDataBy = (data: SvgKitLeafData, k: number): SvgKitLeafData =>
  (k === 1 ? data : fadeData(data, data, { fill: k, stroke: k, whole: k }));

export const fadeFill = (fill: Paint, k: number): Paint => (k === 1 ? fill : paintTo(fill, fill, k));

export const fadeStroke = (stroke: Stroke, k: number): Stroke => (k === 1 ? stroke : strokeTo(stroke, stroke, k, k));

export const fadeRun = (run: StyledRun, k: number): StyledRun =>
  (k === 1 || (!run.fill && !run.stroke) ? run : runTo(run, run, k, k, k));

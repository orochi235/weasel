/**
 * Paint identity as a string: paints with equal keys draw the same, however
 * they were built. Paint is plain data, so the comparison is structural.
 */

import { tryParseColor } from './color';
import { isSolidPaint } from './commandPaint';
import { isGradientPaint } from './gradient';
import { DEFAULT_MITER_LIMIT, dashPattern, type Fill, type Paint, type Stroke } from './paint';
import { colorRampKey } from './ramp';
import { hasMarker, resolveFill, resolveStroke, type PaintedFill, type PaintedStroke } from './resolvePaint';
import { createPart } from '@weasel-js/registry';

/** `value` as JSON with every object's keys sorted and its `undefined`
 *  fields dropped, so field order and an explicit `undefined` cannot tell
 *  two equal values apart. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value) ?? 'null';
  const fields = Object.keys(value).sort()
    .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`);
  return `{${fields.join(',')}}`;
}

/** Whether a gradient holds stops at all, which untyped data can leave out. */
const holdsStops = ({ stops }: { stops: unknown }): boolean => Array.isArray(stops) && stops.every((stop) => stop != null);
const structuralKey = createPart((paint: Paint): string =>
  canonical(isGradientPaint(paint) && holdsStops(paint) ? { ...paint, stops: colorRampKey(paint), interpolate: undefined, hue: undefined } : paint));
const strokeShapeKey = createPart((stroke: Stroke): string => {
  const { paint: _paint, width, join, cap, miterLimit, align, dash, ...rest } = stroke;
  return canonical({
    ...rest,
    width: width ?? 1,
    join: join ?? 'miter',
    cap: cap ?? 'butt',
    miterLimit: miterLimit ?? DEFAULT_MITER_LIMIT,
    align: align ?? 'center',
    dash: dash ?? [],
  });
});

/**
 * A key two paints share only if they draw the same. No paint at all is
 * `'none'`. Two solids that draw the same always share one. A gradient's blend
 * keys as {@link colorRampKey} keys it, and its other fields, like a pattern's,
 * as written, so one that spells out a default (`opacity: 1`, `units`) keys
 * apart from one that omits it: that splits a group, where merging two that
 * differ would draw one with the other's paint.
 *
 * A gradient or pattern is read once: changed in place after its first use,
 * it keeps the key it had. A solid is read on every call.
 */
export function paintKey(paint: Paint | null | undefined): string {
  if (paint == null) return 'none';
  if (isSolidPaint(paint)) return `solid:${solidColorKey(paint.color, paint.opacity ?? 1)}`;
  return structuralKey(paint);
}

/** A solid's color by its channels with `opacity` folded into its alpha, as a renderer draws it, so `#fff` and
 *  `white` key as one, and every fully transparent solid as one; a color `parseColor` cannot read keys as its own text. */
function solidColorKey(color: string, opacity: number): string {
  const rgba = tryParseColor(color);
  if (!rgba) return `text:${color}:${opacity}`;
  const [r, g, b, a] = rgba;
  return a * opacity === 0 ? 'clear' : `${r},${g},${b},${a * opacity}`;
}

/** Whether a fill puts ink down: it does not when it is absent or holds no paint. */
export function fillHasInk(fill: Fill | null | undefined): fill is PaintedFill {
  return resolveFill(fill) !== null;
}

/** Whether a stroke's width, a `{ px }` one by its pixels, is one anything draws at: above 0 and finite. */
function usableWidth(stroke: Stroke): boolean {
  const width = stroke.width ?? 1;
  const w = typeof width === 'number' ? width : width.px;
  return w > 0 && Number.isFinite(w);
}

/** Whether a stroke puts ink down: it does not when it is absent, holds no
 *  paint, has no width or an infinite one — whatever its per-vertex widths — or has a dash
 *  {@link dashPattern} reads as `'non-finite'`. */
export function strokeHasInk(stroke: Stroke | null | undefined): stroke is PaintedStroke {
  const painted = resolveStroke(stroke);
  if (painted?.paint == null) return false;
  return usableWidth(painted) && dashPattern(painted.dash) !== 'non-finite';
}

/** Whether a stroke draws marker heads: it carries one, painted or not, at a width heads are drawn at. A dash does
 *  not stop them. */
function drawsHeads(stroke: Stroke): boolean {
  const drawn = resolveStroke(stroke);
  return drawn !== null && hasMarker(drawn) && usableWidth(drawn);
}

/**
 * A key two strokes share only if they draw the same ribbon and heads over the
 * same geometry. A stroke is `'none'` only when it draws neither: no line
 * ({@link strokeHasInk}) and no marker heads, which a stroke with no paint still
 * draws, and one whose dash draws no line still draws, at any width above 0
 * and finite. A `{ px }` width keys apart from the equal world-unit number,
 * which is a different ribbon.
 *
 * Everything but the paint is read once: a stroke whose width, dash, or other
 * shape is changed in place keeps the key it had. Its paint is keyed on every
 * call, as {@link paintKey} keys it.
 */
export function strokeKey(stroke: Stroke | null | undefined): string {
  if (stroke == null || (!strokeHasInk(stroke) && !drawsHeads(stroke))) return 'none';
  return `${strokeShapeKey(stroke)}|${paintKey(stroke.paint)}`;
}

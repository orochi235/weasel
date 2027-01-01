/** Reading an element's fill and stroke off the cascade. */

import type { SvgPaint, SvgStroke } from '../types';
import type { Fill, Paint, Stroke } from '@weasel-js/core';
import type { Coverage } from '@weasel-js/registry';
import { gradientAt, type GradientTable } from './readGradients';
import { settledPaint } from '../geometry/paintThroughMatrix';
import { strokeScale } from '../properties/lengths';
import { fontSizeOf } from '../properties/fontSize';
import { namesCurrentColor, resolveCurrentColor, setsOwn, styleValue, type StyleContext } from '../cascade/cascade';
import { ownOf, type ElementKind, type OwnRead } from '../cascade/own';
import { readProperty, type InheritedPropertyName } from '../properties/properties';

/** SVG's initial fill: black, which a kit node has to state. */
export const INITIAL_FILL = '#000000';

/** {@link INITIAL_FILL} as a text's `fill`. */
export const INITIAL_TEXT_FILL: Fill = { paint: { kind: 'solid', color: INITIAL_FILL } };

export function readPaint(
  style: StyleContext,
  attr: 'fill' | 'stroke',
  gradients: GradientTable,
  onWarn: (msg: string) => void,
  held = false,
): SvgPaint {
  const raw = resolveCurrentColor(style[attr] ?? null, style);
  const opacity = styleValue(style, `${attr}-opacity`, onWarn);
  if (raw == null) {
    if (attr === 'stroke') return { kind: 'none' };
    const out: SvgPaint = { kind: 'solid', color: INITIAL_FILL };
    if (opacity != null) (out as { opacity?: number }).opacity = opacity;
    return out;
  }
  const parsed = readProperty(attr, raw, onWarn);
  if (!parsed) {
    onWarn(`unrecognized ${attr} value: ${raw}`);
    return { kind: 'solid', color: INITIAL_FILL };
  }
  // Outside a marker there is no context element, and SVG paints `none`.
  if (parsed.kind === 'none' || parsed.kind === 'context') return { kind: 'none' };
  if (parsed.kind === 'ref') {
    const found = parsed.id === null ? undefined : gradientAt(gradients, parsed.id);
    if (!found) {
      // A fallback color beside the reference is the author saying what to
      // paint when it cannot be resolved, so taking it is the documented
      // behavior rather than a recovery — nothing to warn about.
      if (parsed.fallback?.kind === 'none') return { kind: 'none' };
      if (parsed.fallback) {
        const flat: SvgPaint = { kind: 'solid', color: parsed.fallback.color };
        const a = paintAlpha(opacity, parsed.fallback.alpha);
        if (a != null) (flat as { opacity?: number }).opacity = a;
        return flat;
      }
      // SVG paints an unresolvable reference with no fallback as `none`.
      if (parsed.id !== null) onWarn(`${attr} references unknown gradient #${parsed.id}; painted as none`);
      return { kind: 'none' };
    }
    const { paint, held: map } = found;
    // A pattern's picture may carry its own opacity, which `fill-opacity` multiplies.
    const out: SvgPaint = { kind: 'gradient', paint: opacity != null ? { ...paint, opacity: opacity * (paint.opacity ?? 1) } : paint, ...(map ? { held: map } : {}) };
    // A gradient held in the document's space (`SvgPaint.held`) is kept so where `held` asks; else it is placed in
    // the element's coordinates.
    return held ? out : settledPaint(out, onWarn);
  }
  const out: SvgPaint = { kind: 'solid', color: parsed.color };
  const a = paintAlpha(opacity, parsed.alpha);
  if (a != null) (out as { opacity?: number }).opacity = a;
  return out;
}

/** A color's own alpha under `fill-opacity` / `stroke-opacity`: SVG multiplies them. */
function paintAlpha(opacity: number | undefined | null, alpha: number): number | undefined {
  if (opacity != null) return opacity * alpha;
  return alpha < 1 ? alpha : undefined;
}

export function readStroke(
  style: StyleContext,
  gradients: GradientTable,
  onWarn: (msg: string) => void,
  nonScaling = false,
  privatelyMarked = false,
  held = false,
  el?: Element,
): SvgStroke | undefined {
  const markers: Pick<SvgStroke, 'markerStart' | 'markerMid' | 'markerEnd'> = {};
  for (const [attr, field] of [
    ['marker-start', 'markerStart'],
    ['marker-mid', 'markerMid'],
    ['marker-end', 'markerEnd'],
  ] as const) {
    // An id with no registered entry stays as-is for `ingestMarkers`, which
    // reads the document's own `<marker>` once the tree is built.
    const id = styleValue(style, attr, onWarn);
    if (id) markers[field] = id;
  }
  // SVG draws markers whatever the stroke paints, so a stroke carrying one is kept under `none`.
  // A marker an outlined stroke keeps in the private namespace counts too: its path is read back with it.
  const marked = Object.keys(markers).length > 0 || privatelyMarked;
  const inheritedStroke = style['stroke'] ?? null;
  const inheritedWidth = style['stroke-width'] ?? null;
  if (inheritedStroke == null && inheritedWidth == null && !marked) return undefined;
  const paint = readPaint(style, 'stroke', gradients, onWarn, held);
  if (paint.kind === 'none' && !marked) return undefined;
  const scale = el ? (unit: string) => strokeScale(el, unit) : undefined;
  const fontSize = fontSizeOf(style);
  const n = readProperty('stroke-width', inheritedWidth, onWarn, fontSize, scale) ?? 1;
  const stroke: SvgStroke = { paint, width: nonScaling ? { px: n } : n };
  // The paint already carries `stroke-opacity`, times a color's own alpha.
  if (styleValue(style, 'stroke-opacity', onWarn) != null && paint.kind !== 'none') {
    stroke.opacity = paint.kind === 'solid' ? paint.opacity : paint.paint.opacity;
  }
  const cap = styleValue(style, 'stroke-linecap', onWarn);
  if (cap) stroke.cap = cap;
  const join = styleValue(style, 'stroke-linejoin', onWarn);
  if (join) stroke.join = join;
  const dash = readProperty('stroke-dasharray', style['stroke-dasharray'], onWarn, fontSize, scale);
  if (dash) stroke.dash = dash;
  const dashOffset = readProperty('stroke-dashoffset', style['stroke-dashoffset'], onWarn, fontSize, scale);
  if (dashOffset) stroke.dashOffset = dashOffset;
  const miterLimit = styleValue(style, 'stroke-miterlimit', onWarn);
  if (miterLimit != null) stroke.miterLimit = miterLimit;
  return Object.assign(stroke, markers);
}

/** The stroke keys `readStroke` consults. */
const STROKE_KEYS: readonly InheritedPropertyName[] = [
  'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap',
  'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-miterlimit',
  'marker-start', 'marker-mid', 'marker-end',
];

/** The kinds of element `OWN` says read `P`. */
type KindsReading<P> = { [E in ElementKind]: P extends OwnRead<E> ? E : never }[ElementKind];

/** Whether this element pins its stroke width to rendered pixels.
 *
 *  Read off the element rather than the cascade: `vector-effect` is one of the
 *  few presentation attributes SVG does not inherit, so a `<g>` carrying it
 *  must not hand it to its children. */
export function isNonScalingStroke(el: Element, kind: KindsReading<'vector-effect'>): boolean {
  return ownOf(el, kind, 'vector-effect') === 'non-scaling-stroke';
}

/** `currentColor` inherits as the keyword, so an element setting its own `color` under it sets its own paint. */
const recolors = (el: Element, paint: string | undefined): boolean => namesCurrentColor(paint) && setsOwn(el, 'color');

/** Whether `el` gives its fill a value of its own rather than taking its parent's. `style` is `el`'s own cascade. */
export function setsOwnFill(el: Element, style: StyleContext): boolean {
  return setsOwn(el, 'fill') || setsOwn(el, 'fill-opacity') || recolors(el, style['fill']);
}

/**
 * Whether `el` gives any stroke property a value of its own, rather than
 * taking its parent's. `style` is `el`'s own cascade.
 *
 * A `<tspan>` inherits its parent `<text>`'s stroke per the SVG cascade, but
 * the runs model resolves a run's stroke against the node's already — so a
 * run takes a stroke only where it overrides one, and then the whole of it,
 * since a run's stroke replaces the node's.
 */
export function setsOwnStroke(el: Element, style: StyleContext): boolean {
  return STROKE_KEYS.some((k) => setsOwn(el, k)) || recolors(el, style['stroke']);
}

/** What {@link coreStroke} does with each field of a stroke read off a text. `coverage.test.ts` holds it to this. */
export const CORE_STROKE_COVERAGE: Coverage<SvgStroke> = {
  paint: 'kept', width: 'kept', cap: 'kept', join: 'kept', dash: 'kept', dashOffset: 'kept', miterLimit: 'kept', align: 'kept', nib: 'kept', vertexWidths: 'kept',
  varyingWidthJoinThreshold: 'kept', trim: 'kept', markerStart: 'kept', markerMid: 'kept', markerEnd: 'kept', opacity: { inert: 'the paint read with it carries it too' },
};

/**
 * Lower an {@link SvgStroke} to the kit's `Stroke`, whose paint is a
 * `Paint` rather than an `SvgPaint`. Returns `undefined` for a stroke
 * that paints nothing, so callers can leave the field absent.
 */
export function coreStroke(stroke: SvgStroke | undefined): Stroke | undefined {
  const paint = stroke && corePaint(stroke.paint);
  if (!stroke || !paint) return undefined;
  const out: Stroke = { paint, width: stroke.width };
  if (stroke.cap) out.cap = stroke.cap;
  if (stroke.join) out.join = stroke.join;
  if (stroke.dash) out.dash = stroke.dash;
  if (stroke.dashOffset) out.dashOffset = stroke.dashOffset;
  if (stroke.miterLimit != null) out.miterLimit = stroke.miterLimit;
  if (stroke.align) out.align = stroke.align;
  if (stroke.nib) out.nib = stroke.nib;
  if (stroke.vertexWidths) out.vertexWidths = stroke.vertexWidths;
  if (stroke.varyingWidthJoinThreshold !== undefined) out.varyingWidthJoinThreshold = stroke.varyingWidthJoinThreshold;
  if (stroke.trim) out.trim = stroke.trim;
  if (stroke.markerStart) out.markerStart = stroke.markerStart;
  if (stroke.markerMid) out.markerMid = stroke.markerMid;
  if (stroke.markerEnd) out.markerEnd = stroke.markerEnd;
  return out;
}

/** An {@link SvgPaint} as the kit's `Paint`, or `null` for one that paints nothing. */
export function corePaint(paint: SvgPaint): Paint | null {
  if (paint.kind === 'gradient') return paint.paint;
  if (paint.kind === 'none') return null;
  return paint.opacity != null
    ? { kind: 'solid', color: paint.color, opacity: paint.opacity }
    : { kind: 'solid', color: paint.color };
}

/**
 * The fill a `<text>` or `<tspan>` paints with, as the runs model holds it:
 * `null` for `none`. Read off `style`, the element's computed cascade, so
 * `fill-opacity` and a color's own alpha come with it.
 */
export function coreTextFill(style: StyleContext, gradients: GradientTable, onWarn: (msg: string) => void): Fill | null {
  const paint = corePaint(readPaint(style, 'fill', gradients, onWarn));
  return paint ? { paint } : null;
}

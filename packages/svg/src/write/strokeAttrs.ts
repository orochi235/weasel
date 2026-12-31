/** The paint, opacity, and stroke attributes every drawn element shares. */

import { escapeAttr } from '@weasel-js/registry';
import { dashPattern, isSolidPaint, type Paint, type Stroke, type StrokeAlign } from '@weasel-js/paint';
import { holdsStill } from '../geometry/paintThroughMatrix';
import type { Matrix, ScreenLength, SvgPaint, SvgStroke } from '../types';
import { trimNumber } from '../geometry/transform';
import { WEASEL_NS_PREFIX } from '../paint/gradients';
import type { PaintServerRegistry } from '../paint/paintServers';
import { kitStroke, nibAttr, nonFiniteDashAttr, varyingAttrs } from '../stroke/strokeOutlineSvg';
import { lossesOf } from '@weasel-js/registry';
import { TEXT_STROKE_COVERAGE } from './coverage';

export type Warn = (message: string) => void;

/** SVG 1.1 has no stroke alignment; SVG 2's `stroke-alignment` never shipped
 *  in a browser. */
function warnStrokeAlign(align: StrokeAlign | undefined, warn: Warn): void {
  if (align && align !== 'center') {
    warn(`a stroke aligned "${align}" of its edge is written centered: SVG has no stroke alignment`);
  }
}

export function paintAttrs(
  paint: SvgPaint,
  name: 'fill' | 'stroke',
  registry: PaintServerRegistry,
  includeOpacity = true,
): string[] {
  if (paint.kind === 'none') return [`${name}="none"`];
  const out = [`${name}="${paint.kind === 'solid' ? escapeAttr(paint.color) : registry.ref(paint.paint, paint.held)}"`];
  if (includeOpacity) out.push(...opacityAttr(`${name}-opacity`, svgPaintOpacity(paint)));
  return out;
}

/** A stroke's paint and opacity as `fill` attributes, for drawing its
 *  outline as a filled shape. */
export function strokePaintAsFillAttrs(stroke: SvgStroke, registry: PaintServerRegistry): string[] {
  return [
    ...paintAttrs(stroke.paint, 'fill', registry, false),
    ...opacityAttr('fill-opacity', stroke.opacity ?? svgPaintOpacity(stroke.paint)),
  ];
}

/** The opacity an `SvgPaint` carries, whichever kind holds it. */
function svgPaintOpacity(paint: SvgPaint): number | undefined {
  if (paint.kind === 'solid') return paint.opacity;
  return paint.kind === 'gradient' ? paint.paint.opacity : undefined;
}

/** `name="v"`, or nothing when `v` is absent or fully opaque. */
export function opacityAttr(name: string, v: number | undefined): string[] {
  return v != null && v !== 1 ? [`${name}="${trimNumber(v)}"`] : [];
}

/** A text paint's `fill` or `stroke` attribute, held as its text's are (`SvgTextNode.held`). */
export const corePaintAttr = (paint: Paint, name: 'fill' | 'stroke', registry: PaintServerRegistry, held?: Matrix): string =>
  `${name}="${isSolidPaint(paint) ? escapeAttr(paint.color) : registry.ref(paint, held && holdsStill(paint) ? held : undefined)}"`;

/** What pins an element's stroke width to screen pixels. It does not inherit, so a `<tspan>` states its own. */
export const NON_SCALING_ATTR = 'vector-effect="non-scaling-stroke"';

/**
 * `stroke-width`, plus `vector-effect="non-scaling-stroke"` when the width is
 * in screen pixels: the number goes out unresolved, since resolving it would
 * bake a single zoom level into the document.
 */
function strokeWidthAttrs(width: ScreenLength): string[] {
  if (typeof width === 'number') return [`stroke-width="${trimNumber(width)}"`];
  return [`stroke-width="${trimNumber(width.px)}"`, NON_SCALING_ATTR];
}

/**
 * Attributes for a kit `Stroke` — the shape text carries, whose `paint` is a
 * `Paint` rather than an `SvgPaint`. Absent, unpainted, or of a width that is
 * none emits nothing at all, and `null` is `stroke="none"`. One of zero width
 * is written whole, its markers in the private namespace so none is drawn. An
 * inner or outer one draws nothing here: it is written at zero width with its own in the
 * private namespace, for `alignedTextXml`'s copies to draw. `held` is the text's (`SvgTextNode.held`).
 */
export function coreStrokeAttrs(stroke: Stroke | null | undefined, registry: PaintServerRegistry, warn: Warn, held?: Matrix): string[] {
  if (stroke === null) return ['stroke="none"'];
  const paint = stroke?.paint;
  if (!stroke || !paint) return [];
  const width = stroke.width ?? 1;
  const w = typeof width === 'object' ? width.px : width;
  if (!(w >= 0)) return [];
  const drawn = w > 0;
  const attrs: string[] = [corePaintAttr(paint, 'stroke', registry, held)];
  attrs.push(...opacityAttr('stroke-opacity', paint.opacity));
  if (stroke.align === 'inner' || stroke.align === 'outer') {
    registry.usePrivateNamespace();
    attrs.push(...strokeWidthAttrs(typeof width === 'object' ? { px: 0 } : 0));
    attrs.push(`${WEASEL_NS_PREFIX}:stroke-width="${trimNumber(w)}"`, `${WEASEL_NS_PREFIX}:stroke-align="${stroke.align}"`);
  } else {
    attrs.push(...strokeWidthAttrs(width));
  }
  if (stroke.cap) attrs.push(`stroke-linecap="${stroke.cap}"`);
  if (stroke.join) attrs.push(`stroke-linejoin="${stroke.join}"`);
  attrs.push(...dashAttrs(stroke, registry));
  if (stroke.miterLimit != null) attrs.push(`stroke-miterlimit="${trimNumber(stroke.miterLimit)}"`);
  const markers = markerAttrs(stroke, registry, warn);
  if (markers.length > 0 && !drawn) registry.usePrivateNamespace();
  attrs.push(...(drawn ? markers : markers.map((a) => `${WEASEL_NS_PREFIX}:${a}`)));
  for (const { lost } of lossesOf(TEXT_STROKE_COVERAGE, stroke)) warn(lost);
  const varying = varyingAttrs(stroke);
  if (varying.length > 0) {
    registry.usePrivateNamespace();
    attrs.push(...varying);
    if (drawn && (stroke.vertexWidths?.length || stroke.trim)) {
      warn('a text stroke with per-vertex widths or a trim is written uniform and whole; viewers other than weasel draw it so, and weasel reads them back');
    }
  }
  if (stroke.nib) {
    registry.usePrivateNamespace();
    attrs.push(nibAttr(stroke.nib));
    if (drawn) warn('a text stroke with a nib is written uniform; viewers other than weasel draw it so, and weasel reads the nib back');
  }
  return attrs;
}

/** Which ends of an element were cut back for their heads, which then take their seated defs. */
export interface MarkerSeat { start: boolean; end: boolean }

/** `seat` says which ends of the element were cut back for their heads, which then take their seated defs. */
export function strokeAttrsFor(
  stroke: SvgStroke, registry: PaintServerRegistry, warn: Warn, seat?: MarkerSeat, alignmentDrawn = false,
): string[] {
  if (!alignmentDrawn) warnStrokeAlign(stroke.align, warn);
  // `SvgStroke.opacity` and the paint's own `opacity` are two models of one
  // SVG attribute, and parse fills in both. Emitting each would write
  // `stroke-opacity` twice, which is not well-formed XML.
  const attrs = paintAttrs(stroke.paint, 'stroke', registry, false);
  attrs.push(...strokeWidthAttrs(stroke.width));
  attrs.push(...opacityAttr('stroke-opacity', stroke.opacity ?? svgPaintOpacity(stroke.paint)));
  if (stroke.cap) {
    attrs.push(`stroke-linecap="${stroke.cap}"`);
  }
  if (stroke.join) {
    attrs.push(`stroke-linejoin="${stroke.join}"`);
  }
  attrs.push(...dashAttrs(stroke, registry));
  if (stroke.miterLimit != null) {
    attrs.push(`stroke-miterlimit="${trimNumber(stroke.miterLimit)}"`);
  }
  attrs.push(...markerAttrs(kitStroke(stroke), registry, warn, seat));
  return attrs;
}

/** `stroke-dasharray` and `stroke-dashoffset`; the offset on a solid stroke too, where an animated dash takes it up. */
function dashAttrs({ dash, dashOffset }: { dash?: readonly number[]; dashOffset?: number }, registry: PaintServerRegistry): string[] {
  const attrs: string[] = [];
  if (dash && dashPattern(dash) === 'non-finite') {
    registry.usePrivateNamespace();
    attrs.push(nonFiniteDashAttr(dash));
  } else if (dash && dash.length > 0) {
    attrs.push(`stroke-dasharray="${dash.map((n) => trimNumber(n)).join(' ')}"`);
  }
  if (dashOffset && Number.isFinite(dashOffset)) {
    attrs.push(`stroke-dashoffset="${trimNumber(dashOffset)}"`);
  }
  return attrs;
}

/** `marker-*` attributes for the heads `stroke` carries, or names that the marker registry knows. */
function markerAttrs(stroke: Stroke, registry: PaintServerRegistry, warn: Warn, seat?: MarkerSeat): string[] {
  // A marker's drawing is given the stroke it belongs to, its width resolved as the canvas resolves it.
  const width = stroke.width ?? 1;
  const resolved = { ...stroke, width: typeof width === 'object' ? width.px : width };
  const attrs: string[] = [];
  for (const [field, attr] of [
    ['markerStart', 'marker-start'],
    ['markerMid', 'marker-mid'],
    ['markerEnd', 'marker-end'],
  ] as const) {
    const ref = stroke[field];
    if (ref === undefined) continue;
    const seated = field === 'markerStart' ? seat?.start : field === 'markerEnd' ? seat?.end : false;
    const id = registry.markerId(ref, seated ?? false, resolved);
    if (id === undefined) {
      warn(`marker "${typeof ref === 'string' ? ref : ref.key}" is not registered, so the stroke is written without it`);
      continue;
    }
    attrs.push(`${attr}="url(#${id})"`);
  }
  return attrs;
}

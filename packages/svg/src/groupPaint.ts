/**
 * Which paint a parsed node takes from its enclosing `<g>` rather than sets
 * itself — what lets a group's `fill` and `stroke` import as its container's
 * and its children's as `'inherit'`. A paint set on the root `<svg>`, or a
 * nested one, belongs to no group, so the leaves beneath keep it resolved.
 */
import { namesCurrentColor, setsOwn, type StyleContext } from './cascade';
import { INHERITED_PROPERTIES } from './properties';
import { paintThroughMatrix, strokeThroughMatrix } from './paintThroughMatrix';
import { readPaint, readStroke } from './readPaint';
import type { GradientTable } from './readGradients';
import type { Matrix, SvgGroupNode, SvgInherits } from './types';

/** Whether the fill and the stroke in effect were set by an enclosing `<g>`. */
export interface GroupPaintFrom {
  fill: boolean;
  stroke: boolean;
}

export const NO_GROUP_PAINT: GroupPaintFrom = { fill: false, stroke: false };

const STROKE_PROPS = INHERITED_PROPERTIES.filter((p) => p.startsWith('stroke') || p.startsWith('marker'));

/** `currentColor` inherits as the keyword, so an element setting its own `color` under it sets its own paint. */
const recolors = (el: Element, paint: string | undefined): boolean => namesCurrentColor(paint) && setsOwn(el, 'color');

/** `style` is `el`'s own, the cascade's values at `el`. */
const setsFill = (el: Element, style: StyleContext): boolean =>
  setsOwn(el, 'fill') || setsOwn(el, 'fill-opacity') || recolors(el, style['fill']);
const setsStroke = (el: Element, style: StyleContext): boolean =>
  STROKE_PROPS.some((p) => setsOwn(el, p)) || recolors(el, style['stroke']);

/** What a nested `<svg>`'s children take: a paint it sets is no group's. `style` is `el`'s own. */
export function viewportPaintFrom(el: Element, from: GroupPaintFrom, style: StyleContext): GroupPaintFrom {
  return { fill: from.fill && !setsFill(el, style), stroke: from.stroke && !setsStroke(el, style) };
}

/** What an element takes from the group around it, as the node's
 *  `inherits` — an empty object when it takes nothing. `style` is `el`'s own. */
export function inheritsFrom(el: Element, from: GroupPaintFrom, style: StyleContext): { inherits?: SvgInherits } {
  const fill = from.fill && !setsFill(el, style);
  const stroke = from.stroke && !setsStroke(el, style);
  return fill || stroke ? { inherits: { ...(fill ? { fill: true } : {}), ...(stroke ? { stroke: true } : {}) } } : {};
}

/**
 * A `<g>`'s paint for its children and what they take from it: the fill and
 * stroke in effect under it, wherever it or a group above it sets them.
 */
export function groupPaint(
  el: Element,
  from: GroupPaintFrom,
  style: StyleContext,
  ctm: Matrix,
  gradients: GradientTable,
  onWarn: (m: string) => void,
): { paint: Pick<SvgGroupNode, 'fill' | 'stroke' | 'inherits'>; children: GroupPaintFrom } {
  const children = { fill: from.fill || setsFill(el, style), stroke: from.stroke || setsStroke(el, style) };
  const paint: Pick<SvgGroupNode, 'fill' | 'stroke' | 'inherits'> = {};
  if (children.fill) paint.fill = paintThroughMatrix(readPaint(style, 'fill', '#000000', gradients, onWarn), ctm, onWarn);
  const stroke = children.stroke ? readStroke(style, gradients, onWarn) : undefined;
  if (stroke) paint.stroke = strokeThroughMatrix(stroke, ctm, onWarn);
  return { paint: { ...paint, ...inheritsFrom(el, from, style) }, children };
}

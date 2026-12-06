/**
 * Which paint a parsed node takes from its enclosing `<g>` rather than sets
 * itself — what lets a group's `fill` and `stroke` import as its container's
 * and its children's as `'inherit'`. A paint set on the root `<svg>`, or a
 * nested one, belongs to no group, so the leaves beneath keep it resolved.
 */
import type { StyleContext } from './cascade';
import { isPlacedInCoordinates, needsBox, paintThroughMatrix, strokeThroughMatrix, uniformScaleOf } from './paintThroughMatrix';
import { isNonScalingStroke, readPaint, readStroke, setsOwnFill, setsOwnStroke } from './readPaint';
import { isIdentity } from './transform';
import type { GradientTable } from './readGradients';
import type { Paint } from '@weasel-js/core';
import type { Matrix, SvgGroupNode, SvgInherits, SvgPaint, SvgStroke } from './types';

/** Whether the fill and the stroke in effect were set by an enclosing `<g>`. */
export interface GroupPaintFrom {
  fill: boolean;
  stroke: boolean;
}

export const NO_GROUP_PAINT: GroupPaintFrom = { fill: false, stroke: false };

/** What a nested `<svg>`'s children take: a paint it sets is no group's. `style` is `el`'s own. */
export function viewportPaintFrom(el: Element, from: GroupPaintFrom, style: StyleContext): GroupPaintFrom {
  return { fill: from.fill && !setsOwnFill(el, style), stroke: from.stroke && !setsOwnStroke(el, style) };
}

/** A leaf's own transform, baked into what it stores where its group's paint was not, and the
 *  gradient or pattern of its fill and stroke, where it holds one it mapped through that transform. */
export interface LeafBake {
  own: Matrix;
  fill?: Paint;
  stroke?: Paint;
}

/** The bake of a path leaf whose `own` transform went into its geometry, `fill`, and `stroke`. */
export function leafBakeOf(own: Matrix, fill: SvgPaint, stroke: SvgStroke | undefined): LeafBake {
  return {
    own,
    ...(fill.kind === 'gradient' ? { fill: fill.paint } : {}),
    ...(stroke?.paint.kind === 'gradient' ? { stroke: stroke.paint.paint } : {}),
  };
}

/** What an element takes from the group around it, as the node's
 *  `inherits` — an empty object when it takes nothing. `style` is `el`'s own.
 *  A paint the leaf resolved differently from its group's stays the leaf's own:
 *  a stroke that does not scale, and, through `bake`, a stroke whose width the
 *  leaf's transform scaled or a paint placed in coordinates it moved. */
export function inheritsFrom(el: Element, from: GroupPaintFrom, style: StyleContext, bake?: LeafBake): { inherits?: SvgInherits } {
  const moved = (paint: Paint | undefined): boolean => bake != null && paint != null && isPlacedInCoordinates(paint) && !isIdentity(bake.own);
  const fill = from.fill && !setsOwnFill(el, style) && !moved(bake?.fill);
  const stroke = from.stroke && !setsOwnStroke(el, style) && !isNonScalingStroke(el)
    && !(bake && Math.abs(uniformScaleOf(bake.own) - 1) > 1e-9) && !moved(bake?.stroke);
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
  const children = { fill: from.fill || setsOwnFill(el, style), stroke: from.stroke || setsOwnStroke(el, style) };
  const paint: Pick<SvgGroupNode, 'fill' | 'stroke' | 'inherits'> = {};
  // A box-relative paint `ctm` turns or skews lands differently in each child's box, so each keeps its own.
  const fill = children.fill ? readPaint(style, 'fill', gradients, onWarn) : undefined;
  if (fill?.kind === 'gradient' && needsBox(fill.paint, ctm)) children.fill = false;
  else if (fill) paint.fill = paintThroughMatrix(fill, ctm, onWarn);
  const stroke = children.stroke ? readStroke(style, gradients, onWarn) : undefined;
  if (stroke?.paint.kind === 'gradient' && needsBox(stroke.paint.paint, ctm)) children.stroke = false;
  else if (stroke) paint.stroke = strokeThroughMatrix(stroke, ctm, onWarn);
  return { paint: { ...paint, ...inheritsFrom(el, from, style) }, children };
}

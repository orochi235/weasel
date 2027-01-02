import { tagOf } from '../read/svgTag';
/**
 * Which paint a parsed node takes from its enclosing `<g>` rather than sets
 * itself — what lets a group's `fill` and `stroke` import as its container's
 * and its children's as `'inherit'`. A paint set on the root `<svg>`, or a
 * nested one, belongs to no group, so the leaves beneath keep it resolved.
 */
import { setsOwn, type StyleContext } from '../cascade/cascade';
import { movesPaint, needsBox, paintThroughMatrix, strokeThroughMatrix, uniformScaleOf } from '../geometry/paintThroughMatrix';
import { readPaint, readStroke, setsOwnFill, setsOwnStroke } from './readPaint';
import { withNonFiniteDash } from '../stroke/strokeOutlineSvg';
import type { GradientTable } from './readGradients';
import { deepEqual } from '@weasel-js/registry';
import type { Paint } from '@weasel-js/paint';
import type { Matrix, SvgGroupNode, SvgInherits, SvgPaint, SvgStroke } from '../types';

/** Whether the fill and the stroke in effect were set by an enclosing `<g>`. */
export interface GroupPaintFrom {
  fill: boolean;
  stroke: boolean;
}

export const NO_GROUP_PAINT: GroupPaintFrom = { fill: false, stroke: false };

/** A leaf's own transform, baked into what it stores where its group's paint was not, and the
 *  gradient or pattern of its fill and stroke, where it holds one it mapped through that transform. */
export interface LeafBake {
  own: Matrix;
  fill?: Paint;
  stroke?: Paint;
  /** Whether its stroke holds its width on screen, where its group's scales. */
  nonScaling?: boolean;
  /** Whether its `pathLength` measured its dashes, where its group's are in user units. */
  ownDashes?: boolean;
}

/** The bake of an element whose `own` transform went into its geometry, `fill`, and `stroke`. */
export function leafBakeOf(own: Matrix, fill: SvgPaint | undefined, stroke: SvgStroke | undefined): LeafBake {
  return {
    own,
    ...(fill?.kind === 'gradient' ? { fill: fill.paint } : {}),
    ...(stroke?.paint.kind === 'gradient' ? { stroke: stroke.paint.paint } : {}),
  };
}

/** What an element takes from the group around it, as the node's
 *  `inherits` — an empty object when it takes nothing. `style` is `el`'s own.
 *  A paint the leaf resolved differently from its group's stays the leaf's own:
 *  a stroke that does not scale, one whose dashes its `pathLength` measures, and, through `bake`, a stroke whose width the
 *  leaf's transform scaled or a paint it moved. */
export function inheritsFrom(el: Element, from: GroupPaintFrom, style: StyleContext, bake?: LeafBake): { inherits?: SvgInherits } {
  const moved = (paint: Paint | undefined): boolean => bake != null && paint != null && movesPaint(paint, bake.own);
  const fill = from.fill && !setsOwnFill(el, style) && !moved(bake?.fill);
  const stroke = from.stroke && !setsOwnStroke(el, style) && bake?.nonScaling !== true && bake?.ownDashes !== true
    && !(bake && Math.abs(uniformScaleOf(bake.own) - 1) > 1e-9) && !moved(bake?.stroke);
  return fill || stroke ? { inherits: { ...(fill ? { fill: true } : {}), ...(stroke ? { stroke: true } : {}) } } : {};
}

const hasViewportStroke = (style: StyleContext): boolean =>
  style['stroke-width']?.includes('%') === true || style['stroke-dasharray']?.includes('%') === true
    || style['stroke-dashoffset']?.includes('%') === true;

const quiet = (): void => {};

/**
 * What the content `el` draws through its `own` transform, a `<use>`'s copy or a nested `<svg>`'s children, still
 * takes from the group around it: no paint `el` sets, and no stroke `own` scales or paint it moves,
 * which the content resolves differently from the group. `style` is `el`'s own. `within` is the paint servers as the
 * content sees them, where a viewport resolves its percentages apart from the group's `gradients`: a paint that reads
 * differently through it is the content's own too.
 */
export function contentPaintFrom(
  el: Element, from: GroupPaintFrom, style: StyleContext, own: Matrix, gradients: GradientTable, within = gradients,
): GroupPaintFrom {
  if (!from.fill && !from.stroke) return NO_GROUP_PAINT;
  const fill = from.fill ? readPaint(style, 'fill', gradients, quiet) : undefined;
  const stroke = from.stroke ? readStroke(style, gradients, quiet, false, false, false, el) : undefined;
  const taken = inheritsFrom(el, from, style, leafBakeOf(own, fill, stroke)).inherits;
  const same = (group: unknown, content: () => unknown): boolean => within === gradients || deepEqual(group, content());
  const tag = tagOf(el);
  return {
    fill: taken?.fill === true && same(fill, () => readPaint(style, 'fill', within, quiet)),
    stroke: taken?.stroke === true && !((tag === 'svg' || tag === 'symbol') && hasViewportStroke(style))
      && same(stroke, () => readStroke(style, within, quiet, false, false, false, el)),
  };
}

/** The stroke of a group whose children draw none. */
export const NO_STROKE: Readonly<SvgStroke> = Object.freeze({ paint: { kind: 'none' as const }, width: 1 });

/**
 * A `<g>`'s paint for its children and what they take from it: the fill and
 * stroke in effect under it, wherever it or a group above it sets them. `own` is its transform, `ctm` the one it
 * draws its children through.
 */
export function groupPaint(
  el: Element,
  from: GroupPaintFrom,
  style: StyleContext,
  ctm: Matrix,
  own: Matrix,
  gradients: GradientTable,
  onWarn: (m: string) => void,
): { paint: Pick<SvgGroupNode, 'fill' | 'stroke' | 'inherits'>; children: GroupPaintFrom } {
  const children = { fill: from.fill || setsOwnFill(el, style), stroke: from.stroke || setsOwnStroke(el, style) };
  const paint: Pick<SvgGroupNode, 'fill' | 'stroke' | 'inherits'> = {};
  // A box-relative paint `ctm` turns or skews lands differently in each child's box, so each keeps its own.
  // What `ctm` costs a paint is for each child to say, which may keep it in a frame.
  const fill = children.fill ? readPaint(style, 'fill', gradients, onWarn) : undefined;
  if (fill?.kind === 'gradient' && needsBox(fill.paint, ctm)) children.fill = false;
  else if (fill) paint.fill = paintThroughMatrix(fill, ctm);
  const read = children.stroke ? readStroke(style, gradients, onWarn, false, false, false, el) : undefined;
  // A `none` a group sets is stated, as its fill's is: absent, a group says nothing of its stroke. `initial` leaves no value in `style`.
  const none = children.stroke && !read && (style['stroke'] != null || setsOwn(el, 'stroke')) ? NO_STROKE : undefined;
  const stroke = read ? withNonFiniteDash(el, read) : none;
  if (stroke?.paint.kind === 'gradient' && needsBox(stroke.paint.paint, ctm)) children.stroke = false;
  else if (stroke) paint.stroke = strokeThroughMatrix(stroke, ctm);
  // A stroke `own` scales, or a paint it moves, is the group's own, as a leaf's is.
  return { paint: { ...paint, ...inheritsFrom(el, from, style, leafBakeOf(own, fill, stroke)) }, children };
}

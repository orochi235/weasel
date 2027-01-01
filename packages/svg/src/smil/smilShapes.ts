/**
 * What a clip binder needs to know about an element SMIL animates, kept while the document is
 * read: parsing collapses transforms and paint opacities into what each leaf stores, so the facts
 * a sampled value is lowered against are only to be had then.
 */
import { getOwn, setOwn } from '@weasel-js/registry';
import { invert, type Path } from '@weasel-js/geom';
import type { ShapeGeometry } from '../read/lowerLeaf';
import { resolveCurrentColor, setsOwn, type StyleContext } from '../cascade/cascade';
import { isNonScalingStroke, readPaint, readStroke } from '../paint/readPaint';
import { scaleStroke } from '../geometry/metricScale';
import { withDashScale } from '../properties/statedLength';
import { styleAt } from '../cascade/styleAt';
import { readProperty } from '../properties/properties';
import { underlyingValueOf } from '../cascade/underlyingValue';
import type { AnimatedShape, AnimatedTransform, Matrix, SvgAnimatedFrom, SvgAnimatedPaint, SvgLatentStroke } from '../types';
import { insideUse, instanceParentOf } from '../cascade/useInstances';
import { multiply } from '../geometry/transform';
import { contentOffset } from '../references/contentOffset';
import { transformOf } from '../cssAnimation/cssGeometry';
import { tagOf } from '../read/svgTag';
import { idOf } from '../read/elementId';
import { gradientAt, type GradientTable } from '../paint/readGradients';

interface Watch {
  /** Each animated element, with the attributes animated on it (`transform` for an `<animateTransform>`). */
  readonly elements: ReadonlyMap<Element, ReadonlySet<string>>;
  readonly shapes: Record<string, AnimatedShape>;
  readonly transforms: Record<string, AnimatedTransform>;
  /** Each element's `<animateTransform>`s the clip took, in document order, each with whether it adds. */
  readonly stacks: ReadonlyMap<Element, TransformStack>;
  /** The elements a CSS animation moves the transform of. */
  readonly cssMoved: ReadonlySet<Element>;
  /** How much the parse scaled each shape's lengths: the uniform part of the matrix it lowered them through. */
  readonly lengths: Map<Element, number>;
  /** What each shape's `pathLength` scales its dashes by, a copy a `<use>` draws included. */
  readonly dashes: Map<Element, number>;
  /** The elements being read whose own transform is animated and singular, innermost last, each with the matrix above it. */
  readonly singular: { el: Element; above: Matrix }[];
  /** The document's paint servers, whose own opacity a fill or stroke referencing one paints at. */
  readonly gradients?: GradientTable;
}

/** An element's `<animateTransform>`s a clip took, in document order, each with whether it adds. */
export type TransformStack = readonly { type: string; sum: boolean }[];

const watches = new WeakMap<Document, Watch>();

/** Records the elements of `elements` as `noteShape` and `underTransform` reach them in `doc`, an element's transform
 *  with its stack in `stacks`, and in `cssMoved` where a CSS animation moves it. `gradients` resolves a paint server a paint's intrinsic alpha is read from. */
export function watchShapes(
  doc: Document, elements: ReadonlyMap<Element, ReadonlySet<string>>, stacks: ReadonlyMap<Element, TransformStack> = new Map(),
  cssMoved: ReadonlySet<Element> = new Set(), gradients?: GradientTable,
): void {
  if (elements.size > 0) watches.set(doc, { elements, shapes: {}, transforms: {}, stacks, cssMoved, lengths: new Map(), dashes: new Map(), singular: [], gradients });
}

/** Whether SMIL animates `el`'s `attribute` (`transform` for an `<animateTransform>`). */
export function isAnimated(el: Element, attribute: string): boolean {
  return watches.get(el.ownerDocument)?.elements.get(el)?.has(attribute) === true;
}

/** Whether `el`'s `transform` is animated, so the parse keeps it apart from its geometry's rotation. */
export const isTransformAnimated = (el: Element): boolean => isAnimated(el, 'transform');

/** Whether SMIL alone animates `el`'s `transform`: what it moves is the attribute's, whatever CSS sets over it. */
export const isTransformSmilAlone = (el: Element): boolean =>
  isTransformAnimated(el) && watches.get(el.ownerDocument)?.cssMoved.has(el) !== true;

/** Records shape `el` if it is watched: its geometry, the matrix that geometry went through, and its fill rule; and
 *  for any shape, how much that matrix scaled its lengths, for a stroke length an ancestor animates: not at all
 *  where it is `framed`, its stroke drawn under the matrix rather than through it.
 *  A copy a `<use>` draws is not the element, so it records nothing. */
export function noteShape(el: Element, tag: string, geometry: () => ShapeGeometry, matrix: Matrix, evenodd: boolean, framed = false): void {
  const watch = watches.get(el.ownerDocument);
  if (!watch || insideUse()) return;
  watch.lengths.set(el, framed ? 1 : Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2])));
  if (!watch.elements.has(el) || !idOf(el)) return;
  setOwn(watch.shapes, idOf(el), { tag, geometry: geometry(), matrix, ...(evenodd ? { evenodd: true } : {}) });
}

/** Records what shape `el`'s `pathLength` scales its dashes by, for a dash it or an ancestor animates. */
export function noteDashScale(el: Element, scale: number): void {
  watches.get(el.ownerDocument)?.dashes.set(el, scale);
}

/** What `read` reads of `el`, drawn under `above`. Where a clip animates its transform, that is recorded first: the matrix
 *  above it, its own, and how its `<animateTransform>`s stack; and where its own is singular, the shapes read in it keep
 *  their geometry without it (see {@link unbakedOf}). As {@link noteShape}, not for a copy a `<use>` draws. */
export function underTransform<T>(el: Element, above: Matrix, read: () => T): T {
  const watch = watches.get(el.ownerDocument);
  if (!idOf(el) || !watch?.elements.get(el)?.has('transform') || insideUse()) return read();
  const own = transformOf(el);
  const stack = stackOf(el);
  setOwn(watch.transforms, idOf(el), stack.length > 0 ? { above, own, stack } : { above, own });
  if (invert(own)) return read();
  watch.singular.push({ el, above });
  try {
    return read();
  } finally {
    watch.singular.pop();
  }
}

/** Keeps `shape`, shape `el`'s geometry without its own transform, where that is recorded and singular. */
export function noteUnbaked(el: Element, shape: Path): void {
  const record = insideUse() ? undefined : getOwn(watches.get(el.ownerDocument)?.transforms, idOf(el));
  if (record && !invert(record.own)) record.unbaked = shape;
}

/** Whether `el` is an element a clip moves, rather than a copy of one, so one node has to stand for it. */
export const isAnimatedElement = (el: Element): boolean =>
  !insideUse() && watches.get(el.ownerDocument)?.elements.has(el) === true;

/** For shape `el` in an element whose animated transform is singular, its geometry as `lower` lowers it through the
 *  matrix above that element and every transform between, its own included, keeping an `evenodd` fill rule: what that
 *  element's samples move, as the collapsed geometry the parse keeps cannot be. Undefined elsewhere. */
export function unbakedOf(el: Element, lower: (m: Matrix) => Path | null, evenodd: boolean): Path | undefined {
  const m = matrixPast(el);
  const path = m && lower(m);
  if (!path) return undefined;
  return evenodd && path.kind === 'polygon' ? { ...path, fillRule: 'evenodd' } : path;
}

/** Every transform above `el` and its own, but for the singular animated one of the innermost element around it that has
 *  one; undefined where none does. */
function matrixPast(el: Element): Matrix | undefined {
  const scope = watches.get(el.ownerDocument)?.singular.filter((s) => s.el !== el).at(-1);
  if (!scope) return undefined;
  const offset = (at: Element): Matrix => contentOffset(at, styleAt(at), () => {});
  let m = transformOf(el);
  let at = instanceParentOf(el);
  for (; at && at !== scope.el; at = instanceParentOf(at)) m = multiply(multiply(transformOf(at), offset(at)), m);
  return multiply(multiply(scope.above, offset(scope.el)), m);
}

/** The transforms a text or an image `el` is drawn through but for a singular animated one, its own or that of an element
 *  around it: where that element's samples start from. Undefined where no such one reaches it. */
export function matrixPastSingular(el: Element): Matrix | undefined {
  const last = watches.get(el.ownerDocument)?.singular.at(-1);
  return last?.el === el ? last.above : matrixPast(el);
}

/** `el`'s `<animateTransform>`s the clip took, as `watchShapes` was given them. */
function stackOf(el: Element): { type: string; sum: boolean }[] {
  return [...(watches.get(el.ownerDocument)?.stacks.get(el) ?? [])];
}

/** What was recorded in `doc`, which stops watching it. */
export function takeShapes(doc: Document): { shapes?: Readonly<Record<string, AnimatedShape>>; transforms?: Readonly<Record<string, AnimatedTransform>> } {
  const watch = watches.get(doc);
  watches.delete(doc);
  if (!watch) return {};
  return {
    ...(Object.keys(watch.shapes).length > 0 ? { shapes: watch.shapes } : {}),
    ...(Object.keys(watch.transforms).length > 0 ? { transforms: watch.transforms } : {}),
  };
}

/** The alpha `el` paints its `attr` at before `fill-opacity` or `stroke-opacity` multiplies in: its color's own, or a
 *  paint server's own opacity (a pattern's picture may carry one), or the fallback color's where the reference names
 *  nothing; 1 for none. */
function colorAlphaOf(el: Element, attr: 'fill' | 'stroke', gradients: GradientTable | undefined): number {
  const style = styleAt(el);
  const raw = resolveCurrentColor(style[attr] ?? null, style);
  const paint = raw == null ? undefined : readProperty(attr, raw);
  if (paint?.kind === 'solid') return paint.alpha;
  if (paint?.kind !== 'ref') return 1;
  const server = gradients && paint.id !== null && gradientAt(gradients, paint.id)?.paint;
  if (server) return server.opacity ?? 1;
  return paint.fallback?.kind === 'solid' ? paint.fallback.alpha : 1;
}

/** The stroke `el` would draw in a color, its lengths times `scale` and its dashes `dashScale` too, where its `stroke` paints nothing; undefined
 *  where it paints one already. */
function latentStrokeOf(el: Element, scale: number, dashScale: number, gradients: GradientTable = new Map()): SvgLatentStroke | undefined {
  const style = styleAt(el);
  if (readPaint(style, 'stroke', gradients, () => {}, true).kind !== 'none') return undefined;
  const colored: StyleContext = { ...style, stroke: 'black' };
  const stroke = readStroke(colored, new Map(), () => {}, isNonScalingStroke(el, tagOf(el) === 'text' ? 'text' : 'shape'), false, false, el);
  if (!stroke) return undefined;
  const { width, cap, join, dash, dashOffset, miterLimit } = scaleStroke(withDashScale(stroke, dashScale), scale);
  return { width, ...(cap ? { cap } : {}), ...(join ? { join } : {}), ...(dash ? { dash } : {}), ...(dashOffset ? { dashOffset } : {}), ...(miterLimit !== undefined ? { miterLimit } : {}) };
}

const PAINTS: readonly SvgAnimatedPaint[] = ['fill', 'stroke', 'fill-opacity', 'stroke-opacity', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset'];
/** The paints whose lengths the parse scaled: a stroke's width, dashes, and the initial width of a stroke `none` left. */
const LENGTHS: ReadonlySet<SvgAnimatedPaint> = new Set(['stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset']);

/** For each paint property, the animated element `el` takes it from: itself, or the nearest
 *  element above it that sets it, where that one's is animated. Undefined where none is. A copy a `<use>` draws
 *  takes it as the copy inherits: through the elements down to the one referenced, then the `<use>` and up. */
export function animatedFromOf(el: Element): SvgAnimatedFrom | undefined {
  return fromOf(el, PAINTS);
}

/** The paint opacities of {@link animatedFromOf}, for the letters of a run `el` holds where the run paints a
 *  fill or stroke of its own: `fill` and `stroke` say which. `k` is the static opacity the run is faded by
 *  besides, which each `alpha` takes in, so the alpha is all the run's paint shows but the animated value. */
export function paintOpacitiesFromOf(el: Element, paints: { fill: boolean; stroke: boolean }, k: number): SvgAnimatedFrom | undefined {
  const props: SvgAnimatedPaint[] = [...(paints.fill ? ['fill-opacity' as const] : []), ...(paints.stroke ? ['stroke-opacity' as const] : [])];
  const out = props.length > 0 ? fromOf(el, props) : undefined;
  if (!out || k === 1) return out;
  for (const prop of props) {
    const from = out[prop];
    if (from) out[prop] = { ...from, alpha: (from.alpha ?? 1) * k };
  }
  return out;
}

function fromOf(el: Element, props: readonly SvgAnimatedPaint[]): SvgAnimatedFrom | undefined {
  const watch = watches.get(el.ownerDocument);
  if (!watch) return undefined;
  let out: SvgAnimatedFrom | undefined;
  for (const prop of props) {
    for (let at: Element | null = el; at; at = instanceParentOf(at)) {
      const animated = watch.elements.get(at)?.has(prop) === true;
      if (!animated && !setsOwn(at, prop)) continue;
      if (animated && idOf(at)) {
        const opacity = prop === 'fill-opacity' || prop === 'stroke-opacity';
        const value = opacity ? readProperty(prop, underlyingValueOf(at, prop)) ?? 1 : 1;
        const color = prop === 'fill' || prop === 'stroke' ? prop : opacity ? (prop === 'fill-opacity' ? 'fill' : 'stroke') : null;
        const scale = LENGTHS.has(prop) ? watch.lengths.get(el) : undefined;
        const dashScale = watch.dashes.get(el) ?? 1;
        const dashes = prop === 'stroke-dasharray' || prop === 'stroke-dashoffset';
        out ??= {};
        const latent = prop === 'stroke' ? latentStrokeOf(el, scale ?? 1, dashScale, watch.gradients) : undefined;
        out[prop] = {
          id: idOf(at), value, ...(color ? { alpha: colorAlphaOf(el, color, watch.gradients) } : {}), ...(scale !== undefined ? { scale } : {}),
          ...(dashes && dashScale !== 1 ? { dashScale } : {}), ...(latent ? { latent } : {}),
        };
      }
      break;
    }
  }
  return out;
}

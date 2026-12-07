/**
 * What a clip binder needs to know about an element SMIL animates, kept while the document is
 * read: parsing collapses transforms and paint opacities into what each leaf stores, so the facts
 * a sampled value is lowered against are only to be had then.
 */
import { setOwn } from '@weasel-js/registry';
import { invert, type Path } from '@weasel-js/geom';
import type { ShapeGeometry } from './lowerLeaf';
import { resolveCurrentColor, setsOwn } from './cascade';
import { styleAt } from './styleAt';
import { readProperty } from './properties';
import { underlyingValueOf } from './underlyingValue';
import type { AnimatedShape, AnimatedTransform, Matrix, SvgAnimatedFrom, SvgAnimatedPaint } from './types';
import { insideUse, instanceParentOf } from './useInstances';

interface Watch {
  /** Each animated element, with the attributes animated on it (`transform` for an `<animateTransform>`). */
  readonly elements: ReadonlyMap<Element, ReadonlySet<string>>;
  readonly shapes: Record<string, AnimatedShape>;
  readonly transforms: Record<string, AnimatedTransform>;
  /** Each element's `<animateTransform>`s the clip took, in document order, each with whether it adds. */
  readonly stacks: ReadonlyMap<Element, TransformStack>;
  /** How much the parse scaled each shape's lengths: the uniform part of the matrix it lowered them through. */
  readonly lengths: Map<Element, number>;
}

/** An element's `<animateTransform>`s a clip took, in document order, each with whether it adds. */
export type TransformStack = readonly { type: string; sum: boolean }[];

const watches = new WeakMap<Document, Watch>();

/** Records the elements of `elements` as `noteShape` and `noteTransform` reach them in `doc`, an element's transform
 *  with its stack in `stacks`. */
export function watchShapes(doc: Document, elements: ReadonlyMap<Element, ReadonlySet<string>>, stacks: ReadonlyMap<Element, TransformStack> = new Map()): void {
  if (elements.size > 0) watches.set(doc, { elements, shapes: {}, transforms: {}, stacks, lengths: new Map() });
}

/** Whether SMIL animates `el`'s `attribute` (`transform` for an `<animateTransform>`). */
export function isAnimated(el: Element, attribute: string): boolean {
  return watches.get(el.ownerDocument)?.elements.get(el)?.has(attribute) === true;
}

/** Whether `el`'s `transform` is animated, so the parse keeps it apart from its geometry's rotation. */
export const isTransformAnimated = (el: Element): boolean => isAnimated(el, 'transform');

/** Records shape `el` if it is watched: its geometry, the matrix that geometry went through, and its fill rule; and
 *  for any shape, how much that matrix scaled its lengths, for a stroke length an ancestor animates.
 *  A copy a `<use>` draws is not the element, so it records nothing. */
export function noteShape(el: Element, tag: string, geometry: () => ShapeGeometry, matrix: Matrix, evenodd: boolean): void {
  const watch = watches.get(el.ownerDocument);
  if (!watch || insideUse()) return;
  watch.lengths.set(el, Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2])));
  if (!watch.elements.has(el) || !el.id) return;
  setOwn(watch.shapes, el.id, { tag, geometry: geometry(), matrix, ...(evenodd ? { evenodd: true } : {}) });
}

/** Records `el`'s transform if it is animated: the matrix above it, its own, and how its `<animateTransform>`s stack;
 *  for a shape, `shape` is its geometry through `above` alone, kept where `own` is singular.
 *  As {@link noteShape}, not for a copy a `<use>` draws. */
export function noteTransform(el: Element, above: Matrix, own: Matrix, shape?: Path): void {
  const watch = watches.get(el.ownerDocument);
  if (!el.id || !watch?.elements.get(el)?.has('transform') || insideUse()) return;
  const stack = stackOf(el);
  const record: AnimatedTransform = stack.length > 0 ? { above, own, stack } : { above, own };
  if (shape && !invert(own)) record.unbaked = shape;
  setOwn(watch.transforms, el.id, record);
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

/** The alpha of the color `el` paints its `attr` in, 1 for a paint server or none. */
function colorAlphaOf(el: Element, attr: 'fill' | 'stroke'): number {
  const style = styleAt(el);
  const raw = resolveCurrentColor(style[attr] ?? null, style);
  const paint = raw == null ? undefined : readProperty(attr, raw);
  return paint?.kind === 'solid' ? paint.alpha : 1;
}

const PAINTS: readonly SvgAnimatedPaint[] = ['fill', 'stroke', 'fill-opacity', 'stroke-opacity', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset'];
/** The paints whose lengths the parse scaled: a stroke's width, dashes, and the initial width of a stroke `none` left. */
const LENGTHS: ReadonlySet<SvgAnimatedPaint> = new Set(['stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset']);

/** For each paint property, the animated element `el` takes it from: itself, or the nearest
 *  element above it that sets it, where that one's is animated. Undefined where none is. A copy a `<use>` draws
 *  takes it as the copy inherits: through the elements down to the one referenced, then the `<use>` and up. */
export function animatedFromOf(el: Element): SvgAnimatedFrom | undefined {
  const watch = watches.get(el.ownerDocument);
  if (!watch) return undefined;
  let out: SvgAnimatedFrom | undefined;
  for (const prop of PAINTS) {
    for (let at: Element | null = el; at; at = instanceParentOf(at)) {
      const animated = watch.elements.get(at)?.has(prop) === true;
      if (!animated && !setsOwn(at, prop)) continue;
      if (animated && at.id) {
        const opacity = prop === 'fill-opacity' || prop === 'stroke-opacity';
        const value = opacity ? readProperty(prop, underlyingValueOf(at, prop)) ?? 1 : 1;
        const color = prop === 'fill' || prop === 'stroke' ? prop : opacity ? (prop === 'fill-opacity' ? 'fill' : 'stroke') : null;
        const scale = LENGTHS.has(prop) ? watch.lengths.get(el) : undefined;
        out ??= {};
        out[prop] = { id: at.id, value, ...(color ? { alpha: colorAlphaOf(el, color) } : {}), ...(scale !== undefined ? { scale } : {}) };
      }
      break;
    }
  }
  return out;
}

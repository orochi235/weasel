/**
 * What a clip binder needs to know about an element SMIL animates, kept while the document is
 * read: parsing collapses transforms and paint opacities into what each leaf stores, so the facts
 * a sampled value is lowered against are only to be had then.
 */
import { setOwn } from '@weasel-js/registry';
import { invert, type Path } from '@weasel-js/geom';
import type { ShapeGeometry } from './lowerLeaf';
import { ownValue, setsOwn } from './cascade';
import type { AnimatedShape, AnimatedTransform, Matrix, SvgAnimatedFrom, SvgAnimatedPaint } from './types';
import { taggedIn } from './svgTag';
import { insideUse } from './use';
import { addsOf, smilTargetOf } from './smilElement';

interface Watch {
  /** Each animated element, with the attributes animated on it (`transform` for an `<animateTransform>`). */
  readonly elements: ReadonlyMap<Element, ReadonlySet<string>>;
  readonly shapes: Record<string, AnimatedShape>;
  readonly transforms: Record<string, AnimatedTransform>;
}

const watches = new WeakMap<Document, Watch>();

/** Records the elements of `elements` as `noteShape` and `noteTransform` reach them in `doc`. */
export function watchShapes(doc: Document, elements: ReadonlyMap<Element, ReadonlySet<string>>): void {
  if (elements.size > 0) watches.set(doc, { elements, shapes: {}, transforms: {} });
}

/** Whether SMIL animates `el`'s `attribute` (`transform` for an `<animateTransform>`). */
export function isAnimated(el: Element, attribute: string): boolean {
  return watches.get(el.ownerDocument)?.elements.get(el)?.has(attribute) === true;
}

/** Whether `el`'s `transform` is animated, so the parse keeps it apart from its geometry's rotation. */
export const isTransformAnimated = (el: Element): boolean => isAnimated(el, 'transform');

/** Records shape `el` if it is watched: its geometry, the matrix that geometry went through, and its fill rule.
 *  A copy a `<use>` draws is not the element, so it records nothing. */
export function noteShape(el: Element, tag: string, geometry: () => ShapeGeometry, matrix: Matrix, evenodd: boolean): void {
  const watch = watches.get(el.ownerDocument);
  if (!watch?.elements.has(el) || !el.id || insideUse()) return;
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

/** `el`'s `<animateTransform>` types in document order, each once at its last, with whether it adds. */
function stackOf(el: Element): { type: string; sum: boolean }[] {
  const doc = el.ownerDocument;
  const byType = new Map<string, boolean>();
  for (const a of taggedIn(doc, 'animatetransform')) {
    if (smilTargetOf(a) !== el) continue;
    const type = a.getAttribute('type') ?? 'translate';
    byType.delete(type);
    byType.set(type, addsOf(a).sum);
  }
  return [...byType].map(([type, sum]) => ({ type, sum }));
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

const PAINTS: readonly SvgAnimatedPaint[] = ['fill', 'stroke', 'fill-opacity', 'stroke-opacity', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset'];

/** For each paint property, the animated element `el` takes it from: itself, or the nearest
 *  element above it that sets it, where that one's is animated. Undefined where none is. */
export function animatedFromOf(el: Element): SvgAnimatedFrom | undefined {
  const watch = watches.get(el.ownerDocument);
  if (!watch) return undefined;
  let out: SvgAnimatedFrom | undefined;
  for (const prop of PAINTS) {
    for (let at: Element | null = el; at; at = at.parentElement) {
      const animated = watch.elements.get(at)?.has(prop) === true;
      if (!animated && !setsOwn(at, prop)) continue;
      if (animated && at.id) {
        const value = prop === 'fill-opacity' || prop === 'stroke-opacity' ? ownValue(at, prop) ?? 1 : 1;
        out ??= {};
        out[prop] = { id: at.id, value };
      }
      break;
    }
  }
  return out;
}

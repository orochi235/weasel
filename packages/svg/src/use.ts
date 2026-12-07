/** `<use>`: drawing the element it references in its place. */

import type { Matrix, SvgNode } from './types';
import { multiply, parseTransform } from './transform';
import { readLength } from './lengths';
import { imageHref } from './readImage';
import { deriveStyle, ownValue, type StyleContext } from './cascade';
import { fontSizeOf } from './fontSize';
import { tagOf } from './svgTag';

type Draw = (target: Element, ctm: Matrix, style: StyleContext) => SvgNode | SvgNode[] | null;

/** The `<use>` elements being drawn now, outermost first: one met again is a reference cycle. */
const drawing: Element[] = [];
/** The element each of `drawing` references. */
const targets: Element[] = [];

/**
 * How many elements a document's `<use>` references may draw in all. References nest, so a few dozen
 * elements each using the one before twice would otherwise draw billions.
 */
export const USE_ELEMENT_BUDGET = 100_000;

/** What each document has left of {@link USE_ELEMENT_BUDGET}; negative once a reference has been refused for it. */
const budgets = new WeakMap<Document, number>();

/** The user space `el` draws its target in: its transform, then its `x` and `y`. */
export function spaceOfUse(el: Element, ctm: Matrix, style: StyleContext, onWarn: (m: string) => void): Matrix {
  const em = fontSizeOf(deriveStyle(style, el));
  const at: Matrix = [1, 0, 0, 1, readLength(el, 'x', 'x', 0, onWarn, em), readLength(el, 'y', 'y', 0, onWarn, em)];
  return multiply(multiply(ctm, parseTransform(el.getAttribute('transform'), onWarn)), at);
}

/** Whether a `<use>` is being drawn: what is read now is a copy of its target, not the element. */
export const insideUse = (): boolean => drawing.length > 0;

/** `el`'s parent as the copy being drawn inherits: the `<use>` drawing it, for the element a `<use>` references. */
export function instanceParentOf(el: Element): Element | null {
  const at = targets.lastIndexOf(el);
  return at >= 0 ? drawing[at] : el.parentElement;
}

/**
 * What `el` draws: its target under `el`'s transform, moved by its `x` and `y`,
 * inheriting from `el` rather than from where the target sits. A `<symbol>`
 * draws its children, hidden ones only under `keepHidden`. `draw` lowers one element.
 */
export function parseUse(
  el: Element, ctm: Matrix, style: StyleContext, draw: Draw, onWarn: (m: string) => void, keepHidden = false,
): SvgNode | SvgNode[] | null {
  const href = imageHref(el)?.trim();
  const target = href?.startsWith('#') ? el.ownerDocument.getElementById(href.slice(1)) : null;
  if (!target) {
    onWarn(`<use> references ${href ?? 'nothing'}, which the document does not define`);
    return null;
  }
  if (drawing.includes(el) || target.contains(el)) {
    onWarn(`<use> referencing #${target.id} is part of a reference cycle; it is not drawn`);
    return null;
  }
  const m = spaceOfUse(el, ctm, style, onWarn);
  const inner = deriveStyle(style, el);
  // `draw` drops or keeps a hidden target as it would any element; a symbol's children are drawn without it, so here.
  const symbol = tagOf(target) === 'symbol';
  const hiddenSymbol = symbol && ownValue(target, 'display') === 'none';
  if (hiddenSymbol && !keepHidden) return null;
  const doc = el.ownerDocument;
  const left = budgets.get(doc) ?? USE_ELEMENT_BUDGET;
  const cost = 1 + target.getElementsByTagName('*').length;
  if (cost > left) {
    if (left >= 0) {
      onWarn(`<use> references would draw more than ${USE_ELEMENT_BUDGET} elements; #${target.id} and every reference after it are not drawn`);
    }
    budgets.set(doc, -1);
    return null;
  }
  budgets.set(doc, left - cost);
  drawing.push(el);
  targets.push(target);
  try {
    if (!symbol) return draw(target, m, inner);
    if (target.hasAttribute('viewBox')) onWarn('<symbol> viewBox is not modeled; its children are not rescaled');
    const symbolStyle = deriveStyle(inner, target);
    const drawn = Array.from(target.children).flatMap((c) => draw(c, m, symbolStyle) ?? []);
    if (hiddenSymbol) for (const n of drawn) n.hidden = true;
    return drawn;
  } finally {
    drawing.pop();
    targets.pop();
  }
}

/** `<use>`: drawing the element it references in its place. */

import type { Matrix, SvgNode } from '../types';
import { multiply } from '../geometry/transform';
import { contentOffset } from './contentOffset';
import { enterViewport } from './viewport';
import { transformOf } from '../cssAnimation/cssGeometry';
import { noteDropped } from '../cascade/dropped';
import { hrefElement } from './fragment';
import { ownOf } from '../cascade/own';
import { clipFor, type ClipTable } from './readClips';
import { imageHref } from '../read/readImage';
import { deriveStyle, type StyleContext } from '../cascade/cascade';
import { tagOf } from '../read/svgTag';
import { conditionsHold, drawnChildren } from '../cascade/conditional';
import { isPassedOver, leavesOutHidden, shownByDisplay, undisplayed } from '../read/hiddenElement';
import { IGNORED_TAGS } from '../read/lowerLeaf';
import { contentPaintFrom, type GroupPaintFrom } from '../paint/groupPaint';
import type { GradientTable } from '../paint/readGradients';
import { enterUse, isUseCycle, leaveUse } from '../cascade/useInstances';

/** Lowers one element drawn in a copy, taking from its group the paint `from` says, its paint servers in `gradients`. */
type Draw = (target: Element, ctm: Matrix, style: StyleContext, from: GroupPaintFrom, gradients: GradientTable) => SvgNode | SvgNode[] | null;

/**
 * How many elements a document's `<use>` references may draw in all. References nest, so a few dozen
 * elements each using the one before twice would otherwise draw billions.
 */
export const USE_ELEMENT_BUDGET = 100_000;

/** What each document has left of {@link USE_ELEMENT_BUDGET}; negative once a reference has been refused for it. */
const budgets = new WeakMap<Document, number>();

/** `el`'s own transform, then its `x` and `y`: what it draws its target through, in the space it sits in. */
function ownSpaceOfUse(el: Element, style: StyleContext, onWarn: (m: string) => void): Matrix {
  return multiply(transformOf(el, onWarn), contentOffset(el, deriveStyle(style, el), onWarn));
}

/** The user space `el` draws its target in: its transform, then its `x` and `y`. */
export function spaceOfUse(el: Element, ctm: Matrix, style: StyleContext, onWarn: (m: string) => void): Matrix {
  return multiply(ctm, ownSpaceOfUse(el, style, onWarn));
}

/** The paint servers and what the `<use>` takes from the group around it, for {@link parseUse}. */
export interface UseContext {
  from: GroupPaintFrom;
  gradients: GradientTable;
  clips: ClipTable;
  keepHidden: boolean;
}

/**
 * What `el` draws: its target under `el`'s transform, moved by its `x` and `y`,
 * inheriting from `el` rather than from where the target sits. A `<symbol>`
 * draws its children through its own transform, `x` and `y`, clip, and opacity, when its conditions hold, hidden ones only under
 * `keepHidden`. `draw` lowers one element.
 */
export function parseUse(
  el: Element, ctm: Matrix, style: StyleContext, at: UseContext, draw: Draw, onWarn: (m: string) => void,
): SvgNode | SvgNode[] | null {
  const href = imageHref(el)?.trim();
  const target = hrefElement(el);
  if (!target) {
    onWarn(`<use> references ${href ?? 'nothing'}, which the document does not define`);
    return null;
  }
  if (isUseCycle(el, target)) {
    onWarn(`<use> referencing #${target.id} is part of a reference cycle; it is not drawn`);
    return null;
  }
  const own = ownSpaceOfUse(el, style, onWarn);
  const m = multiply(ctm, own);
  const inner = deriveStyle(style, el);
  const from = contentPaintFrom(el, at.from, inner, own, at.gradients);
  // `draw` drops or keeps a hidden or failing target as it would any element; a symbol's children are drawn without it, so here.
  const symbol = tagOf(target) === 'symbol';
  if (symbol && !conditionsHold(target)) return null;
  enterUse(el, target);
  try {
    const hiddenSymbol = symbol && undisplayed(target);
    if (hiddenSymbol && leavesOutHidden(target, at.keepHidden)) return null;
    if (!spend(el.ownerDocument, target, at.keepHidden, onWarn)) return null;
    if (!symbol) return draw(target, m, inner, from, at.gradients);
    const drawn = drawSymbol(target, m, inner, from, at, draw, onWarn);
    if (!drawn) return null;
    const placed = shownByDisplay(target, inner, drawn);
    if (hiddenSymbol && placed === drawn) for (const n of drawn) n.hidden = true;
    return placed;
  } finally {
    leaveUse();
  }
}

/** A `<symbol>`'s children, in its viewport, through its own transform and under its own paint, clip, and opacity; null
 *  where that viewport has no area. */
function drawSymbol(
  symbol: Element, ctm: Matrix, style: StyleContext, from: GroupPaintFrom, { gradients, clips }: Pick<UseContext, 'gradients' | 'clips'>, draw: Draw,
  onWarn: (m: string) => void,
): SvgNode[] | null {
  if (symbol.hasAttribute('viewBox')) onWarn('<symbol> viewBox is not modeled; its children are not rescaled');
  const symbolStyle = deriveStyle(style, symbol);
  const viewport = enterViewport(symbol, symbolStyle, gradients, onWarn);
  if (!viewport) return null;
  const { offset, paints } = viewport;
  const own = multiply(transformOf(symbol, onWarn), offset);
  noteDropped(symbol, 'symbol', symbolStyle);
  const childFrom = contentPaintFrom(symbol, from, symbolStyle, own, gradients, paints);
  const m = multiply(ctm, own);
  const drawn = Array.from(symbol.children).flatMap((c) => draw(c, m, symbolStyle, childFrom, paints) ?? []);
  const opacity = ownOf(symbol, 'symbol', 'opacity');
  const clip = clipFor(symbol, 'symbol', m, clips, onWarn);
  return opacity == null && !clip ? drawn : [{ kind: 'group', children: drawn, ...(clip ? { clip } : {}), ...(opacity != null ? { opacity } : {}) }];
}

/** How many elements drawing `target` walks, itself included: those under one the walk leaves out are not counted, and what
 *  a `<use>` in it draws is that one's to count. */
function drawnCount(target: Element, keepHidden: boolean): number {
  const leftOut = (el: Element): boolean => IGNORED_TAGS.has(tagOf(el)) || isPassedOver(el) || (undisplayed(el) && leavesOutHidden(el, keepHidden));
  // A symbol is drawn by its `<use>`, which has asked whether it is hidden.
  if (tagOf(target) !== 'symbol' && leftOut(target)) return 0;
  /** The one child each `<switch>` draws; null for none. */
  const chosen = new Map<Element, Element | null>();
  const all = [target, ...Array.from(target.getElementsByTagName('*'))];
  let count = 0;
  for (let i = 0; i < all.length;) {
    const el = all[i];
    const only = chosen.get(el.parentElement!);
    if (i > 0 && (leftOut(el) || (only !== undefined && only !== el))) {
      i += 1 + el.getElementsByTagName('*').length;
      continue;
    }
    if (tagOf(el) === 'switch') chosen.set(el, drawnChildren(el, () => {})[0] ?? null);
    count++;
    i++;
  }
  return count;
}

/**
 * Take what drawing `target` costs from its document's {@link USE_ELEMENT_BUDGET}: false, warned once, where that is
 * more than is left. Once a reference has been refused, every later one is, without counting what it would draw.
 */
function spend(doc: Document, target: Element, keepHidden: boolean, onWarn: (m: string) => void): boolean {
  const left = budgets.get(doc) ?? USE_ELEMENT_BUDGET;
  if (left < 0) return false;
  const cost = Math.max(1, drawnCount(target, keepHidden));
  if (cost > left) {
    onWarn(`<use> references would draw more than ${USE_ELEMENT_BUDGET} elements; #${target.id} and every reference after it are not drawn`);
    budgets.set(doc, -1);
    return false;
  }
  budgets.set(doc, left - cost);
  return true;
}

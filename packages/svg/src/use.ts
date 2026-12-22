/** `<use>`: drawing the element it references in its place. */

import type { Matrix, SvgNode } from './types';
import { multiply } from './transform';
import { transformOf } from './cssGeometry';
import { noteDropped } from './dropped';
import { ownOf } from './own';
import { clipFor, type ClipTable } from './readClips';
import { readLength } from './lengths';
import { imageHref } from './readImage';
import { deriveStyle, type StyleContext } from './cascade';
import { fontSizeOf } from './fontSize';
import { tagOf } from './svgTag';
import { conditionsHold } from './conditional';
import { contentPaintFrom, type GroupPaintFrom } from './groupPaint';
import type { GradientTable } from './readGradients';
import { enterUse, isDrawingUse, isInstanceAncestor, leaveUse } from './useInstances';

/** Lowers one element drawn in a copy, taking from its group the paint `from` says. */
type Draw = (target: Element, ctm: Matrix, style: StyleContext, from: GroupPaintFrom) => SvgNode | SvgNode[] | null;

/**
 * How many elements a document's `<use>` references may draw in all. References nest, so a few dozen
 * elements each using the one before twice would otherwise draw billions.
 */
export const USE_ELEMENT_BUDGET = 100_000;

/** What each document has left of {@link USE_ELEMENT_BUDGET}; negative once a reference has been refused for it. */
const budgets = new WeakMap<Document, number>();

/** `el`'s own transform, then its `x` and `y`: what it draws its target through, in the space it sits in. */
function ownSpaceOfUse(el: Element, style: StyleContext, onWarn: (m: string) => void): Matrix {
  const em = fontSizeOf(deriveStyle(style, el));
  const at: Matrix = [1, 0, 0, 1, readLength(el, 'x', 'x', 0, onWarn, em), readLength(el, 'y', 'y', 0, onWarn, em)];
  return multiply(transformOf(el, onWarn), at);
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
 * draws its children through its own transform, clip, and opacity, when its conditions hold, hidden ones only under
 * `keepHidden`. `draw` lowers one element.
 */
export function parseUse(
  el: Element, ctm: Matrix, style: StyleContext, at: UseContext, draw: Draw, onWarn: (m: string) => void,
): SvgNode | SvgNode[] | null {
  const href = imageHref(el)?.trim();
  const target = href?.startsWith('#') ? el.ownerDocument.getElementById(href.slice(1)) : null;
  if (!target) {
    onWarn(`<use> references ${href ?? 'nothing'}, which the document does not define`);
    return null;
  }
  if (isDrawingUse(el) || target.contains(el) || isInstanceAncestor(target, el)) {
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
    const hiddenSymbol = symbol && ownOf(target, 'symbol', 'display') === 'none';
    if (hiddenSymbol && !at.keepHidden) return null;
    if (!spend(el.ownerDocument, target, onWarn)) return null;
    if (!symbol) return draw(target, m, inner, from);
    const drawn = drawSymbol(target, m, inner, from, at, draw, onWarn);
    if (hiddenSymbol) for (const n of drawn) n.hidden = true;
    return drawn;
  } finally {
    leaveUse();
  }
}

/** A `<symbol>`'s children, through its own transform and under its own paint, clip, and opacity. */
function drawSymbol(
  symbol: Element, ctm: Matrix, style: StyleContext, from: GroupPaintFrom, { gradients, clips }: Pick<UseContext, 'gradients' | 'clips'>, draw: Draw,
  onWarn: (m: string) => void,
): SvgNode[] {
  if (symbol.hasAttribute('viewBox')) onWarn('<symbol> viewBox is not modeled; its children are not rescaled');
  const own = transformOf(symbol, onWarn);
  const symbolStyle = deriveStyle(style, symbol);
  noteDropped(symbol, 'symbol', symbolStyle);
  const childFrom = contentPaintFrom(symbol, from, symbolStyle, own, gradients);
  const m = multiply(ctm, own);
  const drawn = Array.from(symbol.children).flatMap((c) => draw(c, m, symbolStyle, childFrom) ?? []);
  const opacity = ownOf(symbol, 'symbol', 'opacity');
  const clip = clipFor(symbol, 'symbol', m, clips, onWarn);
  return opacity == null && !clip ? drawn : [{ kind: 'group', children: drawn, ...(clip ? { clip } : {}), ...(opacity != null ? { opacity } : {}) }];
}

/**
 * Take what drawing `target` costs from its document's {@link USE_ELEMENT_BUDGET}: false, warned once, where that is
 * more than is left. Once a reference has been refused, every later one is, without counting what it would draw.
 */
function spend(doc: Document, target: Element, onWarn: (m: string) => void): boolean {
  const left = budgets.get(doc) ?? USE_ELEMENT_BUDGET;
  if (left < 0) return false;
  const cost = 1 + target.getElementsByTagName('*').length;
  if (cost > left) {
    onWarn(`<use> references would draw more than ${USE_ELEMENT_BUDGET} elements; #${target.id} and every reference after it are not drawn`);
    budgets.set(doc, -1);
    return false;
  }
  budgets.set(doc, left - cost);
  return true;
}

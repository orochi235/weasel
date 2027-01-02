/** The box an element is drawn in, in its own user space: SVG 2's bounding box, of its fill alone or with its strokes. */
import { boundsOfPath, boundsOfPaths, invert, multiply, rectPath, transformPath, type Affine, type Path, type Rect } from '@weasel-js/geom';
import { strokeToPath } from '@weasel-js/stroke';
import type { Stroke } from '@weasel-js/paint';
import { conditionsHold, drawnChildren } from '../cascade/conditional';
import { styleAt } from '../cascade/styleAt';
import { underlyingValueOf } from '../cascade/underlyingValue';
import { enterUse, isUseCycle, leaveUse } from '../cascade/useInstances';
import { coreStroke, isNonScalingStroke, readStroke } from '../paint/readPaint';
import { hasEmptyViewport, isOutermostSvg, readLength } from '../properties/lengths';
import { isPassedOver, undisplayed } from '../read/hiddenElement';
import { lowerLeaf, SUPPORTED_LEAF_TAGS } from '../read/lowerLeaf';
import { nested } from '../read/nestingLimit';
import { tagOf } from '../read/svgTag';
import { contentOffset } from '../references/contentOffset';
import { hrefElement } from '../references/fragment';
import { shownText } from '../textRead/nestedTspans';
import { linearToRoot, transformOf } from './cssGeometry';

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
const quiet = (): void => {};
const CONTAINERS = new Set(['g', 'a', 'switch', 'svg']);

/** How many elements one box is measured from, a `<use>`'s copies and the boxes of transforms within it counted: references
 *  nest, so a few could copy billions. */
const ELEMENT_BUDGET = 100_000;
/** How far, as a share of a shape's size, its stroke's outline may cut across a curve. */
const FLATNESS = 1e-4;

/** What a box is measured from: the paths so far, whether strokes count, and whether it draws a text, which has no box here. */
interface Measure { paths: Path[]; stroke: boolean; text: boolean }

/** What is read in one copy a `<use>` draws, or in none: each element's own transform, what those whose boxes were asked
 *  for draw in their own space, by their fills alone and with their strokes, and the copies drawn within it. */
interface Copy { transforms: Map<Element, Affine>; fills: Map<Element, Measure>; strokes: Map<Element, Measure>; within: Map<Element, Copy> }
const newCopy = (): Copy => ({ transforms: new Map(), fills: new Map(), strokes: new Map(), within: new Map() });

/** What one measurement and those it asks for on the way share: an element's transform may turn on a box of its own, so
 *  without it each level of them would measure all below it twice. `left` is how many elements may still be visited. */
interface Shared { left: number; copy: Copy }
let shared: Shared | null = null;

/** `el`'s own transform, read once in each copy. */
function ownTransform(el: Element, { copy: { transforms } }: Shared): Affine {
  const known = transforms.get(el);
  if (known) return known;
  const m = transformOf(el);
  transforms.set(el, m);
  return m;
}

/** The stroke `el` draws around its shape, solid and with no markers, as SVG measures it; null for none. */
function solidStrokeOf(el: Element): Stroke | null {
  const stroke = underlyingValueOf(el, 'stroke');
  if (stroke === null || stroke.trim().toLowerCase() === 'none') return null;
  // The paint is any, since only what it covers is asked.
  const read = coreStroke(readStroke({ ...styleAt(el), stroke: 'black' }, new Map(), quiet, false, false, false, el));
  if (!read) return null;
  const { paint, width, cap, join, miterLimit } = read;
  return { paint, width, ...(cap ? { cap } : {}), ...(join ? { join } : {}), ...(miterLimit !== undefined ? { miterLimit } : {}) };
}

/** What `stroke` covers around `path`, shape `el`'s own: a non-scaling one outlined in the outermost `<svg>`'s space and
 *  brought back; null where that space is one the shape collapses in. */
function strokeOutline(el: Element, path: Path, stroke: Stroke): Path | null {
  const out = isNonScalingStroke(el, 'shape') ? linearToRoot(el) : IDENTITY;
  const back = invert(out);
  if (!back) return null;
  const drawn = transformPath(path, out);
  const { width, height } = boundsOfPath(drawn);
  const flattenTolerance = Math.max(width, height, Number.MIN_VALUE) * FLATNESS;
  return transformPath(strokeToPath(drawn, stroke, { flattenTolerance }), back);
}

/** Adds what shape `el` draws, through `m`. */
function measureShape(el: Element, tag: string, m: Affine, by: Measure): void {
  const path = lowerLeaf(el, tag, IDENTITY, quiet);
  if (!path) return;
  by.paths.push(transformPath(path, m));
  const stroke = by.stroke ? solidStrokeOf(el) : null;
  const outline = stroke && strokeOutline(el, path, stroke);
  if (outline) by.paths.push(transformPath(outline, m));
}

/** Adds what `<use>` `el` draws of its target, through `m`, the space `el`'s own content is in. */
function measureUse(el: Element, m: Affine, by: Measure, at: Shared): void {
  const target = hrefElement(el);
  if (!target || isUseCycle(el, target)) return;
  const around = at.copy;
  const copy = around.within.get(el) ?? newCopy();
  around.within.set(el, copy);
  at.copy = copy;
  enterUse(el, target);
  try {
    if (tagOf(target) !== 'symbol') measureChild(target, m, by, at);
    else if (conditionsHold(target) && !undisplayed(target)) measureSymbol(target, multiply(m, ownTransform(target, at)), by, at);
  } finally {
    leaveUse();
    at.copy = around;
  }
}

/** Adds what `symbol`, being drawn, holds, through `m`, the space its transform draws it in. */
function measureSymbol(symbol: Element, m: Affine, by: Measure, at: Shared): void {
  if (!hasEmptyViewport(symbol)) measureChildren(symbol.children, multiply(m, contentOffset(symbol, undefined, quiet)), by, at);
}

/** Adds `el`, drawn in the space `m` maps from, through its own transform. */
function measureChild(el: Element, m: Affine, by: Measure, at: Shared): void {
  if (at.left > 0 && !isPassedOver(el) && !undisplayed(el)) measure(el, multiply(m, ownTransform(el, at)), by, at);
}

function measureChildren(children: ArrayLike<Element>, m: Affine, by: Measure, at: Shared): void {
  for (const child of Array.from(children)) measureChild(child, m, by, at);
}

/** Adds what `el` draws in its own user space, through `m`, as deep as the drawing goes. */
function measure(el: Element, m: Affine, by: Measure, at: Shared): void {
  const known = (by.stroke ? at.copy.strokes : at.copy.fills).get(el);
  if (known) {
    at.left -= 1 + known.paths.length;
    for (const p of known.paths) by.paths.push(transformPath(p, m));
    by.text ||= known.text;
    return;
  }
  at.left--;
  const tag = tagOf(el);
  if (SUPPORTED_LEAF_TAGS.has(tag)) measureShape(el, tag, m, by);
  else if (tag === 'image') {
    const side = (name: 'x' | 'y' | 'width' | 'height', axis: 'x' | 'y'): number => readLength(el, name, axis, 0, quiet);
    const [width, height] = [side('width', 'x'), side('height', 'y')];
    if (width >= 0 && height >= 0) by.paths.push(transformPath(rectPath(side('x', 'x'), side('y', 'y'), width, height), m));
  } else if (tag === 'text') by.text ||= shownText(el).trim() !== '';
  else if (tag === 'use') nested(undefined, () => measureUse(el, multiply(m, contentOffset(el, undefined, quiet)), by, at));
  else if (tag === 'svg' && !isOutermostSvg(el) && hasEmptyViewport(el)) return;
  else if (CONTAINERS.has(tag)) nested(undefined, () => measureChildren(drawnChildren(el, quiet), multiply(m, contentOffset(el, undefined, quiet)), by, at));
}

/**
 * `el`'s bounding box in its own user space, before its own transform: its geometry's, or for a container, a `<use>`, or
 * a `<symbol>` being drawn, that of all it draws, each shape measured through the transforms on it. With `stroke`, what
 * each shape's stroke covers counts too, but for its dashes and markers. Null for an element whose box the import cannot
 * measure, one that draws text among them.
 */
export function userBoxOf(el: Element, stroke: boolean): Rect | null {
  const by: Measure = { paths: [], stroke, text: false };
  const outer = shared;
  const at = outer ?? { left: ELEMENT_BUDGET, copy: newCopy() };
  shared = at;
  try {
    // A symbol draws nothing where it stands, only what a `<use>` names, whose transform is what asks for its box.
    if (tagOf(el) === 'symbol') measureSymbol(el, IDENTITY, by, at);
    else measure(el, IDENTITY, by, at);
    (stroke ? at.copy.strokes : at.copy.fills).set(el, by);
  } finally {
    shared = outer;
  }
  const box = at.left <= 0 || by.text ? null : boundsOfPaths(by.paths);
  return box && { x: box.x, y: box.y, width: box.width, height: box.height };
}

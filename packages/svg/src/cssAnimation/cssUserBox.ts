/** The box an element is drawn in, in its own user space: SVG 2's bounding box, of its fill alone or with its strokes. */
import { boundsOfPath, boundsOfPaths, multiply, rectPath, transformPath, type Affine, type Path, type Rect } from '@weasel-js/geom';
import { strokeToPath } from '@weasel-js/stroke';
import type { Stroke } from '@weasel-js/core';
import { conditionsHold, drawnChildren } from '../cascade/conditional';
import { styleAt } from '../cascade/styleAt';
import { underlyingValueOf } from '../cascade/underlyingValue';
import { enterUse, isUseCycle, leaveUse } from '../cascade/useInstances';
import { coreStroke, readStroke } from '../paint/readPaint';
import { readLength } from '../properties/lengths';
import { isPassedOver, undisplayed } from '../read/hiddenElement';
import { lowerLeaf, SUPPORTED_LEAF_TAGS } from '../read/lowerLeaf';
import { tagOf } from '../read/svgTag';
import { contentOffset } from '../references/contentOffset';
import { hrefElement } from '../references/fragment';
import { transformOf } from './cssGeometry';

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
const quiet = (): void => {};
const CONTAINERS = new Set(['g', 'a', 'switch', 'svg']);

/** How many elements one box is measured from, a `<use>`'s copies counted: references nest, so a few could copy billions. */
const ELEMENT_BUDGET = 100_000;
/** How far, as a share of a shape's size, its stroke's outline may cut across a curve. */
const FLATNESS = 1e-4;

/** What a box is measured from: the paths so far, whether strokes count, and how many elements it may still visit. */
interface Measure { paths: Path[]; stroke: boolean; left: number }

/** The stroke `el` draws around its shape, solid and with no markers, as SVG measures it; null for none. */
function solidStrokeOf(el: Element): Stroke | null {
  const stroke = underlyingValueOf(el, 'stroke');
  if (stroke === null || stroke.trim().toLowerCase() === 'none') return null;
  // The paint is any, since only what it covers is asked.
  const read = coreStroke(readStroke({ ...styleAt(el), stroke: 'black' }, new Map(), quiet));
  if (!read) return null;
  const { paint, width, cap, join, miterLimit } = read;
  return { paint, width, ...(cap ? { cap } : {}), ...(join ? { join } : {}), ...(miterLimit !== undefined ? { miterLimit } : {}) };
}

/** Adds what shape `el` draws, through `m`. */
function measureShape(el: Element, tag: string, m: Affine, by: Measure): void {
  const path = lowerLeaf(el, tag, IDENTITY, quiet);
  if (!path) return;
  by.paths.push(transformPath(path, m));
  const stroke = by.stroke ? solidStrokeOf(el) : null;
  if (!stroke) return;
  const { width, height } = boundsOfPath(path);
  const flattenTolerance = Math.max(width, height, Number.MIN_VALUE) * FLATNESS;
  by.paths.push(transformPath(strokeToPath(path, stroke, { flattenTolerance }), m));
}

/** Adds what `<use>` `el` draws of its target, through `m`, the space `el`'s own content is in. */
function measureUse(el: Element, m: Affine, by: Measure): void {
  const target = hrefElement(el);
  if (!target || isUseCycle(el, target)) return;
  enterUse(el, target);
  try {
    if (tagOf(target) !== 'symbol') measureChild(target, m, by);
    else if (conditionsHold(target) && !undisplayed(target)) measureChildren(target.children, multiply(m, transformOf(target)), by);
  } finally {
    leaveUse();
  }
}

/** Adds `el`, drawn in the space `m` maps from, through its own transform. */
function measureChild(el: Element, m: Affine, by: Measure): void {
  if (!isPassedOver(el) && !undisplayed(el)) measure(el, multiply(m, transformOf(el)), by);
}

function measureChildren(children: ArrayLike<Element>, m: Affine, by: Measure): void {
  for (const child of Array.from(children)) measureChild(child, m, by);
}

/** Adds what `el` draws in its own user space, through `m`. */
function measure(el: Element, m: Affine, by: Measure): void {
  if (--by.left < 0) return;
  const tag = tagOf(el);
  if (SUPPORTED_LEAF_TAGS.has(tag)) measureShape(el, tag, m, by);
  else if (tag === 'image') {
    const at = (name: 'x' | 'y' | 'width' | 'height', axis: 'x' | 'y'): number => readLength(el, name, axis, 0, quiet);
    const [width, height] = [at('width', 'x'), at('height', 'y')];
    if (width >= 0 && height >= 0) by.paths.push(transformPath(rectPath(at('x', 'x'), at('y', 'y'), width, height), m));
  } else if (tag === 'use') measureUse(el, multiply(m, contentOffset(el, undefined, quiet)), by);
  else if (CONTAINERS.has(tag)) measureChildren(drawnChildren(el, quiet), multiply(m, contentOffset(el, undefined, quiet)), by);
}

/**
 * `el`'s bounding box in its own user space, before its own transform: its geometry's, or for a container or a `<use>`
 * that of all it draws, each shape measured through the transforms on it. With `stroke`, what each shape's stroke covers
 * counts too, but for its dashes and markers. Null for an element whose box the import cannot measure, text among them.
 */
export function userBoxOf(el: Element, stroke: boolean): Rect | null {
  const by: Measure = { paths: [], stroke, left: ELEMENT_BUDGET };
  measure(el, IDENTITY, by);
  const box = by.left < 0 ? null : boundsOfPaths(by.paths);
  return box && { x: box.x, y: box.y, width: box.width, height: box.height };
}

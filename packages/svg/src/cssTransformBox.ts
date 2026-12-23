/**
 * Where a CSS transform on an SVG element turns: its `transform-box`, the reference box, and its
 * `transform-origin` placed in that box, both in the element's own user space. An SVG element's
 * origin defaults to `0 0` and its box to `view-box`, as a browser's stylesheet sets them.
 */
import { boundsOfPath, transformPoint, type Affine } from '@weasel-js/geom';
import { declaredOf } from './cascade';
import { lowerLeaf, SUPPORTED_LEAF_TAGS } from './lowerLeaf';
import { transformOf } from './cssGeometry';
import { parseViewBoxAttr } from './viewBox';
import { underlyingValueOf } from './underlyingValue';
import { tagOf } from './svgTag';
import { instanceParentOf } from './useInstances';

/** A box in an element's user space. */
export interface UserBox { x: number; y: number; width: number; height: number }

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
const quiet = (): void => {};
const CONTAINERS = new Set(['g', 'a', 'switch', 'svg']);

function union(boxes: UserBox[]): UserBox | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, width: Math.max(...boxes.map((b) => b.x + b.width)) - x, height: Math.max(...boxes.map((b) => b.y + b.height)) - y };
}

/** `box` through `m`, as the box of its four corners. */
function boxThrough(m: Affine, box: UserBox): UserBox {
  const corners = [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]]
    .map(([x, y]) => transformPoint(m, x, y));
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

function strokeOutset(el: Element): number {
  const stroke = underlyingValueOf(el, 'stroke');
  if (stroke === null || stroke.trim().toLowerCase() === 'none') return 0;
  const width = Number((underlyingValueOf(el, 'stroke-width') ?? '1').replace(/px$/i, ''));
  return Number.isFinite(width) ? width / 2 : 0;
}

/**
 * `el`'s bounding box in its own user space, before its own transform: its geometry's, or a
 * container's children's through theirs. With `stroke`, each shape's box grows by half its stroke.
 * Null for an element whose box the import cannot measure, text among them.
 */
export function userBoxOf(el: Element, stroke: boolean): UserBox | null {
  const tag = tagOf(el);
  if (SUPPORTED_LEAF_TAGS.has(tag)) {
    const path = lowerLeaf(el, tag, IDENTITY, quiet);
    if (!path) return null;
    const b = boundsOfPath(path);
    const o = stroke ? strokeOutset(el) : 0;
    return { x: b.x - o, y: b.y - o, width: b.width + 2 * o, height: b.height + 2 * o };
  }
  if (tag === 'image' || tag === 'use') {
    const n = (name: string) => Number(el.getAttribute(name) ?? 0);
    return tag === 'use' ? null : { x: n('x'), y: n('y'), width: n('width'), height: n('height') };
  }
  if (!CONTAINERS.has(tag)) return null;
  const boxes: UserBox[] = [];
  for (const child of Array.from(el.children)) {
    const box = userBoxOf(child, stroke);
    if (box) boxes.push(boxThrough(transformOf(child), box));
  }
  return union(boxes);
}

/** The nearest viewport's box: its `viewBox`'s size, or its own, placed at 0 0. */
function viewBoxOf(el: Element): UserBox | null {
  for (let at = instanceParentOf(el); at; at = instanceParentOf(at)) {
    if (tagOf(at) !== 'svg') continue;
    const vb = parseViewBoxAttr(at.getAttribute('viewBox'));
    if (vb) return { x: 0, y: 0, width: vb.width, height: vb.height };
    const w = Number(at.getAttribute('width'));
    const h = Number(at.getAttribute('height'));
    return w > 0 && h > 0 ? { x: 0, y: 0, width: w, height: h } : null;
  }
  return null;
}

/** `el`'s reference box, as its `transform-box` names it; null where it cannot be measured. */
export function referenceBoxOf(el: Element): UserBox | null {
  const box = (declaredOf(el, 'transform-box') ?? 'view-box').trim().toLowerCase();
  if (box === 'fill-box' || box === 'content-box') return userBoxOf(el, false);
  if (box === 'stroke-box' || box === 'border-box') return userBoxOf(el, true);
  return viewBoxOf(el);
}

const X_WORDS: Readonly<Record<string, number>> = { left: 0, center: 0.5, right: 1 };
const Y_WORDS: Readonly<Record<string, number>> = { top: 0, center: 0.5, bottom: 1 };

/** One component of an origin along an extent: a keyword's or a percentage's share of it, or a length. */
function along(raw: string, words: Readonly<Record<string, number>>, extent: number | undefined): number | null {
  if (Object.hasOwn(words, raw)) return extent === undefined ? null : words[raw] * extent;
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|%)?$/i.exec(raw);
  if (!m) return null;
  if (m[2] !== '%') return Number(m[1]);
  return extent === undefined ? null : (Number(m[1]) / 100) * extent;
}

/**
 * `el`'s transform origin in its user space and the box it was placed in; else what it could not
 * read, where a component is in units the import cannot place or the box cannot be measured.
 */
export function transformOriginOf(el: Element): { origin: [number, number]; box: UserBox | null } | { error: string } {
  const raw = (declaredOf(el, 'transform-origin') ?? '0 0').trim().toLowerCase();
  const parts = raw.split(/\s+/);
  const box = referenceBoxOf(el);
  const named = (declaredOf(el, 'transform-box') ?? 'view-box').trim().toLowerCase();
  if (!box && named !== 'view-box') return { error: 'a transform-box the import cannot measure' };
  if (parts.length > 3 || (parts[2] !== undefined && along(parts[2], {}, undefined) !== 0)) return { error: 'a transform-origin off the plane' };
  let [first, second = 'center'] = parts;
  // A vertical keyword first, or a horizontal one second, names the components the other way round.
  if ((Object.hasOwn(Y_WORDS, first) && first !== 'center') || (Object.hasOwn(X_WORDS, second) && second !== 'center')) [first, second] = [second, first];
  const x = along(first, X_WORDS, box?.width);
  const y = along(second, Y_WORDS, box?.height);
  if (x === null || y === null) return { error: box ? 'a transform-origin in units the import cannot place' : 'a viewport the import cannot measure' };
  return { origin: [(box?.x ?? 0) + x, (box?.y ?? 0) + y], box };
}

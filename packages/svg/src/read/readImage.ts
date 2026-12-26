/** Reading `<image>`, bare or cropped by a nested `<svg>`. */

import type { Rect } from '@weasel-js/geom';
import type { Matrix, SvgImageNode } from '../types';
import { multiply } from '../geometry/transform';
import { geometryAttribute, transformOf } from '../cssAnimation/cssGeometry';
import { noteDropped } from '../cascade/dropped';
import { ownOf, ownRaw } from '../cascade/own';
import { placeNode } from '../geometry/placeBox';
import { readLength } from '../properties/lengths';
import { declaredOf, ownValue } from '../cascade/cascade';
import { parseViewBoxAttr } from './viewBox';
import { tagOf } from './svgTag';
import { IGNORED_TAGS } from './lowerLeaf';

const XLINK_NS = 'http://www.w3.org/1999/xlink';

export function parseImageElement(
  el: Element,
  ctm: Matrix,
  onWarn: (m: string) => void,
  fontSize?: number,
): SvgImageNode | null {
  const href = imageHref(el);
  if (!href) {
    onWarn('<image> without href; dropped');
    return null;
  }
  const node = imageNodeAt(el, el, href, ctm, onWarn, fontSize);
  if (node) warnUnlessStretched(el, onWarn);
  return node;
}

/** Warn where `el` fits its content to its box other than stretched: any `preserveAspectRatio` but `none`, SVG's
 *  default `xMidYMid meet` included. */
function warnUnlessStretched(el: Element, onWarn: (m: string) => void): void {
  if (el.getAttribute('preserveAspectRatio')?.trim() !== 'none') {
    onWarn(`<${tagOf(el)}> preserveAspectRatio is not modeled; the box is taken literally`);
  }
}

export function imageHref(el: Element): string | null {
  return el.getAttribute('href')
    ?? el.getAttributeNS(XLINK_NS, 'href')
    ?? el.getAttribute('xlink:href');
}

/**
 * The image node whose box is `boxEl`'s `x` / `y` / `width` / `height` and
 * whose rotation and opacity are `ownerEl`'s. The two are one element for a
 * plain `<image>`, and the viewport and its wrapping `<g>` for the cropped
 * form `serialize.ts` writes.
 */
function imageNodeAt(
  boxEl: Element,
  ownerEl: Element,
  href: string,
  ctm: Matrix,
  onWarn: (m: string) => void,
  fontSize?: number,
): SvgImageNode | null {
  const rawX = readLength(boxEl, 'x', 'x', 0, onWarn, fontSize);
  const rawY = readLength(boxEl, 'y', 'y', 0, onWarn, fontSize);
  const rawW = readLength(boxEl, 'width', 'x', 0, onWarn, fontSize);
  const rawH = readLength(boxEl, 'height', 'y', 0, onWarn, fontSize);
  // SVG renders nothing for a negative size, and a transform must not turn one into a drawable box.
  if (rawW < 0 || rawH < 0) {
    onWarn(`<image href="${href}"> has a negative ${rawW < 0 ? 'width' : 'height'}, which SVG does not render; dropped`);
    return null;
  }
  const auto = (['width', 'height'] as const).filter((n) => (geometryAttribute(boxEl, n)?.trim().toLowerCase() ?? 'auto') === 'auto');
  if (auto.length > 0) {
    onWarn(`<image href="${href}"> has an auto ${auto.join(' and ')}, which takes the bitmap's own size; this reader does not decode the bitmap, so it reads as 0`);
  }
  const node: SvgImageNode = { kind: 'image', href, x: rawX, y: rawY, width: rawW, height: rawH };
  const opacity = ownOf(ownerEl, ownerEl === boxEl ? 'image' : 'group', 'opacity');
  if (opacity != null) node.opacity = opacity;
  const localTransform = transformOf(ownerEl, onWarn);
  placeNode(node, 'image', multiply(ctm, localTransform), true, onWarn);
  return node;
}

/**
 * Read back the cropped image form `serialize.ts` writes for a source rect or
 * a flip: `<g data-weasel-image>` → `<svg viewBox>` → unit-square `<image>`.
 * `null` when the group does not have that shape, artwork beside the viewport
 * or the image included, so the caller parses it as an ordinary group.
 */
export function parseCroppedImage(
  g: Element,
  ctm: Matrix,
  onWarn: (m: string) => void,
): SvgImageNode | null {
  const viewport = soleDrawn(g, 'svg');
  const img = viewport && soleDrawn(viewport, 'image');
  const href = img && imageHref(img);
  const source = viewport && parseViewBoxAttr(viewport.getAttribute('viewBox'));
  if (!img || !href || !source) return null;
  // Anything the exporter does not write inside the wrapper is drawn by the ordinary reader instead.
  if (!addsNothing(viewport, 'svg') || viewport.hasAttribute('transform') || declaredOf(viewport, 'transform') !== null || !addsNothing(img, 'image')) return null;
  if (!isUnitSquare(img, onWarn)) return null;
  const flip = transformOf(img, onWarn);
  if (!isWindowMirror(flip, source)) return null;
  const node = imageNodeAt(viewport, g, href, ctm, onWarn);
  if (!node) return null;
  noteDropped(viewport, 'svg');
  noteDropped(img, 'image');
  warnUnlessStretched(viewport, onWarn);
  warnUnlessStretched(img, onWarn);
  if (source.x !== 0 || source.y !== 0 || source.width !== 1 || source.height !== 1) {
    node.source = source;
  }
  // Toggled, not set: the group's own transform may already have mirrored it.
  if (flip[0] < 0) toggle(node, 'flipX');
  if (flip[3] < 0) toggle(node, 'flipY');
  return node;
}

/** Whether `el` leaves what it holds drawn as is: no opacity, clip, `display: none`, or `visibility` of its own
 *  that hides it. */
function addsNothing(el: Element, kind: 'svg' | 'image'): boolean {
  const visibility = ownValue(el, 'visibility');
  const clip = ownRaw(el, kind, 'clip-path');
  return (ownOf(el, kind, 'opacity') ?? 1) === 1 && ownOf(el, kind, 'display') !== 'none'
    && visibility !== 'hidden' && visibility !== 'collapse' && (clip == null || clip.trim().toLowerCase() === 'none');
}

const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

/** Whether `img` is placed on the unit square, where the exporter puts a cropped image's whole picture. */
const isUnitSquare = (img: Element, onWarn: (m: string) => void): boolean =>
  near(readLength(img, 'x', 'x', 0, onWarn), 0) && near(readLength(img, 'y', 'y', 0, onWarn), 0)
  && near(readLength(img, 'width', 'x', 0, onWarn), 1) && near(readLength(img, 'height', 'y', 0, onWarn), 1);

/** Whether `m` is the identity or a mirror of the window `source` about its center, the only transform the
 *  exporter writes on a cropped image. */
function isWindowMirror(m: Matrix, source: Rect): boolean {
  return m[1] === 0 && m[2] === 0 && Math.abs(m[0]) === 1 && Math.abs(m[3]) === 1
    && near(m[4], m[0] < 0 ? 2 * source.x + source.width : 0)
    && near(m[5], m[3] < 0 ? 2 * source.y + source.height : 0);
}

/** `parent`'s one child, a `<tag>`, beside nothing that draws: only metadata, in SVG's own tags or another
 *  namespace's. Undefined when anything else is there. */
function soleDrawn(parent: Element, tag: string): Element | undefined {
  const drawn = [...parent.children].filter((c) => !tagOf(c).includes(':') && !IGNORED_TAGS.has(tagOf(c)));
  return drawn.length === 1 && tagOf(drawn[0]) === tag ? drawn[0] : undefined;
}

function toggle(node: SvgImageNode, key: 'flipX' | 'flipY'): void {
  if (node[key]) delete node[key];
  else node[key] = true;
}

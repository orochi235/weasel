/**
 * The one reader for a geometry attribute's length (`x`, `width`, `r`, …).
 *
 * A percentage resolves against the nearest viewport an ancestor `<svg>`,
 * `<symbol>`, or `<marker>` establishes, as SVG has it, and an absolute CSS unit (`mm`, `pt`, …) converts at 96 per
 * inch. An `em` or `ex` is of the element's computed font size, and a `vw`,
 * `vh`, `vmin`, or `vmax` of the viewport the document's media queries read.
 */

import type { Rect } from '@weasel-js/geom';
import { isLengthUnit } from './lengthUnits';
import { emsPer, fixedPx, fontSizeOf, lengthScale } from './fontSize';
import { mediaOf, rootFontSizeOf } from '../cascade/cascade';
import { lengthAlong } from '../cssAnimation/cssTransformList';
import { numeric } from '../stylesheets/cssNumeric';
import { geometryAttribute } from '../cssAnimation/cssGeometry';
import { styleAt } from '../cascade/styleAt';
import { parseViewBoxAttr } from '../read/viewBox';
import { isViewportUnit, viewportUnitPx } from '../stylesheets/viewportUnits';
import { tagOf } from '../read/svgTag';
import { drawingUseOf, instanceParentOf } from '../cascade/useInstances';
import { rootStyleOf } from '../cascade/rootStyle';

import { LENGTH } from './lengthSyntax';

/** Which viewport dimension a percentage is of. `'other'` is a length with no
 *  axis, like a radius: SVG's normalized diagonal, `sqrt((w² + h²) / 2)`. */
export type LengthAxis = 'x' | 'y' | 'other';

/** A side no attribute sizes is `NaN`. */
type Viewport = { readonly width: number; readonly height: number };

/** The viewport around `el`, which its percentages are of. A copy a `<use>` draws walks up through the `<use>`, so it takes the viewport it is drawn in, not the one its
 *  target is defined in. */
export function viewportOf(el: Element): Viewport | undefined {
  return viewportFrom(instanceParentOf(el));
}

/** The viewport `start` establishes, or the nearest one around it. */
export function viewportFrom(start: Element | null): Viewport | undefined {
  for (let e = start; e; e = instanceParentOf(e)) {
    const tag = tagOf(e);
    if (tag !== 'svg' && tag !== 'symbol' && tag !== 'marker') continue;
    const box = parseViewBoxAttr(e.getAttribute('viewBox'));
    if (box) return { width: box.width, height: box.height };
    if (tag === 'marker') return markerViewport(e);
    if (isOutermostSvg(e)) return orUndefined(outermostViewportOf(e));
    let outer: Viewport | undefined | null = null;
    const around = (): Viewport | undefined => {
      if (outer === null) outer = viewportOf(e);
      return outer;
    };
    return orUndefined({ width: viewportSide(e, 'width', around), height: viewportSide(e, 'height', around) });
  }
  return undefined;
}

/** A marker without a viewBox: its content's units are marker units, `markerWidth` × `markerHeight` of them. */
function markerViewport(marker: Element): Viewport {
  return { width: markerSide(marker, 'markerWidth'), height: markerSide(marker, 'markerHeight') };
}

/** A marker's `markerWidth` or `markerHeight` in user units; absent, unreadable, or negative is SVG's 3. */
export function markerSide(marker: Element, name: 'markerWidth' | 'markerHeight'): number {
  const n = readLength(marker, name, name === 'markerWidth' ? 'x' : 'y', 3, () => {});
  return n >= 0 ? n : 3;
}

const orUndefined = (v: Viewport): Viewport | undefined =>
  (Number.isFinite(v.width) || Number.isFinite(v.height) ? v : undefined);

/** Whether `el` is an `<svg>` with none above it, which CSS lays out as a box of its own. */
export const isOutermostSvg = (el: Element): boolean => tagOf(el) === 'svg' && !hasSvgAbove(el);

/** The box the outermost `<svg>` `root` is, in the user units its content is drawn in: its `viewBox`, or its size at 0 0. */
export function outermostBoxOf(root: Element): Rect {
  return parseViewBoxAttr(root.getAttribute('viewBox')) ?? { x: 0, y: 0, ...outermostViewportOf(root) };
}

/** The size of the outermost `<svg>` `root`. The root's font size is settled with its stylesheets, as the media environment
 *  reads it (`rootFontSizeOf`). */
const outermostViewportOf = (root: Element): Viewport =>
  outerViewportOf(root, root === root.ownerDocument.documentElement ? rootFontSizeOf(root.ownerDocument) : undefined);

function hasSvgAbove(el: Element): boolean {
  for (let e = instanceParentOf(el); e; e = instanceParentOf(e)) if (tagOf(e) === 'svg') return true;
  return false;
}

/**
 * The outermost `<svg>`'s viewport, which its percentages and its media and
 * container queries all read: its `width` and `height` as lengths, a CSS one in
 * its `style` attribute over the attribute, a side left out taken from the
 * `viewBox`'s aspect ratio, and the replaced-element default of 300 × 150 for a
 * side still unsized. A percentage or `auto` sizes no side, with nothing outside
 * the document to be of.
 * `fontSize` is the root's, for an `em` side; without it, read from its computed style.
 */
export function outerViewportOf(root: Element, fontSize?: number): Viewport {
  let width = outerSide(root, 'width', fontSize);
  let height = outerSide(root, 'height', fontSize);
  const vb = parseViewBoxAttr(root.getAttribute('viewBox'));
  if (vb && vb.width > 0 && vb.height > 0) {
    if (Number.isNaN(width) && Number.isNaN(height)) ({ width, height } = vb);
    else if (Number.isNaN(width)) width = height * (vb.width / vb.height);
    else if (Number.isNaN(height)) height = width * (vb.height / vb.width);
  }
  return { width: Number.isNaN(width) ? REPLACED_WIDTH : width, height: Number.isNaN(height) ? REPLACED_HEIGHT : height };
}

/** CSS's default size for a replaced element nothing sizes. */
const REPLACED_WIDTH = 300;
const REPLACED_HEIGHT = 150;

const SIDE = /^[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?\s*[a-z]*$/i;

/** A side of the root as a length: its `style` attribute's `width` or `height` where that states one, else the attribute. */
function outerSide(root: Element, name: 'width' | 'height', fontSize?: number): number {
  const css = rootStyleOf(root, name)?.trim();
  // A CSS declaration wins over the attribute, and `auto` or a keyword that computes to it leaves the side unsized.
  if (css && /^(?:auto|inherit|initial|unset)$/i.test(css)) return NaN;
  const raw = css || root.getAttribute(name)?.trim();
  if (raw == null || !SIDE.test(raw)) return NaN;
  // The root's sides size the viewport, so a viewport unit there has nothing to be of.
  const unit = LENGTH.exec(raw)?.[2].toLowerCase() ?? '';
  if (isViewportUnit(unit)) return NaN;
  const n = lengthOf(raw, root, name, name === 'width' ? 'x' : 'y', () => {}, fontSize, undefined, fixedPx('rem', fontSize));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

const viewportDimension = numeric(['length', 'percentage'], 0);

/** A nested viewport side defaults to the corresponding outer extent. */
function viewportSide(
  el: Element, name: 'width' | 'height', around: () => Viewport | undefined, warn?: (message: string) => void,
): number {
  const { owner, raw } = sideOf(el, name);
  if (raw === null) return around()?.[name] ?? NaN;
  const m = LENGTH.exec(raw);
  if (m && Number(m[1]) < 0) return around()?.[name] ?? NaN;
  let size: number | null;
  if (m?.[2] === '%') {
    size = Number(m[1]) / 100 * (around()?.[name] ?? NaN);
  } else if (raw.includes('(')) {
    size = lengthAlong(raw, around()?.[name], (part) => cssLength(part, owner));
    if (size !== null) size = Math.max(0, size);
  } else {
    size = cssLength(raw, owner);
  }
  if (size !== null && Number.isFinite(size)) return size;
  if (warn && viewportDimension(raw)) warn(`<${tagOf(owner)} ${name}="${raw}"> cannot size the viewport; the outer ${name} is used`);
  return around()?.[name] ?? NaN;
}

/** Whether the viewport or view box has no area. */
export function hasEmptyViewport(el: Element, warn?: (message: string) => void): boolean {
  const box = parseViewBoxAttr(el.getAttribute('viewBox'));
  if (box && (box.width === 0 || box.height === 0)) return true;
  let outer: Viewport | undefined | null = null;
  const around = (): Viewport | undefined => {
    if (outer === null) outer = viewportOf(el);
    return outer;
  };
  const width = viewportSide(el, 'width', around, warn);
  const height = viewportSide(el, 'height', around, warn);
  return width === 0 || height === 0;
}

/** Where a viewport's side is given: a `<use>` drawing it sizes it over its own `width` and `height`. */
function sideOf(el: Element, name: 'width' | 'height'): { owner: Element; raw: string | null } {
  const use = drawingUseOf(el);
  const byUse = use && given(geometryAttribute(use, name));
  if (use && byUse != null) return { owner: use, raw: byUse };
  return { owner: el, raw: given(geometryAttribute(el, name)) };
}

const given = (v: string | null): string | null => (v == null || v.trim().toLowerCase() === 'auto' ? null : v);

/** `fontSize` is `el`'s computed font size where the caller has the cascade it
 *  draws under, which a `<use>`'s target takes from the `<use>`, not from its
 *  own ancestors; without it the size is read from `el`'s place in the document. */
export function readLength(
  el: Element,
  name: string,
  axis: LengthAxis,
  fallback: number,
  onWarn: (m: string) => void,
  fontSize?: number,
): number {
  return resolveLength(geometryAttribute(el, name), el, name, axis, fallback, onWarn, fontSize);
}

/** {@link readLength} for a glyph positioning attribute (`x`, `y`, `dx`, `dy` on text), read to
 *  its first value: the one that places the run. */
export function readFirstLength(
  el: Element,
  name: 'x' | 'y' | 'dx' | 'dy',
  fallback: number,
  onWarn: (m: string) => void,
  fontSize?: number,
): number {
  const first = el.getAttribute(name)?.trim().split(/[\s,]+/)[0];
  return resolveLength(first ?? null, el, name, name.endsWith('x') ? 'x' : 'y', fallback, onWarn, fontSize);
}

/** {@link readLength} for a value already in hand: one inherited from another
 *  element, or a default. `el` is where a percentage is resolved from. */
export function resolveLength(
  raw: string | null,
  el: Element,
  name: string,
  axis: LengthAxis,
  fallback: number,
  onWarn: (m: string) => void,
  fontSize?: number,
): number {
  if (raw == null) return fallback;
  const n = lengthOf(raw, el, name, axis, onWarn, fontSize);
  return Number.isFinite(n) ? n : fallback;
}

/** The contextual units a stroke resolves on the element drawing it. */
export function strokeScale(el: Element, unit: string): number | undefined {
  if (unit === '%') {
    const view = viewportOf(el);
    return view ? Math.hypot(view.width, view.height) / (100 * Math.SQRT2) : undefined;
  }
  if (unit === 'rem') return rootFontSizeOf(el.ownerDocument);
  return isViewportUnit(unit) ? viewportUnitPx(unit, mediaOf(el.ownerDocument)) : undefined;
}

/** `raw` as a length of CSS's on `el` in user units, no percentage: null for anything else, and for a unit this reader does
 *  not convert. */
export function cssLength(raw: string, el: Element): number | null {
  if (raw.includes('%') || raw.trim() === '') return null;
  let read = true;
  const n = lengthOf(raw, el, '', 'other', () => { read = false; });
  return read && Number.isFinite(n) ? n : null;
}

/** {@link resolveLength} with a percentage of the viewport `viewport` establishes (or the nearest around it) rather
 *  than `el`'s: a length written on one element and used in another's user space, as a paint server's is. */
export function resolveLengthIn(
  raw: string | null, el: Element, viewport: Element, name: string, axis: LengthAxis, fallback: number,
  onWarn: (m: string) => void,
): number {
  if (raw == null) return fallback;
  const n = lengthOf(raw, el, name, axis, onWarn, undefined, () => viewportFrom(viewport));
  return Number.isFinite(n) ? n : fallback;
}

function lengthOf(
  raw: string, el: Element, name: string, axis: LengthAxis, onWarn: (m: string) => void, fontSize?: number,
  viewOf: () => Viewport | undefined = () => viewportOf(el), rootSize?: number,
): number {
  const m = LENGTH.exec(raw);
  const tag = tagOf(el);
  const unit = m?.[2].toLowerCase() ?? '';
  if (!m || (unit !== '' && unit !== '%' && !isLengthUnit(unit))) {
    if (!/^\s*(?:auto)?\s*$/i.test(raw)) onWarn(`<${tag} ${name}="${raw}"> is not a length; it is ignored`);
    return NaN;
  }
  const n = Number(m[1]);
  if (unit === '') return n;
  if (unit !== '%') {
    const ems = emsPer(unit);
    if (ems !== undefined) return n * ems * (fontSize ?? fontSizeOf(styleAt(el)));
    const scale = lengthScale(
      unit, 0, unit === 'rem' ? rootSize ?? rootFontSizeOf(el.ownerDocument) : undefined,
      isViewportUnit(unit) ? mediaOf(el.ownerDocument) : undefined,
    );
    if (scale !== undefined) return n * scale;
    onWarn(`<${tag} ${name}="${raw}"> unit "${unit}" is not converted; read as ${n}`);
    return n;
  }
  const view = viewOf();
  const of = !view ? NaN : axis === 'x' ? view.width
    : axis === 'y' ? view.height
      : Math.sqrt((view.width * view.width + view.height * view.height) / 2);
  if (!Number.isFinite(of)) {
    onWarn(`<${tag} ${name}="${raw}"> has no viewport to be a percentage of; read as ${n}`);
    return n;
  }
  return (n / 100) * of;
}

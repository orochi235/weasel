/**
 * Where a CSS transform on an SVG element turns: its `transform-box`, the reference box, and its
 * `transform-origin` placed in that box, both in the element's own user space. An SVG element's
 * origin defaults to `0 0` and its box to `view-box`, as a browser's stylesheet sets them; but the
 * outermost `<svg>` is a CSS box, which turns about its center.
 */
import type { Rect } from '@weasel-js/geom';
import { declaredOf } from '../cascade/cascade';
import { specifiedFrom, specifiedOf } from '../cascade/specified';
import { cssLength, isOutermostSvg, outermostBoxOf, viewportOf } from '../properties/lengths';
import { userBoxOf } from './cssUserBox';
import type { LengthReader } from './cssTransformList';
import { originPoint } from './cssOriginPoint';

/** What reads a CSS length on `el` in user units: at its font size, and in the viewport its document's media queries read. */
export const lengthReaderOf = (el: Element): LengthReader => (raw) => cssLength(raw, el);

/** The nearest viewport's box: its `viewBox`'s size, or its own, placed at 0 0. */
function viewBoxOf(el: Element): Rect | null {
  const view = viewportOf(el);
  return view && Number.isFinite(view.width) && Number.isFinite(view.height) ? { x: 0, y: 0, width: view.width, height: view.height } : null;
}

/** The box `el`'s `transform-box` names. */
const boxNameOf = (el: Element): string => (specifiedOf(el, 'transform-box') ?? 'view-box').trim().toLowerCase();

/** Whether an undeclared `transform-origin` puts `el`'s at 0 0 whatever its size: `el` is no CSS box, and its reference box
 *  is the viewport's, which starts there. */
export const turnsAboutZero = (el: Element): boolean =>
  declaredOf(el, 'transform-origin') === null && !isOutermostSvg(el) && boxNameOf(el) === 'view-box';

/** `el`'s reference box, as its `transform-box` names it; null where it cannot be measured. */
export function referenceBoxOf(el: Element): Rect | null {
  if (isOutermostSvg(el)) return outermostBoxOf(el);
  const box = boxNameOf(el);
  if (box === 'fill-box' || box === 'content-box') return userBoxOf(el, false);
  if (box === 'stroke-box' || box === 'border-box') return userBoxOf(el, true);
  return viewBoxOf(el);
}

/** Where `el` turns in its user space, and the box a percentage is of, null where that cannot be measured. */
export interface PlacedOrigin {
  origin: [number, number]; box: Rect | null;
  /** What could not be read, where `origin` is 0 0 for it: a component in units the import cannot place, or the box. */
  error?: string;
}

/** `el`'s transform origin and its reference box. */
export function transformOriginOf(el: Element): PlacedOrigin {
  const box = referenceBoxOf(el);
  const unread = (error: string): PlacedOrigin => ({ origin: [0, 0], box, error });
  if (!box && boxNameOf(el) !== 'view-box') return unread('a transform-box the import cannot measure');
  const { value } = specifiedFrom(el, (at) => declaredOf(at, 'transform-origin'));
  // `0 0` is a browser's stylesheet's, for any but the outermost `<svg>`; the property's own initial value, which `initial` names, is the center.
  const raw = value === null ? (isOutermostSvg(el) ? '50% 50%' : '0 0') : value === 'initial' ? '50% 50%' : value;
  const point = originPoint(raw, box, lengthReaderOf(el));
  if (typeof point === 'string') return unread(point);
  return { origin: [(box?.x ?? 0) + point[0], (box?.y ?? 0) + point[1]], box };
}

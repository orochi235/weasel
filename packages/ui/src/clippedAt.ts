import { composedParentOf } from '@weasel-js/gestures';
import { paddingSpan } from './paddingSpan';

const isSet = (value: string | undefined): boolean => !!value && value !== 'none';

/** Whether a box styled so is the containing block of the fixed boxes in it, as one with a transform is. */
const holdsFixed = (s: CSSStyleDeclaration): boolean =>
  [s.transform, s.translate, s.rotate, s.scale, s.perspective, s.filter, s.backdropFilter].some(isSet)
  || /transform|translate|rotate|scale|perspective|filter/.test(s.willChange)
  || /paint|layout|strict|content/.test(s.contain);

/** Whether a box at `position` is laid out in `s`'s box, and so is clipped by it, rather than in one further out. */
function holds(s: CSSStyleDeclaration, position: string): boolean {
  if (position === 'fixed') return holdsFixed(s);
  return position !== 'absolute' || (!!s.position && s.position !== 'static') || holdsFixed(s);
}

const clips = (overflow: string): boolean => !!overflow && overflow !== 'visible';
const outside = ({ from, to }: { from: number; to: number }, at: number): boolean => at < from || at > to;

/** Whether an element holding `el` clips it away at client `x`, `y`. The root and the body are left out: their
 *  overflow is the viewport's. */
export function clippedAt(el: Element, x: number, y: number): boolean {
  const doc = el.ownerDocument;
  const view = doc.defaultView;
  if (!view) return false;
  let { position } = view.getComputedStyle(el);
  for (let at = composedParentOf(el); at && at !== doc.body && at !== doc.documentElement; at = composedParentOf(at)) {
    const style = view.getComputedStyle(at);
    if (style.display === 'contents' || !holds(style, position)) continue;
    // Overflow does not apply to an inline box.
    const boxed = style.display !== 'inline';
    if (boxed && clips(style.overflowX) && outside(paddingSpan(at, 'x'), x)) return true;
    if (boxed && clips(style.overflowY) && outside(paddingSpan(at, 'y'), y)) return true;
    position = style.position;
  }
  return false;
}

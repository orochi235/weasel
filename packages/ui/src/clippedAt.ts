import { composedParentOf } from '@weasel-js/gestures';
import { isContainingBlock } from '@weasel-js/react';
import { paddingSpan } from './paddingSpan';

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
    if (!isContainingBlock(at, position, style)) continue;
    // Overflow does not apply to an inline box.
    const boxed = style.display !== 'inline';
    if (boxed && clips(style.overflowX) && outside(paddingSpan(at, 'x'), x)) return true;
    if (boxed && clips(style.overflowY) && outside(paddingSpan(at, 'y'), y)) return true;
    position = style.position;
  }
  return false;
}

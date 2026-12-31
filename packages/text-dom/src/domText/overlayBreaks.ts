/**
 * The overlay's stand-ins for hard breaks. The browser breaks at `\n` and at no
 * other UAX #14 hard break, so each of those is written as a `<span data-break>`
 * holding a `\n` in its place — one character for one, which keeps DOM offsets
 * equal to source offsets. A CR before an LF is stood in for too, by a character
 * that draws nothing.
 */

import { isHardLineBreak } from '@weasel-js/text';
import { BREAK_ATTR, CRLF_ATTR, ZERO_WIDTH } from './overlayLines';
import { docOf, isElement } from '../ownDocument';

export { BREAK_ATTR, restoreBreak, sourceText } from './overlayLines';

/** Whether `node`, in `overlay`, is in a break stand-in or is one. */
export function inBreakStandIn(overlay: Element, node: Node): boolean {
  const el = isElement(node) ? node : node.parentElement;
  const stand = el?.closest(`[${BREAK_ATTR}]`);
  return stand != null && overlay.contains(stand);
}

/**
 * Append `text` to `parent` as the overlay sets it: a hard break the browser
 * would not break at becomes a `<span data-break>` holding a `\n`, carrying
 * the original's code as hex, and a CR that opens a CRLF one holding a zero-width
 * space. `next` is the code unit that follows `text` in the whole content, for a
 * CRLF split across two runs.
 */
export function appendOverlayText(parent: Node, text: string, next = NaN): void {
  const doc = docOf(parent);
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 10 || !isHardLineBreak(c)) continue;
    if (i > from) parent.appendChild(doc.createTextNode(text.slice(from, i)));
    const span = doc.createElement('span');
    span.setAttribute(BREAK_ATTR, c.toString(16));
    const joinsLf = c === 13 && (i + 1 < text.length ? text.charCodeAt(i + 1) : next) === 10;
    if (joinsLf) span.setAttribute(CRLF_ATTR, '');
    span.textContent = joinsLf ? ZERO_WIDTH : '\n';
    parent.appendChild(span);
    from = i + 1;
  }
  if (from < text.length) parent.appendChild(doc.createTextNode(text.slice(from)));
}

/**
 * The overlay's stand-ins for hard breaks. The browser breaks at `\n` and at no
 * other UAX #14 hard break, so each of those is written as a `<span data-break>`
 * holding a `\n` in its place — one character for one, which keeps DOM offsets
 * equal to source offsets. A CR before an LF is stood in for too, by a character
 * that draws nothing.
 */

import { isHardLineBreak } from '@weasel-js/text';
import { BLOCK_TAGS } from './domOffsets';

export const BREAK_ATTR = 'data-break';

/** A break stand-in's source text: its hard break in place of the line feed or zero-width space it holds, and anything an edit put
 *  in it before or after, read as `sourceText` reads it. */
export function restoreBreak(el: Element, before = ''): string {
  const code = parseInt(el.getAttribute(BREAK_ATTR) ?? '', 16);
  let placed = !Number.isFinite(code);
  let out = '';
  for (const n of el.childNodes) {
    const data = n.nodeType === Node.TEXT_NODE ? (n as Text).data : '';
    const at = placed ? -1 : data.search(/[\n\u200b]/);
    if (at >= 0) {
      out += data.slice(0, at) + String.fromCharCode(code) + data.slice(at + 1);
      placed = true;
    } else out += nodeText(n, before + out);
  }
  return out;
}

/** Whether `node`, in `overlay`, is in a break stand-in or is one. */
export function inBreakStandIn(overlay: Element, node: Node): boolean {
  const el = node instanceof Element ? node : node.parentElement;
  const stand = el?.closest(`[${BREAK_ATTR}]`);
  return stand != null && overlay.contains(stand);
}

/** What a CR that opens a CRLF stands in as: the LF breaks, and a CR would draw as a space. */
const ZERO_WIDTH = '\u200b';

/**
 * Append `text` to `parent` as the overlay sets it: a hard break the browser
 * would not break at becomes a `<span data-break>` holding a `\n`, carrying
 * the original's code as hex, and a CR that opens a CRLF one holding a zero-width
 * space. `next` is the code unit that follows `text` in the whole content, for a
 * CRLF split across two runs.
 */
export function appendOverlayText(parent: Node, text: string, next = NaN): void {
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 10 || !isHardLineBreak(c)) continue;
    if (i > from) parent.appendChild(document.createTextNode(text.slice(from, i)));
    const span = document.createElement('span');
    span.setAttribute(BREAK_ATTR, c.toString(16));
    span.textContent = c === 13 && (i + 1 < text.length ? text.charCodeAt(i + 1) : next) === 10 ? ZERO_WIDTH : '\n';
    parent.appendChild(span);
    from = i + 1;
  }
  if (from < text.length) parent.appendChild(document.createTextNode(text.slice(from)));
}

/** `el`'s text as `domToRuns` reads it: each break stand-in restored, a `<br>` as a line feed, and a
 *  block after any text, `before` included, opening with one. */
export function sourceText(el: Element, before = ''): string {
  let out = '';
  for (const n of el.childNodes) out += nodeText(n, before + out);
  return out;
}

/** One node's part of `sourceText`, after `before`. */
function nodeText(n: ChildNode, before: string): string {
  if (n.nodeType === Node.TEXT_NODE) return (n as Text).data;
  if (!(n instanceof Element)) return '';
  if (n.tagName === 'BR') return '\n';
  if (n.hasAttribute(BREAK_ATTR)) return restoreBreak(n, before);
  const open = BLOCK_TAGS.has(n.tagName) && before.length > 0 ? '\n' : '';
  return open + sourceText(n, before + open);
}

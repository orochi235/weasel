/**
 * The overlay's stand-ins for hard breaks. The browser breaks at `\n` and at no
 * other UAX #14 hard break, so each of those is written as a `<span data-break>`
 * holding a `\n` in its place — one character for one, which keeps DOM offsets
 * equal to source offsets.
 */

import { isHardLineBreak } from '@weasel-js/text';
import { BLOCK_TAGS } from './domOffsets';

export const BREAK_ATTR = 'data-break';

/** A break stand-in's source text: its hard break in place of the line feed it holds, and anything an edit put
 *  in it before or after, read as `sourceText` reads it. */
export function restoreBreak(el: Element, before = ''): string {
  const code = parseInt(el.getAttribute(BREAK_ATTR) ?? '', 16);
  let placed = !Number.isFinite(code);
  let out = '';
  for (const n of el.childNodes) {
    const data = n.nodeType === Node.TEXT_NODE ? (n as Text).data : '';
    const at = placed ? -1 : data.indexOf('\n');
    if (at >= 0) {
      out += data.slice(0, at) + String.fromCharCode(code) + data.slice(at + 1);
      placed = true;
    } else out += nodeText(n, before + out);
  }
  return out;
}

/**
 * Append `text` to `parent` as the overlay sets it: a hard break the browser
 * would not break at becomes a `<span data-break>` holding a `\n`, carrying
 * the original's code as hex. A CR that opens a CRLF is left as it is — the
 * LF breaks, and the CR draws nothing. `next` is the code unit that follows
 * `text` in the whole content, for a CRLF split across two runs.
 */
export function appendOverlayText(parent: Node, text: string, next = NaN): void {
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 10 || !isHardLineBreak(c) || (c === 13 && (i + 1 < text.length ? text.charCodeAt(i + 1) : next) === 10)) continue;
    if (i > from) parent.appendChild(document.createTextNode(text.slice(from, i)));
    const span = document.createElement('span');
    span.setAttribute(BREAK_ATTR, c.toString(16));
    span.textContent = '\n';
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

/**
 * The overlay's stand-ins for hard breaks. The browser breaks at `\n` and at no
 * other UAX #14 hard break, so each of those is written as a `<span data-break>`
 * holding a `\n` in its place — one character for one, which keeps DOM offsets
 * equal to source offsets.
 */

import { isHardLineBreak } from '@weasel-js/text';
import { BLOCK_TAGS } from './domOffsets';

export const BREAK_ATTR = 'data-break';

/** A break stand-in's source text: its hard break, and anything typed into it before or after. */
export function restoreBreak(el: Element): string {
  const text = el.textContent ?? '';
  const code = parseInt(el.getAttribute(BREAK_ATTR) ?? '', 16);
  const at = text.indexOf('\n');
  return at >= 0 && Number.isFinite(code) ? text.slice(0, at) + String.fromCharCode(code) + text.slice(at + 1) : text;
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
  for (const n of el.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) out += (n as Text).data;
    else if (n instanceof Element && n.tagName === 'BR') out += '\n';
    else if (n instanceof Element && n.hasAttribute(BREAK_ATTR)) out += restoreBreak(n);
    else if (n instanceof Element) {
      if (BLOCK_TAGS.has(n.tagName) && before.length + out.length > 0) out += '\n';
      out += sourceText(n, before + out);
    }
  }
  return out;
}

/**
 * Where the first character laid out in an element sits, from a zero-height inline box set just ahead of it, on the
 * line it starts: after it, a text that wraps or ends in a line break would put the box on a later line. The box
 * goes in a span wrapped round the text: appended to a flex container it would be a flex item, off the line. Only a
 * real browser lays text out, so this is for `*.browser.test.*` files.
 */
export function baselineOf(el: Element): number {
  const doc = el.ownerDocument;
  const { text, offset } = firstLaidOut(el);
  const wrap = doc.createElement('span');
  const probe = doc.createElement('span');
  probe.style.display = 'inline-block';
  const original = text.data;
  text.replaceWith(wrap);
  wrap.append(text);
  const rest = text.splitText(offset);
  wrap.insertBefore(probe, rest);
  const y = probe.getBoundingClientRect().bottom;
  rest.remove();
  text.data = original;
  wrap.replaceWith(text);
  return y;
}

/** The first character under `el` that layout gives a box of any area: hidden text, collapsed white space, and a
 *  line break get none, and a nonbreaking space does. */
function firstLaidOut(el: Element): { text: Text; offset: number } {
  const range = el.ownerDocument.createRange();
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode() as Text | null; text; text = walker.nextNode() as Text | null) {
    let offset = 0;
    for (const char of text.data) {
      range.setStart(text, offset);
      range.setEnd(text, offset + char.length);
      if ([...range.getClientRects()].some((r) => r.width > 0 && r.height > 0)) return { text, offset };
      offset += char.length;
    }
  }
  throw new Error('baselineOf: the element shows no text');
}

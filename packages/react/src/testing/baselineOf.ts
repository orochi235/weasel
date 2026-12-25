/**
 * Where an element's first text sits, from a zero-height inline box set just ahead of it, on the line its first
 * character starts: after it, a text that wraps or ends in a line break would put the box on a later line. The box
 * goes in a span wrapped round the text: appended to a flex container it would be a flex item, off the line. Only a
 * real browser lays text out, so this is for `*.browser.test.*` files.
 */
export function baselineOf(el: Element): number {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (n) =>
    n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
  );
  const text = walker.nextNode() as Text | null;
  if (!text?.parentNode) throw new Error('baselineOf: the element holds no text');
  const wrap = document.createElement('span');
  const probe = document.createElement('span');
  probe.style.display = 'inline-block';
  const original = text.data;
  text.parentNode.replaceChild(wrap, text);
  wrap.append(text);
  // Ahead of the first character drawn, past any white space a `pre` style would break a line on.
  const rest = text.splitText(original.search(/\S/));
  wrap.insertBefore(probe, rest);
  const y = probe.getBoundingClientRect().bottom;
  rest.remove();
  text.data = original;
  wrap.replaceWith(text);
  return y;
}

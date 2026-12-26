import type { Span } from '@weasel-js/ui-input';

/** Where `el`'s padding box, less any scrollbar, lies on screen along `axis`, at the scale a transform draws it. */
export function paddingSpan(el: Element, axis: 'x' | 'y'): Span {
  const r = el.getBoundingClientRect();
  const [start, drawn, laid, border, size] = axis === 'y'
    ? [r.top, r.height, (el as HTMLElement).offsetHeight, el.clientTop, el.clientHeight]
    : [r.left, r.width, (el as HTMLElement).offsetWidth, el.clientLeft, el.clientWidth];
  // An SVG element has no offset size.
  const scale = laid ? drawn / laid : 1;
  const from = start + border * scale;
  return { from, to: from + size * scale };
}

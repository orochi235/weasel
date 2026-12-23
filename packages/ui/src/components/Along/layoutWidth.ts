import { cssPx } from '@weasel-js/react';

const px = (value: string): number => Number.parseFloat(value) || 0;

/**
 * `el`'s border-box width before any transform, to the fraction of a px that `offsetWidth` rounds away. Where its
 * style gives no px width (`auto` on an inline box) or one that disagrees with `offsetWidth` by more than rounding, it
 * is `offsetWidth`.
 */
export function layoutWidth(el: HTMLElement): number {
  return layoutLength(el);
}

export function layoutLength(el: HTMLElement, vertical = false): number {
  const whole = vertical ? el.offsetHeight : el.offsetWidth;
  if (whole === 0) return 0;
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  const width = style ? Number.parseFloat(vertical ? style.height : style.width) : Number.NaN;
  if (style === undefined || !Number.isFinite(width)) return whole;
  const edges = style.boxSizing === 'border-box' ? 0
    : vertical
      ? px(style.paddingTop) + px(style.paddingBottom) + px(style.borderTopWidth) + px(style.borderBottomWidth)
      : px(style.paddingLeft) + px(style.paddingRight) + px(style.borderLeftWidth) + px(style.borderRightWidth);
  const exact = width + edges;
  return Math.abs(exact - whole) < 1 ? exact : whole;
}

/** The length inside `el`'s padding, across or down. */
export function contentLength(el: HTMLElement, vertical = false): number {
  const style = getComputedStyle(el);
  const inside = vertical
    ? el.clientHeight - cssPx(style.paddingTop) - cssPx(style.paddingBottom)
    : el.clientWidth - cssPx(style.paddingLeft) - cssPx(style.paddingRight);
  return Math.max(0, inside);
}

/** The px a computed length comes to, a percentage being of `whole`. */
const lengthPx = (value: string, whole: () => number): number =>
  (value.trim().endsWith('%') ? (cssPx(value) / 100) * whole() : cssPx(value));

/** The px between two items along `el`'s line, across or down: a percentage is of its content box on that axis. */
export function gapPx(el: HTMLElement, vertical = false): number {
  const style = getComputedStyle(el);
  return lengthPx(vertical ? style.rowGap : style.columnGap, () => contentLength(el, vertical));
}

/** Wider than any cap a page sets, and within what every engine can lay out. */
const UNCAPPED = 1_000_000;

/**
 * The px `el`'s `max-inline-size` caps it at, in the box its `box-sizing` names: `Infinity` with none, or with a
 * percentage of nothing definite. A cap with a percentage in it is read by laying `el` out wider than any cap and
 * putting its inline style back, so a caller lays the page out again before an observer reads it.
 */
export function capPx(el: HTMLElement): number {
  const style = getComputedStyle(el);
  const cap = style.maxInlineSize;
  if (!cap.includes('%')) return cap.endsWith('px') ? cssPx(cap) : Number.POSITIVE_INFINITY;
  const had = el.getAttribute('style');
  const probe = { 'inline-size': `${UNCAPPED}px`, 'min-inline-size': '0', flex: 'none', transition: 'none' };
  for (const [name, value] of Object.entries(probe)) el.style.setProperty(name, value, 'important');
  const width = cssPx(style.inlineSize);
  if (had === null) el.removeAttribute('style');
  else el.style.cssText = had;
  return width > 0 && width < UNCAPPED ? width : Number.POSITIVE_INFINITY;
}

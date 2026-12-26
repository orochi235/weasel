import { cssPx } from '@weasel-js/react';

const px = (value: string): number => Number.parseFloat(value) || 0;

const SIDES = {
  width: { offset: 'offsetWidth', edges: ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] },
  height: { offset: 'offsetHeight', edges: ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'] },
} as const;

/**
 * Whether `el` has a layout box: not `display: none`, inside one, or detached. A real box under half a px across has
 * offset lengths of 0 and still has one.
 */
export const laidOut = (el: HTMLElement): boolean => el.offsetWidth !== 0 || el.offsetHeight !== 0 || el.getClientRects().length > 0;

/** {@link layoutWidth} or {@link layoutHeight}, by `side`. */
export function layoutLength(el: HTMLElement, side: 'width' | 'height'): number {
  const { offset, edges } = SIDES[side];
  const whole = el[offset];
  // No layout box at all, where the computed length is only what was specified.
  if (whole === 0 && !laidOut(el)) return 0;
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  const length = style ? Number.parseFloat(style[side]) : Number.NaN;
  if (style === undefined || !Number.isFinite(length)) return whole;
  const exact = style.boxSizing === 'border-box' ? length : edges.reduce((sum, edge) => sum + px(style[edge]), length);
  return Math.abs(exact - whole) < 1 ? exact : whole;
}

/**
 * `el`'s border-box width before any transform, to the fraction of a px that `offsetWidth` rounds away. Where its
 * style gives no px width (`auto` on an inline box) or one that disagrees with `offsetWidth` by more than rounding, it
 * is `offsetWidth`.
 */
export const layoutWidth = (el: HTMLElement): number => layoutLength(el, 'width');

/** As {@link layoutWidth}, of the height. */
export const layoutHeight = (el: HTMLElement): number => layoutLength(el, 'height');

/** The length inside `el`'s padding, across or down. */
export function contentLength(el: HTMLElement, vertical = false): number {
  const style = getComputedStyle(el);
  const inside = vertical
    ? el.clientHeight - cssPx(style.paddingTop) - cssPx(style.paddingBottom)
    : el.clientWidth - cssPx(style.paddingLeft) - cssPx(style.paddingRight);
  return Math.max(0, inside);
}

/**
 * The px between two items along `el`'s line, across (`column-gap`) or down (`row-gap`): a percentage, or a `calc()`
 * with one in it, is of its content box on that axis, as a straight run resolves it.
 */
export function gapPx(el: HTMLElement, vertical = false): number {
  const style = getComputedStyle(el);
  const gap = vertical ? style.rowGap : style.columnGap;
  if (gap === '' || gap === 'normal' || gap.endsWith('px')) return cssPx(gap);
  const doc = el.ownerDocument;
  const container = doc.createElement('div');
  const probe = doc.createElement('div');
  container.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; overflow: hidden; visibility: hidden; contain: strict;';
  const content = `${contentLength(el, vertical)}px`;
  container.style.width = vertical ? '0' : content;
  container.style.height = vertical ? content : '0';
  probe.style.cssText = 'all: initial; display: block;';
  if (vertical) probe.style.height = gap;
  else probe.style.width = gap;
  container.append(probe);
  doc.documentElement.append(container);
  try {
    return layoutLength(probe, vertical ? 'height' : 'width');
  } finally {
    container.remove();
  }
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

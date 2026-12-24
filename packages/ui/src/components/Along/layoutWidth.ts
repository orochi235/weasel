const px = (value: string): number => Number.parseFloat(value) || 0;

const SIDES = {
  width: { offset: 'offsetWidth', edges: ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] },
  height: { offset: 'offsetHeight', edges: ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'] },
} as const;

function layoutLength(el: HTMLElement, side: 'width' | 'height'): number {
  const { offset, edges } = SIDES[side];
  const whole = el[offset];
  if (whole === 0) return 0;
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

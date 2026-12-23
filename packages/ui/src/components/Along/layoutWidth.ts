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

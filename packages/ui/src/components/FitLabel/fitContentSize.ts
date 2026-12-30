import { cssPx } from '@weasel-js/react';

export interface ContentSize {
  width: number;
  height: number;
}

/** A content box in layout pixels, in the same coordinates as a resize observation. */
export function fitContentSize(el: HTMLElement): ContentSize {
  if (!el.getClientRects().length) return { width: 0, height: 0 };
  const css = getComputedStyle(el);
  const borderBox = css.boxSizing === 'border-box';
  const width = cssPx(css.width);
  const height = cssPx(css.height);
  const borderX = cssPx(css.borderLeftWidth) + cssPx(css.borderRightWidth);
  const borderY = cssPx(css.borderTopWidth) + cssPx(css.borderBottomWidth);
  const paddingX = cssPx(css.paddingLeft) + cssPx(css.paddingRight);
  const paddingY = cssPx(css.paddingTop) + cssPx(css.paddingBottom);
  const scrollbarX = Math.max(0, Math.round(el.offsetWidth - el.clientWidth - borderX));
  const scrollbarY = Math.max(0, Math.round(el.offsetHeight - el.clientHeight - borderY));
  return {
    width: Math.max(0, width - scrollbarX - (borderBox ? borderX + paddingX : 0)),
    height: Math.max(0, height - scrollbarY - (borderBox ? borderY + paddingY : 0)),
  };
}

export function sameFitSize(a: ContentSize | undefined, b: ContentSize): boolean {
  // Computed CSS lengths can round their serialization of fractional layout pixels.
  return a !== undefined && Math.abs(a.width - b.width) < 0.001 && Math.abs(a.height - b.height) < 0.001;
}

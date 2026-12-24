import { useState } from 'react';
import { sameList } from '@weasel-js/react';
import { layoutHeight, layoutWidth } from '../Along/layoutWidth';
import { useResizeWatch, type WatchedElements } from './useResizeWatch';

/** An element's laid-out size in CSS px. */
export interface BoxSize {
  width: number;
  height: number;
}

const NONE: BoxSize = { width: 0, height: 0 };

// Duck-typed, not `instanceof HTMLElement`: a slider portaled into an iframe has that window's HTMLElement.
export const hasLayoutBox = (el: Element): el is HTMLElement => typeof (el as Partial<HTMLElement>).offsetWidth === 'number';

/** An element's laid-out size, to the fraction of a px, which a CSS transform on it or an ancestor leaves alone. */
export const layoutBox = (el: HTMLElement): BoxSize => ({ width: layoutWidth(el), height: layoutHeight(el) });

const same = (a: readonly BoxSize[], b: readonly BoxSize[]): boolean =>
  sameList(a, b, (x, y) => x.width === y.width && x.height === y.height);

/**
 * The size of each element `elements` names, measured once they are laid out
 * and again whenever one resizes or the elements it names change.
 * Empty until the first layout, which lands before the first paint.
 * `untransformed` reads an HTMLElement's layout size, which a CSS transform leaves alone.
 */
export function useBoxes(
  elements: () => WatchedElements,
  opts?: { untransformed?: boolean },
): readonly BoxSize[] {
  const [boxes, setBoxes] = useState<readonly BoxSize[]>([]);
  const untransformed = opts?.untransformed ?? false;
  useResizeWatch(elements, (els) => {
    const next = els.map((el) => {
      if (!el) return NONE;
      if (untransformed && hasLayoutBox(el)) return layoutBox(el);
      const r = el.getBoundingClientRect();
      return { width: r.width, height: r.height };
    });
    setBoxes((prev) => (same(prev, next) ? prev : next));
  }, { atStart: true, key: untransformed });
  return boxes;
}

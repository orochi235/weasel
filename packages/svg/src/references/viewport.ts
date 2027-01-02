/** Entering the viewport a nested `<svg>` or a `<symbol>` establishes. */
import { gradientsWithin, type GradientTable } from '../paint/readGradients';
import { hasEmptyViewport } from '../properties/lengths';
import type { StyleContext } from '../cascade/cascade';
import type { Matrix } from '../types';
import { contentOffset } from './contentOffset';

/** What the content of a viewport is drawn with: the move from its element's space, and the paint servers as it sees them. */
export interface EnteredViewport {
  offset: Matrix;
  paints: GradientTable;
}

/** What `el`, whose own style is `style`, draws its content with; null where it has no area, and SVG draws none of it. */
export function enterViewport(
  el: Element, style: StyleContext, gradients: GradientTable, onWarn: (m: string) => void,
): EnteredViewport | null {
  if (hasEmptyViewport(el, onWarn)) return null;
  return { offset: contentOffset(el, style, onWarn), paints: gradientsWithin(gradients, el) };
}

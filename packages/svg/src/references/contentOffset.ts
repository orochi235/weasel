/** Where an element's content sits in its own user space. */
import { fontSizeOf } from '../properties/fontSize';
import { readLength } from '../properties/lengths';
import type { StyleContext } from '../cascade/cascade';
import { tagOf } from '../read/svgTag';
import { IDENTITY_MATRIX, type Matrix } from '../types';

/** The move a `<use>`, a `<symbol>`, or a nested `<svg>` draws its content through inside its own transform: its `x` and `y`. `style`
 *  is `el`'s own, read from its place in the document where a length needs it and none is given. No move for any other element, the root among them, whose `x` and `y` SVG ignores. */
export function contentOffset(el: Element, style: StyleContext | undefined, onWarn: (m: string) => void): Matrix {
  const tag = tagOf(el);
  if (tag !== 'use' && tag !== 'symbol' && (tag !== 'svg' || el === el.ownerDocument.documentElement)) return IDENTITY_MATRIX;
  const em = style && fontSizeOf(style);
  return [1, 0, 0, 1, readLength(el, 'x', 'x', 0, onWarn, em), readLength(el, 'y', 'y', 0, onWarn, em)];
}

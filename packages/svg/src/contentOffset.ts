/** Where an element's content sits in its own user space. */
import { fontSizeOf } from './fontSize';
import { readLength } from './lengths';
import type { StyleContext } from './cascade';
import { tagOf } from './svgTag';
import { IDENTITY_MATRIX, type Matrix } from './types';

/** The move a `<use>` or a nested `<svg>` draws its content through inside its own transform: its `x` and `y`. `style`
 *  is `el`'s own. No move for any other element, the root among them, whose `x` and `y` SVG ignores. */
export function contentOffset(el: Element, style: StyleContext, onWarn: (m: string) => void): Matrix {
  const tag = tagOf(el);
  if (tag !== 'use' && (tag !== 'svg' || el === el.ownerDocument.documentElement)) return IDENTITY_MATRIX;
  const em = fontSizeOf(style);
  return [1, 0, 0, 1, readLength(el, 'x', 'x', 0, onWarn, em), readLength(el, 'y', 'y', 0, onWarn, em)];
}

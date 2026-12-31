/** What an SVG or MathML element's tag says about how its contents read as text. Their names are case-sensitive. */

import { isHtmlElement } from '../ownDocument';
import { isSvgElement } from '../domText/ownCss';
import type { Box } from './pasteElements';

const names = (list: string): ReadonlySet<string> => new Set(list.split(' '));

/** SVG elements that draw nothing where they stand. */
const SVG_UNSEEN = names('title desc metadata style script defs symbol clipPath mask marker pattern linearGradient radialGradient');
const SVG_INLINE_TEXT = names('tspan textPath a');

/** The MathML elements that hold a formula's characters. */
const MATH_TOKENS = names('mi mn mo ms mtext');

/** The box the tag of `el`, which is no HTML element, gives it. */
export function foreignBox(el: Element): Box {
  const { localName } = el;
  if (isSvgElement(el)) {
    if (SVG_UNSEEN.has(localName)) return 'none';
    return localName === 'text' || localName === 'foreignObject' ? 'block' : 'inline';
  }
  if (localName === 'annotation' || localName === 'annotation-xml') return 'none';
  return localName === 'math' && el.getAttribute('display')?.toLowerCase() === 'block' ? 'block' : 'inline';
}

/** Whether text directly in `el` is drawn, given whether it is directly in its parent: a drawing's is only in its
 *  `<text>` elements, and a formula's only in its tokens. */
export function drawsText(el: Element, inherited: boolean): boolean {
  if (isHtmlElement(el)) return true;
  const { localName } = el;
  if (!isSvgElement(el)) return MATH_TOKENS.has(localName);
  return localName === 'text' || localName === 'foreignObject' || (inherited && SVG_INLINE_TEXT.has(localName));
}

/** Whether `el` shows its first child element alone. */
export const showsFirstChild = (el: Element): boolean =>
  !isHtmlElement(el) && !isSvgElement(el) && (el.localName === 'semantics' || el.localName === 'maction');

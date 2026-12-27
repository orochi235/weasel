import { emsPer, fontSizeOf } from '../properties/fontSize';
import { dimension } from '../properties/propertyLengths';
import { deriveStyle, EMPTY_STYLE, type StyleContext } from './cascade';
import { instanceParentOf } from './useInstances';

/** The cascade as it stands on `el`, walked down from the root: in a copy a `<use>` draws, through that `<use>`. */
export function styleAt(el: Element): StyleContext {
  const chain: Element[] = [];
  for (let e: Element | null = el; e; e = instanceParentOf(e)) chain.unshift(e);
  return chain.reduce<StyleContext>((style, e) => deriveStyle(style, e), EMPTY_STYLE);
}

/** `value`, set on `from`, as an element that inherits it explicitly takes it: a length in `em` or `ex` computed at `from`'s
 *  font size, and anything else as it is written. */
export function inheritedFrom(from: Element, value: string): string {
  const d = dimension(value.trim());
  const ems = d && emsPer(d.unit);
  return ems === undefined ? value : `${d!.n * ems * fontSizeOf(styleAt(from))}px`;
}

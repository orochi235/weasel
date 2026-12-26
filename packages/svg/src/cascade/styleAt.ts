import { deriveStyle, EMPTY_STYLE, type StyleContext } from './cascade';
import { instanceParentOf } from './useInstances';

/** The cascade as it stands on `el`, walked down from the root: in a copy a `<use>` draws, through that `<use>`. */
export function styleAt(el: Element): StyleContext {
  const chain: Element[] = [];
  for (let e: Element | null = el; e; e = instanceParentOf(e)) chain.unshift(e);
  return chain.reduce<StyleContext>((style, e) => deriveStyle(style, e), EMPTY_STYLE);
}

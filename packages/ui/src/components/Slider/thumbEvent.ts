import type { SyntheticEvent } from 'react';

const SLIDER = '[role="slider"], input[type="range"]';

/** Whether an event a thumb's React handler hears is that thumb's own, rather than one of a slider drawn inside it or of
 *  a portal its content renders, both of which bubble to it through the React tree. */
export function isThumbEvent(e: SyntheticEvent): boolean {
  return e.nativeEvent.composedPath().find((el) => (el as Partial<Element>).matches?.(SLIDER)) === e.currentTarget;
}

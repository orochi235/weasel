/** How deep elements may nest, `<use>` references included, before what is deeper is left undrawn;
 *  and how deep metadata may nest before what is deeper is dropped. */
export const NESTING_LIMIT = 512;

/** How deep the element walk is now: every walk that goes down into an element's children counts on from here. */
let nesting = 0;

/** `read`, which goes one level of elements deeper, or `undefined` when that passes {@link NESTING_LIMIT}, which
 *  `onWarn` hears of where it is given. */
export function nested<T>(onWarn: ((m: string) => void) | undefined, read: () => T): T | undefined {
  if (nesting >= NESTING_LIMIT) {
    onWarn?.(`elements nest more than ${NESTING_LIMIT} deep; what is deeper is not drawn`);
    return undefined;
  }
  nesting++;
  try {
    return read();
  } finally {
    nesting--;
  }
}

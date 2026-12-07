/** Tab order: targets that declare a place come first, ascending, then the rest in the order given. In the DOM a
 *  positive `tabindex` declares one and `0` does not. */
export function tabSort<T>(targets: readonly T[], declared: (target: T) => number | undefined): T[] {
  // Array.prototype.sort is stable, so ties and the undeclared keep the given order.
  return [...targets].sort((a, b) => placeFor(a, declared) - placeFor(b, declared));
}

const placeFor = <T>(t: T, declared: (target: T) => number | undefined): number => declared(t) ?? Number.POSITIVE_INFINITY;

/** Whether `a` comes before `b` in the tab order {@link tabSort} makes with `declared`: the earlier declared place,
 *  then `isBefore` (document order, say) between equal places. It is what {@link tabStep} needs to step from a
 *  target out of that order. */
export function tabBefore<T>(
  declared: (target: T) => number | undefined, isBefore: (a: T, b: T) => boolean,
): (a: T, b: T) => boolean {
  return (a, b) => {
    const pa = placeFor(a, declared);
    const pb = placeFor(b, declared);
    return pa === pb ? isBefore(a, b) : pa < pb;
  };
}

/** The target one Tab step from `from` through `order`, or null past either end. From nothing, `'next'` is the
 *  first and `'prev'` the last. A `from` that is out of the order (hidden since it took focus, say) steps from where
 *  it sits, which `isBefore` says in the order's own terms ({@link tabBefore} for one `tabSort` made); without it,
 *  such a `from` steps as nothing does. */
export function tabStep<T>(
  order: readonly T[], from: T | null, direction: 'next' | 'prev', isBefore?: (a: T, b: T) => boolean,
): T | null {
  const forward = direction === 'next';
  const here = from === null ? -1 : order.indexOf(from);
  let at: number;
  if (here !== -1) at = here + (forward ? 1 : -1);
  else if (from === null || !isBefore) at = forward ? 0 : order.length - 1;
  else {
    const after = order.findIndex((t) => isBefore(from, t));
    const end = after === -1 ? order.length : after;
    at = forward ? end : end - 1;
  }
  return order[at] ?? null;
}

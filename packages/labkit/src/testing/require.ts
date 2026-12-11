// Reads for tests that throw a named error where a non-null assertion would let a miss through.

/** `value`, or a throw naming `what` when it is null or undefined. */
export function requireValue<T>(value: T | null | undefined, what = 'the value'): T {
  if (value == null) throw new Error(`${what} is missing`);
  return value;
}

/** The item at `index`, counted from the end when negative, or a throw when there is none. */
export function requireAt<T>(items: ArrayLike<T>, index: number): T {
  const at = index < 0 ? items.length + index : index;
  const item = at >= 0 && at < items.length ? items[at] : undefined;
  if (item === undefined) throw new Error(`no item at ${index} of ${items.length}`);
  return item;
}

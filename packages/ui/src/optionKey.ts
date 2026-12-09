/** What an option's `value` may be: the key a `Select`, a `ComboBox`, or `useAsyncOptions` identifies it by. */
export type OptionKey = string | number;

/** A React key for an option's `value` that keeps a number apart from the string of its digits (`1` from `'1'`). */
export function elementKeyFor(value: OptionKey): string {
  return `${typeof value}:${value}`;
}

/** Throws on two option values that read the same as text, as `1` and `'1'` do: React Aria keys rows by that text, so
 *  `owner`'s list could not draw them apart. */
export function assertDistinctValues(owner: string, values: Iterable<OptionKey>): void {
  const seen = new Set<string>();
  for (const value of values) {
    const text = String(value);
    if (seen.has(text)) throw new RangeError(`weasel: ${owner} has two options whose values read "${text}"; each option's value must differ from every other's as text.`);
    seen.add(text);
  }
}

/** What an option's `value` may be: the key a `Select`, a `ComboBox`, or `useAsyncOptions` identifies it by. */
export type OptionKey = string | number;

/** A React key for an option's `value` that keeps a number apart from the string of its digits (`1` from `'1'`). */
export function elementKeyFor(value: OptionKey): string {
  return `${typeof value}:${value}`;
}

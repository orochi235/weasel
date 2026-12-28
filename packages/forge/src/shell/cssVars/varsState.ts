import type { TokenScale } from '@weasel-js/labkit';
import type { CssOverrides } from './overrides';

type Named<T> = Readonly<Record<string, T>>;

/** What an edit in the panel changes: the trial's overrides, and the scale each group's were generated from. */
export interface VarsState {
  readonly overrides: CssOverrides;
  readonly scales: Named<TokenScale>;
}

/**
 * An edit as what it changes in whatever state it lands on: the value of each override and each group's scale it
 * writes, or null to drop it.
 */
export interface VarsChange {
  readonly overrides: Named<string | null>;
  readonly scales: Named<TokenScale | null>;
}

function changed<T>(held: Named<T>, changes: Named<T | null>): Named<T> {
  const written = Object.entries(changes);
  if (written.length === 0) return held;
  return Object.fromEntries([
    ...Object.entries(held).filter(([name]) => !Object.hasOwn(changes, name)),
    ...written.filter((entry): entry is [string, T & {}] => entry[1] !== null),
  ]);
}

/** `state` with `change` made to it. */
export const withChange = (state: VarsState, change: VarsChange): VarsState => ({
  overrides: changed(state.overrides, change.overrides),
  scales: changed(state.scales, change.scales),
});

/** `first` and then `next`, as one change. */
export const mergeChanges = (first: VarsChange, next: VarsChange): VarsChange => ({
  overrides: { ...first.overrides, ...next.overrides },
  scales: { ...first.scales, ...next.scales },
});

/** Whether `a` and `b` write a token in common, a scale's steps counted as its tokens. */
export const writesSame = (a: VarsChange, b: VarsChange): boolean =>
  Object.keys(b.overrides).some((name) => Object.hasOwn(a.overrides, name));

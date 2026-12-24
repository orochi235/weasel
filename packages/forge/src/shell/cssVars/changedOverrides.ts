import { getOwn } from '@weasel-js/registry';
import type { CssOverrides } from './overrides';

/** Each override `to` holds at another value than `from`, and each it no longer holds, as null. */
export function changedOverrides(from: CssOverrides, to: CssOverrides): [name: string, value: string | null][] {
  return [...new Set([...Object.keys(from), ...Object.keys(to)])]
    .filter((name) => getOwn(from, name) !== getOwn(to, name))
    .map((name) => [name, getOwn(to, name) ?? null]);
}

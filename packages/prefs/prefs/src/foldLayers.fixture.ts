import { PREF_ELSE, type PrefOverrides, type PrefOverridesLookup, type PrefScope } from '@weasel-js/prefs-schema';
import { prefChainOf } from '@weasel-js/prefs-schema/internal';

export const DEFAULT = 'default';
const byLastDot = (id: string): string | undefined => (id.includes('.') ? id.slice(0, id.lastIndexOf('.')) : undefined);
const MODES: Record<string, string> = { dim: 'dark' };
export const chainOf = prefChainOf((selector) => (selector === 'where' ? byLastDot : selector === 'mode' ? (id) => (Object.hasOwn(MODES, id) ? MODES[id] : undefined) : undefined));

export const split = (by: string) => ($in: Record<string, unknown>, ...rest: [unknown?]): PrefScope =>
  ({ $by: by, $in, ...(rest.length ? { [PREF_ELSE]: rest[0] } : {}) });
export const listing = (lists: Record<string, PrefOverrides>): PrefOverridesLookup => (selector) => (Object.hasOwn(lists, selector) ? lists[selector] : undefined);

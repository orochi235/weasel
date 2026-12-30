import { deepEqual, sameList } from '@weasel-js/registry';
import type { TokenEntry, TokenScale } from './tokenTypes';

/** Whether two entries draw alike. Consumers rebuild their entries each render, so identity cannot say. */
export const sameToken = (a: TokenEntry, b: TokenEntry): boolean =>
  a === b ||
  (a.name === b.name &&
    a.group === b.group &&
    a.type === b.type &&
    a.value === b.value &&
    a.overridden === b.overridden &&
    a.description === b.description);

interface GroupProps {
  readonly tokens: readonly TokenEntry[];
  readonly panelTokens: readonly TokenEntry[];
  readonly generator?: TokenScale;
}

/** `memo`'s comparison for a family or a scale: its tokens and generator by what they hold, every other prop by identity. */
export function sameGroup<P extends GroupProps>(a: P, b: P): boolean {
  const names = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof P>;
  for (const name of names) {
    if (name === 'tokens' || name === 'panelTokens' || name === 'generator') continue;
    if (!Object.is(a[name], b[name])) return false;
  }
  return sameList(a.tokens, b.tokens, sameToken) && sameList(a.panelTokens, b.panelTokens, sameToken) && deepEqual(a.generator, b.generator);
}

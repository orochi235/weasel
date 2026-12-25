import { setOwn, getOwn } from '@weasel-js/registry';
import { withAlpha } from './color.ts';
import type { FlatTokens, ResolvedTokenMap, TokenValue } from './types.ts';
import { serializeTokenValue } from './value.ts';
import { refTarget } from './ref.ts';

export { refPath, refTarget } from './ref.ts';

/**
 * Resolve flat tokens to final CSS-ready strings.
 *
 * Merge modes before calling: this function has no notion of modes, only of a
 * complete token set.
 */
export function resolveTokens(tokens: FlatTokens): ResolvedTokenMap {
  const out: ResolvedTokenMap = {};
  const inProgress = new Set<string>();

  const resolveOne = (name: string): string => {
    if (Object.hasOwn(out, name)) return out[name]!;

    const token = getOwn(tokens, name);
    if (!token) throw new Error(`Unknown token "${name}"`);

    if (inProgress.has(name)) {
      throw new Error(`Reference cycle at token "${name}" (${[...inProgress].join(' → ')})`);
    }
    inProgress.add(name);

    const target = refTarget(token.value);
    let value: string;
    if (target === null) {
      value = serializeTokenValue(token.type, token.value);
    } else if (!Object.hasOwn(tokens, target)) {
      throw new Error(`Token "${name}" references "${target}", which is not defined`);
    } else {
      value = resolveOne(target);
    }

    if (token.alpha !== undefined) value = withAlpha(value, token.alpha);

    inProgress.delete(name);
    setOwn(out, name, value);
    return value;
  };

  for (const name of Object.keys(tokens)) resolveOne(name);
  return out;
}

/** Merge a mode's tokens over the mode-invariant set. Later wins. */
export function mergeTokens(base: FlatTokens, mode: FlatTokens): FlatTokens {
  return { ...base, ...mode };
}

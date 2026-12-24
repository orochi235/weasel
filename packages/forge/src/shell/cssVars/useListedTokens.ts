import type { TokenEntry } from '@weasel-js/labkit';
import { useMemo, useState } from 'react';

interface Listed {
  readonly query: string;
  readonly tab: string;
  readonly names: ReadonlySet<string>;
}

/**
 * The names of the `tokens` that `filter` lists, or undefined when it is empty. One listed stays listed until the filter
 * or the tab changes, since an edit to a value the filter matched would otherwise remove the control it is made in.
 */
export function useListedTokens(tokens: readonly TokenEntry[], filter: string, tab: string): ReadonlySet<string> | undefined {
  const query = filter.trim().toLowerCase();
  const matches = useMemo(
    () => (query ? tokens.filter(({ name, value }) => name.toLowerCase().includes(query) || value.toLowerCase().includes(query)) : []),
    [tokens, query],
  );
  const [was, setWas] = useState<Listed>({ query: '', tab, names: new Set() });
  let listed = was;
  const same = was.query === query && was.tab === tab;
  if (!same || matches.some(({ name }) => !was.names.has(name))) {
    listed = { query, tab, names: new Set([...(same ? was.names : []), ...matches.map(({ name }) => name)]) };
    setWas(listed);
  }
  return query ? listed.names : undefined;
}

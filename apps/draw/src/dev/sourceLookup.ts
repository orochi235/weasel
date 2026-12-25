import { useSyncExternalStore } from 'react';
import sourceIndex from 'virtual:weasel-source-index';
import { createEmitter, getOwn } from '@weasel-js/registry';
import type { SourceIndex, SourceMatch } from './sourceIndex.types';

export type { SourceMatch } from './sourceIndex.types';

let current: SourceIndex = sourceIndex;
const changed = createEmitter();

/** Take `next` as the index and re-render every reader of it. The dev server pushes one when a source file changes. */
export function replaceSourceIndex(next: SourceIndex): void {
  current = next;
  changed.emit();
}

// The plugin pushes a new index while a tab has this module loaded; take it without a page reload.
import.meta.hot?.accept('virtual:weasel-source-index', (mod) => {
  if (mod) replaceSourceIndex((mod as unknown as { default: SourceIndex }).default);
});

/** Where `symbol` is exported, across every package's source and draw's own,
 *  or null. Read from `virtual:weasel-source-index`, which the Vite plugin of
 *  that name builds from the files on disk. */
export function findSourceMatch(symbol: string): SourceMatch | null {
  return getOwn(current, symbol) ?? null;
}

/** {@link findSourceMatch} for a component, re-rendering it when the dev server pushes a new index; null for no symbol. */
export function useSourceMatch(symbol: string | null | undefined): SourceMatch | null {
  const index = useSyncExternalStore(changed.subscribe, () => current);
  return symbol ? (getOwn(index, symbol) ?? null) : null;
}

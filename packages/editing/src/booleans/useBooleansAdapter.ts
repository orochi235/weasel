import { useEffect } from 'react';
import { useOptionalDepRegistry } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { BooleansAdapter } from './booleans';

/** Publish a Boolean-ops adapter so the built-in Pathfinder actions can run.
 *  Silently does nothing outside a `<DepRegistryProvider>`. */
export function useBooleansAdapter(adapter: BooleansAdapter): void {
  const registry = useOptionalDepRegistry();
  const latest = useLatest(adapter);
  useEffect(() => registry?.register('booleansAdapter', () => latest.current), [registry, latest]);
}

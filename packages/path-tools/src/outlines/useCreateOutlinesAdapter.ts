import { useEffect } from 'react';
import { useOptionalDepRegistry } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { CreateOutlinesAdapter } from './createOutlines';

/** Publish a Create Outlines adapter so the built-in `createOutlines` action
 *  can run. Silently does nothing outside a `<DepRegistryProvider>`. */
export function useCreateOutlinesAdapter(adapter: CreateOutlinesAdapter): void {
  const registry = useOptionalDepRegistry();
  const latest = useLatest(adapter);
  useEffect(() => registry?.register('createOutlinesAdapter', () => latest.current), [registry, latest]);
}

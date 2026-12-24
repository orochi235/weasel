import type { ReactNode } from 'react';
import { DepRegistryScope } from '@weasel-js/routing/react';

/** Hand down the dep registry in scope, or one of its own where none is, so a
 *  consumer's dep sources are not shadowed by a nested canvas. */
export function DepRegistryProviderIfRoot({ children }: { children: ReactNode }) {
  return <DepRegistryScope>{children}</DepRegistryScope>;
}

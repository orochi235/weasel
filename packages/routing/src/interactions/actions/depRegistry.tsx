/** The React seam over the dep registry in `./depNode`: its provider and hooks. */
import {
  createContext, useContext, useEffect, useMemo, useState,
  type ReactNode,
} from 'react';
import type { DepSchema, DepName } from '../../index';
import { createDepRegistry, rankedDepRegistry, type DepRegistry, type DepRegisterOptions, type DepSource } from './depNode';
import { useLatest } from '@weasel-js/react';

export type { DepSchema, DepName, DepRegistry, DepRegisterOptions, DepSource };
export { DepNode, depNodeOf, createDepRegistry, rankedDepRegistry } from './depNode';

/** @internal The context `<InputScope>` provides a scope's dep registry through. */
export const DepRegistryContext = createContext<DepRegistry | null>(null);

/** Provides a root dep registry. `<SceneCanvas>` gets one from its `<InputScope>`, which
 *  makes a root only when no registry is above it; a consumer registering its own dep
 *  sources must be inside one. */
export function DepRegistryProvider({ children }: { children: ReactNode }) {
  return <DepRegistryScope isolate>{children}</DepRegistryScope>;
}

/** Hands down the dep registry in scope, or a root of its own under `isolate` and where none is in scope. Its tree
 *  is the same element either way, so switching never remounts `children`. */
export function DepRegistryScope({ children, isolate = false }: { children: ReactNode; isolate?: boolean }) {
  const outer = useContext(DepRegistryContext);
  const [own] = useState(createDepRegistry);
  return <DepRegistryContext.Provider value={outer && !isolate ? outer : own}>{children}</DepRegistryContext.Provider>;
}

/** The dep registry in scope. Throws outside a `<DepRegistryProvider>`. */
export function useDepRegistry(): DepRegistry {
  const r = useContext(DepRegistryContext);
  if (r === null) {
    throw new Error('useDepRegistry: no DepRegistryProvider in scope. Wrap your tree with <DepRegistryProvider> (typically inside <SceneCanvas>).');
  }
  return r;
}

/**
 * Like `useDepRegistry`, but returns `null` when no `<DepRegistryProvider>` is
 * in scope instead of throwing. Used by `useStandardActions` to preserve its
 * silent-no-op contract when neither provider is present.
 */
export function useOptionalDepRegistry(): DepRegistry | null {
  return useContext(DepRegistryContext);
}

/** Register a live source for `name` for the lifetime of the calling
 *  component. The `source` thunk is called at dispatch time and should
 *  return the latest value; its `below` reads the source it displaced. */
export function useDepSource<K extends DepName>(name: K, source: DepSource<K>) {
  const registry = useDepRegistry();
  const sourceRef = useLatest(source);
  useEffect(() => {
    return registry.register(name, (below) => sourceRef.current(below));
  }, [name, registry, sourceRef]);
}

/** Dep sources registered in the current registry inherit `rank` (see {@link DepRegisterOptions.rank})
 *  unless a nearer `<DepRank>` or the registration names another. A new registry, including the one
 *  created by `<InputScope>`, starts with its own default rank. */
export function DepRank({ rank, children }: { rank: number; children: ReactNode }) {
  const registry = useDepRegistry();
  const ranked = useMemo(() => rankedDepRegistry(registry, rank), [registry, rank]);
  return <DepRegistryContext.Provider value={ranked}>{children}</DepRegistryContext.Provider>;
}

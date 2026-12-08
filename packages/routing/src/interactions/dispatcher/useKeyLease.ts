import { useEffect, type RefObject } from 'react';
import type { ActionsRegistry } from '../actions/registry';

/** Per registry, each dispatcher listening for keys on it, by whether it has a surface now. */
const leasesOn = new WeakMap<ActionsRegistry, Set<() => boolean>>();

/**
 * Count this dispatcher on `actions` while it listens for keys. Once none left has a surface, the registry leaves
 * the key order: of two canvases on one registry, the first to leave keeps its keys for the other, and a dispatcher
 * with no canvas, which nothing presses, keeps none.
 */
export function useKeyLease(actions: ActionsRegistry, enabled: boolean, surface: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (!enabled) return;
    const lease = (): boolean => surface.current !== null;
    const leases = leasesOn.get(actions) ?? new Set();
    leasesOn.set(actions, leases);
    leases.add(lease);
    return () => {
      leases.delete(lease);
      if ([...leases].some((surfaced) => surfaced())) return;
      if (leases.size === 0) leasesOn.delete(actions);
      actions.dropKeys();
    };
  }, [actions, enabled, surface]);
}

import { useEffect, type RefObject } from 'react';
import type { ActionsRegistry } from '../actions/registry';

/** Per registry, a lease for each dispatcher listening for keys on it, reading that dispatcher's surface now. */
const leasesOn = new WeakMap<ActionsRegistry, Set<RefObject<HTMLElement | null>>>();

/**
 * Count this dispatcher on `actions` while it listens for keys. Once none left has a surface, the registry leaves
 * the key order: of two canvases on one registry, the first to leave keeps its keys for the other, and a dispatcher
 * with no canvas, which nothing presses, keeps none.
 */
export function useKeyLease(actions: ActionsRegistry, enabled: boolean, surface: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (!enabled) return;
    // A lease of its own, though two dispatchers share one ref.
    const lease = { get current() { return surface.current; } };
    const leases = leasesOn.get(actions) ?? new Set();
    leasesOn.set(actions, leases);
    leases.add(lease);
    return () => {
      leases.delete(lease);
      if ([...leases].some((held) => held.current !== null)) return;
      if (leases.size === 0) leasesOn.delete(actions);
      actions.dropKeys();
    };
  }, [actions, enabled, surface]);
}

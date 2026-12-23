import { useEffect, type RefObject } from 'react';
import type { ActionsRegistry } from '../actions/registry';

/** Per registry, a lease for each dispatcher listening for keys on it, reading that dispatcher's surface now. */
const leasesOn = new WeakMap<ActionsRegistry, Set<RefObject<HTMLElement | null>>>();

/** Take `actions` out of the key order unless a dispatcher still listening on it has a surface. */
function dropUnlessSurfaced(actions: ActionsRegistry): void {
  if ([...leasesOn.get(actions) ?? []].some((held) => held.current !== null)) return;
  actions.dropKeys();
}

/**
 * Count this dispatcher on `actions` while it listens for keys. Once none left has a surface, the registry leaves
 * the key order: of two canvases on one registry, the first to leave keeps its keys for the other, and a dispatcher
 * with no canvas, which nothing presses, keeps none. `swaps` counts the commits that changed the element `surface`
 * holds, so a canvas removed under a host that stays mounted leaves as one unmounted with it does.
 */
export function useKeyLease(
  actions: ActionsRegistry, enabled: boolean, surface: RefObject<HTMLElement | null>, swaps: number,
): void {
  useEffect(() => {
    if (!enabled) return;
    // A lease of its own, though two dispatchers share one ref.
    const lease = { get current() { return surface.current; } };
    const leases = leasesOn.get(actions) ?? new Set();
    leasesOn.set(actions, leases);
    leases.add(lease);
    return () => {
      leases.delete(lease);
      if (leases.size === 0) leasesOn.delete(actions);
      dropUnlessSurfaced(actions);
    };
  }, [actions, enabled, surface]);
  useEffect(() => {
    if (enabled && swaps > 0 && surface.current === null) dropUnlessSurfaced(actions);
  }, [actions, enabled, surface, swaps]);
}

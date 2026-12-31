import { useEffect, useRef, type RefObject } from 'react';
import type { UseGestureDispatcherOptions } from '../contract/gestureDispatcherOptions';
import type { ActionsRegistry } from '../../actions/registry';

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
  actions: ActionsRegistry, surface: RefObject<HTMLElement | null>, swaps: number,
  { enabled, keyboard, claimKeys }: Required<Pick<UseGestureDispatcherOptions, 'enabled' | 'keyboard' | 'claimKeys'>>,
): void {
  const listens = enabled && keyboard !== false;
  useEffect(() => {
    if (!listens) return;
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
  }, [actions, listens, surface]);
  const previous = useRef<{ actions: ActionsRegistry; keyboard: typeof keyboard; claiming: boolean; surfaced: boolean } | null>(null);
  useEffect(() => {
    const claiming = enabled && claimKeys;
    const surfaced = surface.current !== null;
    const prior = previous.current;
    previous.current = { actions, keyboard, claiming, surfaced };
    if (listens && !surfaced && prior?.surfaced) dropUnlessSurfaced(actions);
    if (claiming && (!prior?.claiming || prior.actions !== actions || prior.keyboard !== keyboard
      || (surfaced && !prior.surfaced))) {
      actions.activate({ keys: surfaced && listens });
    }
  }, [actions, enabled, keyboard, claimKeys, listens, surface, swaps]);
}

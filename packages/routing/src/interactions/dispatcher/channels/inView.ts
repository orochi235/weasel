import type { DispatchCore, SavedRoute } from '../dispatchCore';

/** Run `fn` routed to the saved view `route`, leaving the routed view as it was. `fn` hears `closed` when that view
 *  has closed since. With `keepClosed`, it can still finish input on the last target. */
export function inSavedView<T>(
  core: Pick<DispatchCore, 'saveRoute' | 'restoreRoute'>, route: SavedRoute, fn: (closed: boolean) => T,
  keepClosed = false,
): T {
  const routed = core.saveRoute();
  const closed = !core.restoreRoute(route, keepClosed);
  try {
    return fn(closed);
  } finally {
    core.restoreRoute(routed, true);
  }
}

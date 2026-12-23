import type { DispatchCore, SavedRoute } from '../dispatchCore';

/** Run `fn` routed to the view `id`, leaving the routed view as it was. */
export function inView<T>(core: Pick<DispatchCore, 'routedView' | 'setRoutedView'>, id: string | null, fn: () => T): T {
  const routed = core.routedView();
  core.setRoutedView(id);
  try {
    return fn();
  } finally {
    core.setRoutedView(routed);
  }
}

/** Run `fn` routed to the saved view `route`, leaving the routed view as it was. `fn` hears `closed` when that view
 *  has closed since, and then runs with the routing left as it was. */
export function inSavedView<T>(
  core: Pick<DispatchCore, 'routedView' | 'setRoutedView' | 'restoreRoute'>, route: SavedRoute, fn: (closed: boolean) => T,
): T {
  const routed = core.routedView();
  const closed = !core.restoreRoute(route);
  try {
    return fn(closed);
  } finally {
    core.setRoutedView(routed);
  }
}

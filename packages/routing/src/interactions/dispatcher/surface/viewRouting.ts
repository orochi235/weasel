import type { DispatchCoreSources } from '../dispatchCore';
import type { Dispatcher } from '../contract/dispatcherApi';
import type { DispatcherViewTarget, ViewIdResolver } from '../contract/gestureDispatcherOptions';
import { isMultiTouchGestureId, isPointerGestureId, pointerGestureId } from './gestureIds';

/** A view to route to later, and the dispatcher it ran: a view that closes can leave its id to another. */
export interface SavedRoute {
  readonly id: string | null;
  readonly dispatcher: Dispatcher;
}

/** Whether `a` and `b` are one view, not two that had the same id. */
export const sameRoute = (a: SavedRoute, b: SavedRoute): boolean => a.id === b.id && a.dispatcher === b.dispatcher;

function holdsPointer(d: Dispatcher): boolean {
  for (const id of d.inFlight().keys()) if (isPointerGestureId(id) || isMultiTouchGestureId(id)) return true;
  return false;
}

/** Resolve live records by route identity and retain the last target for an ending input. */
export function viewRouting(src: DispatchCoreSources) {
  const seen = new WeakMap<Dispatcher, Map<string | null, DispatcherViewTarget>>();
  let routedId: string | null = null;
  let saved: SavedRoute | undefined;
  const live = (id: string | null): DispatcherViewTarget | undefined =>
    id === null ? src.root() : src.views()?.targets().find((t) => t.id === id);
  const remember = (target: DispatcherViewTarget): DispatcherViewTarget => {
    const { dispatcher, id } = target;
    const targets = seen.get(dispatcher) ?? new Map<string | null, DispatcherViewTarget>();
    targets.set(id, target);
    seen.set(dispatcher, targets);
    return target;
  };
  const liveRoute = (route: SavedRoute): DispatcherViewTarget | undefined => {
    const target = live(route.id);
    return target && sameRoute(target, route) ? target : undefined;
  };
  const seek = (route: SavedRoute): DispatcherViewTarget | undefined =>
    liveRoute(route) ?? seen.get(route.dispatcher)?.get(route.id);
  /** The saved view, or its last target for as long as it holds a gesture to finish. */
  const savedTarget = (route: SavedRoute): DispatcherViewTarget | undefined =>
    liveRoute(route) ?? (route.dispatcher.inFlight().size > 0 ? seek(route) : undefined);
  const target = (): DispatcherViewTarget => remember((saved ? savedTarget(saved) : live(routedId)) ?? src.root());
  const setRoutedView = (id: string | null): void => { routedId = id; saved = undefined; };
  const saveRoute = (): SavedRoute => {
    const { id, dispatcher } = target();
    return { id, dispatcher };
  };
  const restoreRoute = (route: SavedRoute, keepClosed = false): boolean => {
    const current = liveRoute(route);
    // A view found closed has what it still holds canceled now.
    if (!current) src.uses();
    if (current || (keepClosed && seek(route))) {
      routedId = route.id;
      saved = route;
    }
    return current !== undefined;
  };
  const targetForDispatcher = (dispatcher: Dispatcher, id = routedId): DispatcherViewTarget => {
    const route = { id, dispatcher };
    const current = seek(route);
    if (current) return remember(current);
    const root = src.root();
    const attached = root.dispatcher === dispatcher ? root : src.views()?.targets().find((t) => t.dispatcher === dispatcher);
    return attached ? remember(attached) : seen.get(dispatcher)?.values().next().value ?? target();
  };
  return { target, setRoutedView, saveRoute, restoreRoute, targetForDispatcher, routedView: () => routedId };
}

export function pointerRouting(src: DispatchCoreSources, views: ReturnType<typeof viewRouting>) {
  const pins = new Map<number, { resolver: ViewIdResolver | null; route: SavedRoute }>();
  return {
    routeAt(pointerId: number | null, clientX: number, clientY: number) {
      const pin = pointerId === null ? undefined : pins.get(pointerId);
      if (!pin) {
        views.setRoutedView(src.views()?.resolver.at(pointerId, clientX, clientY).id ?? null);
        return;
      }
      if (views.restoreRoute(pin.route)) return;
      if (pin.route.dispatcher.inFlight().has(pointerGestureId(pointerId ?? undefined))) {
        views.restoreRoute(pin.route, true);
      } else views.setRoutedView(null);
    },
    routeDown(pointerId: number, clientX: number, clientY: number) {
      const resolver = src.views()?.resolver ?? null;
      views.setRoutedView(resolver?.begin(pointerId, clientX, clientY).id ?? null);
      pins.set(pointerId, { resolver, route: views.saveRoute() });
    },
    routeRelease(pointerId: number) {
      const pin = pins.get(pointerId);
      pin?.resolver?.end(pointerId);
      pins.delete(pointerId);
    },
    routeToHeld() {
      if (holdsPointer(views.target().dispatcher)) return;
      if (holdsPointer(src.root().dispatcher)) { views.setRoutedView(null); return; }
      const held = [...pins].find(([id, pin]) => pin.route.dispatcher.inFlight().has(pointerGestureId(id)));
      if (held) { views.restoreRoute(held[1].route, true); return; }
      const view = src.views()?.targets().find((t) => holdsPointer(t.dispatcher));
      if (view) views.setRoutedView(view.id);
    },
  };
}

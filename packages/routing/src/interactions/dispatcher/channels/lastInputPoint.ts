import { landedNestedIn, type DispatchCore, type SavedRoute } from '../dispatchCore';
import type { ListenerSet } from './listeners';

interface InputPoint { clientX: number; clientY: number; route: SavedRoute }

export type RecordInputPoint = (
  clientX: number, clientY: number, route?: SavedRoute,
) => void;

export function lastInputPoint(core: DispatchCore, listeners: ListenerSet, wheel: boolean) {
  let point: InputPoint | undefined;
  const record: RecordInputPoint = (clientX, clientY, route = core.saveRoute()) => {
    point = { clientX, clientY, route };
  };
  const sample = (e: PointerEvent | WheelEvent): void => {
    if (landedNestedIn(core.canvas, e)) return;
    const route = core.saveRoute();
    try {
      core.routeAt('pointerId' in e ? e.pointerId : null, e.clientX, e.clientY);
      if (e.type === 'wheel') core.routeToHeld();
      record(e.clientX, e.clientY);
    } finally {
      core.restoreRoute(route, true);
    }
  };
  for (const type of ['pointerover', 'pointerdown', 'pointermove']) listeners.on(core.canvas, type, sample, true);
  if (!wheel) listeners.on(core.canvas, 'wheel', sample, true);

  return {
    record,
    run<T>(run: () => T): T {
      if (!point) return run();
      const route = core.saveRoute();
      try {
        if (!core.restoreRoute(point.route)) core.routeAt(null, point.clientX, point.clientY);
        return run();
      } finally {
        core.restoreRoute(route, true);
      }
    },
  };
}

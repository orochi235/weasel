import type { DispatchCore } from '../dispatchCore';
import type { ListenerSet } from './listeners';

interface InputPoint { pointerId: number | null; clientX: number; clientY: number }

export function lastInputPoint(core: DispatchCore, listeners: ListenerSet) {
  let point: InputPoint | undefined;
  const record = (e: PointerEvent | WheelEvent): void => {
    point = { pointerId: 'pointerId' in e ? e.pointerId : null, clientX: e.clientX, clientY: e.clientY };
  };
  for (const type of ['pointerover', 'pointerdown', 'pointermove', 'wheel']) {
    listeners.on(core.canvas, type, record, true);
  }
  const at = <T>(run: () => T): T => {
    if (!point) return run();
    const route = core.routedView();
    core.routeAt(point.pointerId, point.clientX, point.clientY);
    try {
      return run();
    } finally {
      core.setRoutedView(route);
    }
  };
  return { at, clear: () => { point = undefined; } };
}

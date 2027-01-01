import { openPointerSession, type PointerSession } from '../../pointerSession';
import type { PointerDispatchCore } from '../dispatchCore';
import { pointerGestureId } from '../surface/gestureIds';
import type { PointerInputOptions } from './pointer';

/** Whether the routed view's dispatcher has a gesture of this pointer's in flight. */
export const opened = (core: PointerDispatchCore, pointerId: number): boolean =>
  core.dispatcherNow().inFlight().has(pointerGestureId(pointerId));

/** Start the session that follows a taken press through moves, capture, and the release. */
export function pressSessionStarter(
  core: PointerDispatchCore, opts: PointerInputOptions, sessions: ReadonlyMap<number, PointerSession>,
  onMove: (e: PointerEvent) => void,
  { onUp, onCancel }: { onUp(e: PointerEvent, session: PointerSession): void; onCancel(id: number): void },
) {
  return (canvas: HTMLElement, e: PointerEvent, late: boolean): PointerSession => {
    const session = openPointerSession(canvas, e, {
      onMove,
      onEnd: (up) => { onUp(up, session); },
      onCancel: (why) => {
        if (sessions.get(e.pointerId) !== session) return;
        opts.endsBy?.(e.pointerId, why);
        onCancel(e.pointerId);
        if (why === 'pointercancel') opts.hover.canceled(e.pointerId);
      },
    }, {
      capture: !late,
      blur: !opts.bulkBlur,
      missedRelease: () => {
        core.routeAt(e.pointerId, e.clientX, e.clientY);
        return opened(core, e.pointerId) || e.pointerType === 'touch' ? 'end' : 'cancel';
      },
    });
    return session;
  };
}

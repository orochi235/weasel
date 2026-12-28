/**
 * Carries (`startCarry`) over the canvas: the element registers as a carry
 * surface, and each step of a carry over it is dispatched as a `carry` event.
 */
import { addCarrySurface, type CarryPointer, type CarryStage } from '../../carry/carry';
import type { DispatchCore, SavedRoute } from '../dispatchCore';
import { carryGestureId } from '../gestureIds';
import type { InputEvent } from '../matcher';
import { underPointer } from '../underPointer';

export function carryInput(core: DispatchCore): () => void {
  const { canvas } = core;
  if (!canvas) return () => {};
  // The view each pointer's carry came over in, and where it last was there. The handle it started lives
  // on that view's dispatcher, so its moves and its release go there too.
  const pinned = new Map<number, { route: SavedRoute; last: InputEvent & { kind: 'carry' } }>();

  return addCarrySurface({
    element: canvas,
    receive(stage: CarryStage, payload, at: CarryPointer, pointerId) {
      if (core.disposed()) return 'unhandled';
      // Built in the view routed at the time, which places it and classifies what is under it.
      const event = (as: CarryStage): (InputEvent & { kind: 'carry' }) | null => {
        const w = core.toWorld(at.clientX, at.clientY);
        if (!w) return null;
        const { affordance, bodyTarget, bodyKind } = underPointer(core.target(), at, w);
        return {
          kind: 'carry', stage: as, pointerId, type: payload.type, value: payload.value,
          x: w.x, y: w.y, clientX: at.clientX, clientY: at.clientY,
          altKey: at.altKey, ctrlKey: at.ctrlKey, metaKey: at.metaKey, shiftKey: at.shiftKey,
          ...(affordance !== undefined ? { affordance } : {}),
          ...(bodyTarget !== undefined ? { bodyTarget } : {}),
          ...(bodyKind !== undefined ? { bodyKind } : {}),
        };
      };
      const routedNow = core.saveRoute();
      try {
        const pin = pinned.get(pointerId);
        // An enter that mapped to nothing is made by the first move that maps.
        if (stage === 'enter' || (stage === 'move' && !pin)) {
          core.routeAt(null, at.clientX, at.clientY);
          const ev = event('enter');
          if (!ev) return 'unhandled';
          pinned.set(pointerId, { route: core.saveRoute(), last: ev });
          return core.dispatch(ev);
        }
        if (!pin) return 'unhandled';
        const closed = !core.restoreRoute(pin.route);
        const ending = stage === 'drop' || stage === 'leave';
        if (ending) pinned.delete(pointerId);
        // Ended where it maps to nothing, it ends where it last was.
        const now = (): (InputEvent & { kind: 'carry' }) | null => event(stage) ?? (ending ? { ...pin.last, stage } : null);
        if (closed) {
          // A handle its dispatcher still holds is told there; a leave nothing holds has no view left to hear it.
          if (pin.route.dispatcher.inFlight().has(carryGestureId(pointerId))) {
            core.restoreRoute(pin.route, true);
            const ev = now();
            return ev ? core.dispatch(ev) : 'unhandled';
          }
          if (stage === 'leave') return 'unhandled';
        }
        if (stage !== 'leave' && !core.dispatcherNow().inFlight().has(carryGestureId(pointerId))) {
          // A move or a release nothing has taken yet is the walk's again, in
          // whichever view it is over; a handle a move starts there keeps it.
          core.routeAt(null, at.clientX, at.clientY);
          if (stage === 'move') pin.route = core.saveRoute();
        }
        const ev = event(stage);
        if (ev) pin.last = ev;
        else if (ending) core.restoreRoute(pin.route);
        else return 'unhandled';
        return core.dispatch(ev ?? { ...pin.last, stage });
      } finally {
        core.restoreRoute(routedNow, true);
      }
    },
  });
}

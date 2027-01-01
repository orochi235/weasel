import { stylusOf, type NativeMenus, type PointerRecognizer, type PointerSample } from '@weasel-js/gestures';
import type { PointerSession, PointerSessionCancelReason } from '../../pointerSession';
import type { PointerDispatchCore } from '../dispatchCore';
import type { nativeDoubleClicks } from './nativeDoubleClicks';
import type { PointerInputOptions } from './pointer';
import type { pressClaims } from './pressClaims';

export const sampleOf = (e: PointerEvent): PointerSample => ({
  pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, target: e.target, timeStamp: e.timeStamp,
  altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
  ...stylusOf(e),
});

export function pointerEnding(
  core: PointerDispatchCore,
  state: {
    hover: PointerInputOptions['hover'];
    endsBy: PointerInputOptions['endsBy'];
    released: PointerInputOptions['released'];
    recordPoint: PointerInputOptions['recordPoint'];
    claims: ReturnType<typeof pressClaims>;
    drop: (id: number) => void;
    menus: NativeMenus;
    doubles: ReturnType<typeof nativeDoubleClicks>;
    recognizer: PointerRecognizer;
    sessions: Map<number, PointerSession>;
  },
) {
  const { routeAt, routeRelease } = core;
  const { hover, endsBy, claims, drop, menus, doubles, recognizer, released, sessions } = state;
  const onUp = (e: PointerEvent, session: PointerSession | undefined): void => {
    try {
      // Released before it moved, and the item's own session took the press: it clicks, not this surface.
      if (claims.yielded(e.pointerId, session)) { onCancel(e.pointerId); return; }
      const unseen = e.type !== 'pointerup';
      if (unseen) endsBy?.(e.pointerId, 'missed');
      routeAt(e.pointerId, e.clientX, e.clientY);
      if (!unseen) state.recordPoint?.(e.clientX, e.clientY);
      drop(e.pointerId);
      menus.ended(e.pointerId, e);
      try {
        doubles.released(recognizer.release(unseen ? { ...sampleOf(e), unseen } : sampleOf(e)));
      } finally {
        routeRelease(e.pointerId);
      }
    } finally {
      try { hover.released(e); } finally { released?.(); }
    }
  };

  // Every way a gesture ends without a release.
  const onCancel = (pointerId: number): void => {
    // On teardown every session is canceled at once, and `cancelAll` ends
    // those gestures: dispatching here would end them twice.
    if (core.disposed()) return;
    const at = recognizer.positionOf(pointerId);
    if (!at) return;
    drop(pointerId);
    menus.ended(pointerId);
    routeAt(pointerId, at.x, at.y);
    try {
      recognizer.cancel(pointerId);
    } finally {
      routeRelease(pointerId);
    }
  };

  return {
    onUp, onCancel,
    all(reason: PointerSessionCancelReason = 'aborted') {
      claims.clearTaken();
      const canceled = [...sessions];
      for (const [id, session] of canceled) {
        drop(id);
        menus.ended(id);
        session.cancel();
      }
      try {
        recognizer.cancelAll((id, at, end) => {
          routeAt(id, at.x, at.y);
          end();
        });
      } finally {
        for (const [id] of canceled) {
          if (!sessions.has(id)) routeRelease(id);
          endsBy?.(id, reason);
        }
      }
    },
  };
}


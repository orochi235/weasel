/**
 * The slot an in-flight ongoing handle is keyed by:
 * - `keyHeld`: `key-held-<code>` (`key-held-Space`), so two keys that share a
 *   `key`, such as the two Shifts, hold separately. An event with no code, or an empty one, keys
 *   by `key`.
 * - `pointerdown` and the drag that follows: `pointer-<pointerId>`. An event
 *   with no `pointerId` (a synthesized probe, a programmatic drag, most tests)
 *   keys to `pointer-mouse`.
 * - `multitouch`: `multitouch-<fingers>`.
 * - `carry`: `carry-<pointerId>`, keyed as a pointer is.
 * - a UI control's handle (`beginUiOngoing`): `ui-<actionId>-<n>`.
 * - any other kind that starts an ongoing invoker: `ongoing-<kind>`.
 */
import type { InputEvent } from '../routes/matcher';

/**
 * The in-flight handle slot a pointer's gestures key into. Exported because
 * the React seam (`useGestureDispatcher`) has to name the same slot when it
 * asks `dispatcher.inFlight()` whether a given pointer is mid-drag.
 *
 * @param pointerId - `PointerEvent.pointerId`, or `undefined` for a
 *   synthesized event with no originating DOM pointer.
 */
export function pointerGestureId(pointerId: number | undefined): string {
  return `pointer-${pointerId ?? 'mouse'}`;
}

/** Whether `gestureId` is a pointer's own: a press, or the drag that follows it. */
export function isPointerGestureId(gestureId: string): boolean {
  return gestureId.startsWith('pointer-');
}

/** The gesture id a carry by this pointer runs under. */
export function carryGestureId(pointerId: number | undefined): string {
  return `carry-${pointerId ?? 'mouse'}`;
}

/** The in-flight handle slot a multitouch gesture of `fingers` fingers keys into. */
export function multiTouchGestureId(fingers: number): string {
  return `multitouch-${fingers}`;
}

/** Whether `gestureId` is a multitouch gesture's, of any finger count. */
export function isMultiTouchGestureId(gestureId: string): boolean {
  return gestureId.startsWith('multitouch-');
}

/** The id of the `n`th handle a UI control began for `actionId`. */
export function uiGestureId(actionId: string, n: number): string {
  return `ui-${actionId}-${n}`;
}

/** Whether `gestureId` is a UI control's handle, which no input listener drives. */
export function isUiGestureId(gestureId: string): boolean {
  return gestureId.startsWith('ui-');
}

/** The gesture id of a held key: its physical key where the event reports one, else its `key`. */
export function keyHeldGestureId(key: string, code?: string): string {
  return `key-held-${code || key}`;
}

/** Whether `gestureId` is a held key's. */
export function isKeyHeldGestureId(gestureId: string): boolean {
  return gestureId.startsWith('key-held-');
}

export function gestureIdFor(event: InputEvent): string {
  if (event.kind === 'keyHeld') {
    return keyHeldGestureId(event.key, event.code);
  }
  if (
    event.kind === 'pointerdown' ||
    event.kind === 'pointermove' ||
    event.kind === 'pointerup' ||
    event.kind === 'pointercancel'
  ) {
    return pointerGestureId(event.pointerId);
  }
  if (event.kind === 'multitouch') {
    return multiTouchGestureId(event.fingers);
  }
  if (event.kind === 'carry') {
    return carryGestureId(event.pointerId);
  }
  return `ongoing-${event.kind}`;
}

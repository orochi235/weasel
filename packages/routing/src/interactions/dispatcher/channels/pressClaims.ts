import { pastDragThreshold, type PointerSample } from '@weasel-js/gestures';
import { heldWithin, type PointerSession } from '../../pointerSession';

/**
 * What decides whether this surface keeps a press it opened a session for:
 * it gives one up to an element inside it that opened a session of its own
 * (an item's drag), and captures a press on a control it takes only once the
 * press travels far enough to be a drag, so the control's click survives.
 */
export function pressClaims(canvas: Element | null, dragPx: () => number | undefined, firm: ((pointerId: number) => boolean) | undefined) {
  const uncaptured = new Map<number, PointerSample>();
  /** Pointers whose press an item's session took on a move: their release reaches no session here. */
  const takenOnMove = new Set<number>();
  return {
    uncaptured: (press: PointerSample): void => { uncaptured.set(press.pointerId, press); },
    /** It is captured, or is not to be. */
    captured: (pointerId: number): void => { uncaptured.delete(pointerId); },
    clearTaken: (): void => { takenOnMove.clear(); },
    drop: (pointerId: number): void => { uncaptured.delete(pointerId); takenOnMove.delete(pointerId); },
    tookOnMove: (pointerId: number): void => { takenOnMove.add(pointerId); },
    /** Whether a release on `pointerId` lets go of a press an item took on a move. */
    releasesTaken: (pointerId: number): boolean => takenOnMove.delete(pointerId),
    yielded: (e: PointerEvent, session: PointerSession | undefined): boolean =>
      session !== undefined && canvas !== null && firm?.(e.pointerId) !== true && heldWithin(e.pointerId, canvas, session),
    moved(e: PointerEvent, session: PointerSession | undefined): void {
      const press = uncaptured.get(e.pointerId);
      if (!session || !press || !pastDragThreshold(press, e, dragPx())) return;
      uncaptured.delete(e.pointerId);
      session.capture();
    },
  };
}

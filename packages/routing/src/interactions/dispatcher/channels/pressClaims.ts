import { pastDragThreshold, type PointerSample } from '@weasel-js/gestures';
import { heldWithin, type PointerSession } from '../../pointerSession';

/**
 * What decides whether this surface keeps a press it opened a session for:
 * it gives one up to an element inside it that opened a session of its own
 * (an item's drag), and captures a press on a control it takes only once the
 * press has traveled and opened a drag, so the control's click survives.
 */
export function pressClaims(canvas: Element | null, dragPx: () => number | undefined, firm: ((pointerId: number) => boolean) | undefined) {
  const uncaptured = new Map<number, PointerSample>();
  /** Pointers whose press an item's session took on a move: their release reaches no session here. */
  const takenOnMove = new Set<number>();
  const yielded = (pointerId: number, session: PointerSession | undefined): session is PointerSession =>
    session !== undefined && canvas !== null && firm?.(pointerId) !== true && heldWithin(pointerId, canvas, session);
  return {
    uncaptured: (press: PointerSample): void => { uncaptured.set(press.pointerId, press); },
    /** It is captured, or is not to be. */
    captured: (pointerId: number): void => { uncaptured.delete(pointerId); },
    clearTaken: (): void => { takenOnMove.clear(); },
    drop: (pointerId: number): void => { uncaptured.delete(pointerId); takenOnMove.delete(pointerId); },
    yieldMove(pointerId: number, session: PointerSession | undefined): boolean {
      if (!yielded(pointerId, session)) return false;
      session.cancel();
      takenOnMove.add(pointerId);
      return true;
    },
    /** Whether a release on `pointerId` lets go of a press an item took on a move. */
    releasesTaken: (pointerId: number): boolean => takenOnMove.delete(pointerId),
    yielded,
    /** A move was dispatched; `dragging` says whether a gesture of the pointer's is in flight after it. */
    moved(e: PointerEvent, session: PointerSession | undefined, dragging: boolean): void {
      const press = uncaptured.get(e.pointerId);
      if (!dragging || !session || !press || !pastDragThreshold(press, e, dragPx())) return;
      uncaptured.delete(e.pointerId);
      session.capture();
    },
  };
}

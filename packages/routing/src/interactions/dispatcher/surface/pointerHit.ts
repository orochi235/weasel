import { isElement, pressedElementOf } from '@weasel-js/gestures';
import { createPart } from '@weasel-js/registry';
import { canHitTest, deepElementAt } from '../../elementAt';
import { releasedFromCapture } from '../../pointerSession';
import { hitOver } from '../dispatchCore';

/** Where a move of a pointer captured within `canvas` went, inside its box or out, or null for any other event:
 *  capture sends a pointer's moves to its captor wherever it goes, and defers its `pointerleave` to the release. */
export function capturedMoveOf(canvas: HTMLElement | null, e: PointerEvent): 'inside' | 'outside' | null {
  if (canvas === null || e.type !== 'pointermove' || !capturedBy(pressedElementOf(e), e)) return null;
  return inBox(canvas, e) ? 'inside' : 'outside';
}

/** The pointer's physical hit for reach and idle hover, including releases retargeted by capture. */
export function pointerHit(event: PointerEvent): Element | null {
  const target = pressedElementOf(event);
  if (!isElement(target)) return null;
  if (!retargetedPointer(event) || !canHitTest(target.ownerDocument)) return target;
  return physicalHitOf(event);
}

/** Hit-tested once per event, so every reader of one event agrees on what it was over. */
const physicalHitOf = createPart((event: PointerEvent): Element | null => {
  const target = pressedElementOf(event);
  return isElement(target) ? deepElementAt(target.ownerDocument, event.clientX, event.clientY) : null;
});

export function retargetedPointer(event: PointerEvent): boolean {
  const target = pressedElementOf(event);
  return isElement(target) &&
    (capturedBy(target, event) || (event.type === 'pointerup' && releasedFromCapture(target, event)));
}

/** Whether a captured move inside the canvas box still hovers this surface. */
export function capturedHoverOver(canvas: HTMLElement, e: PointerEvent, through = false): boolean {
  return !canHitTest(canvas.ownerDocument) || hitOver(canvas, pointerHit(e), through);
}

export function releasedOver(canvas: HTMLElement, e: PointerEvent, through = false): boolean {
  if (e.pointerType === 'touch') return false;
  if (retargetedPointer(e) && !canHitTest(canvas.ownerDocument) && !inBox(canvas, e)) return false;
  return hitOver(canvas, pointerHit(e), through);
}

const capturedBy = (el: Partial<Element> | null, e: PointerEvent): boolean => el?.hasPointerCapture?.(e.pointerId) === true;

export function inBox(el: Element, e: Pick<PointerEvent, 'clientX' | 'clientY'>): boolean {
  const r = el.getBoundingClientRect();
  return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
}

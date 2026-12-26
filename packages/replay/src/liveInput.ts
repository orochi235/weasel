/** Who live input belongs to, and holding it off a canvas while a replay plays there. */
import { fieldChord, focusedControlOwnsKey, focusedElementOf, inModalOver, isEditableTarget, isNode, menuOwnsKeys } from '@weasel-js/gestures';

/** Whom `e` belongs to, by the rules the gesture dispatcher uses to ignore it: what it was typed on (a menu, a control
 *  the key activates, or a text field), the page, or for a chord typed in a text field, a binding if one takes it. */
export function ownerOf(e: KeyboardEvent, canvas: Element | null): 'focus' | 'page' | 'binding' {
  if (focusedControlOwnsKey(e, canvas) || menuOwnsKeys(e.target)) return 'focus';
  if (!isEditableTarget(e.target)) return 'page';
  return fieldChord(e) ? 'binding' : 'focus';
}

/** Whether a paste is one the dispatcher's paste channel would leave alone: typed into a field, or into a modal the
 *  canvas is not inside. */
export function pasteOwnedElsewhere(e: Event, canvas: Element | null): boolean {
  return isEditableTarget(e.target) || inModalOver(focusedElementOf(e.target), canvas as HTMLElement | null);
}

/** Pointer, mouse and touch input a canvas hears, held off it while a replay plays. */
const CANVAS_TYPES = [
  'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerover', 'pointerout', 'pointerenter', 'pointerleave',
  'dblclick', 'contextmenu', 'wheel', 'dragenter', 'dragover', 'dragleave', 'drop', 'gesturestart', 'gesturechange',
  'gestureend',
] as const;
/** The ones whose default the page would act on over the canvas: scrolling, the browser's menu, a drop's navigation. */
const PREVENTED: ReadonlySet<string> = new Set(['contextmenu', 'wheel', 'dragover', 'drop']);

/** What a replay holds live input off its canvas with. */
export interface LiveInputHold {
  /** Run `dispatch`, a replayed event's dispatch, which the hold lets through. */
  replaying(dispatch: () => void): void;
  /** Stop holding. */
  release(): void;
}

/**
 * Hold live input off `canvas` until released, so a replay plays over its own baseline: every pointer, wheel, menu,
 * drop and pinch event aimed at the canvas, a move anywhere of a pointer `holds` names as the replay's, each paste
 * the canvas's dispatcher would take, and each key it would take, by {@link ownerOf}. A key a focused control, a
 * menu or a field owns goes through, so a Stop button still works from the keyboard, and so does input elsewhere on
 * the page. Heard first, in the capture phase on the canvas's window; what {@link LiveInputHold.replaying} dispatches
 * goes through, which tells synthetic test input apart where `isTrusted` would not.
 */
export function holdLiveInput(canvas: Element, holds: (pointerId: number) => boolean): LiveInputHold {
  const win = canvas.ownerDocument.defaultView;
  let ours = 0;
  const onCanvas = (e: Event): boolean => isNode(e.target) && canvas.contains(e.target);
  const stop = (e: Event): void => {
    if (PREVENTED.has(e.type) && e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();
  };
  const heard = (e: Event): void => {
    if (ours > 0) return;
    if (e.type === 'keydown' || e.type === 'keyup') {
      if (ownerOf(e as KeyboardEvent, canvas) !== 'focus') stop(e);
    } else if (e.type === 'paste') {
      if (!pasteOwnedElsewhere(e, canvas)) stop(e);
    } else if (onCanvas(e) || (e.type === 'pointermove' && holds((e as PointerEvent).pointerId))) stop(e);
  };
  const types = [...CANVAS_TYPES, 'keydown', 'keyup', 'paste'];
  if (win) for (const type of types) win.addEventListener(type, heard, { capture: true, passive: false });
  return {
    replaying(dispatch) {
      ours++;
      try {
        dispatch();
      } finally {
        ours--;
      }
    },
    release() {
      if (win) for (const type of types) win.removeEventListener(type, heard, { capture: true } as EventListenerOptions);
    },
  };
}

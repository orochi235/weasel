/** Who live input belongs to, and holding it off a canvas while a replay plays there. */
import { focusedElementOf, inModalOver, pressedElementOf, isEditableTarget, keyOwner, replayedInputSurface } from '@weasel-js/gestures';

export { keyOwner as ownerOf };

/** Whether a paste is one the dispatcher's paste channel would leave alone: typed into a field, or into a modal the
 *  canvas is not inside. */
export function pasteOwnedElsewhere(e: Event, canvas: Element | null): boolean {
  const origin = pressedElementOf(e);
  return isEditableTarget(origin) || inModalOver(focusedElementOf(origin), canvas);
}

/** Pointer, mouse and touch input a canvas hears, held off it while a replay plays. */
const CANVAS_TYPES = [
  'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerover', 'pointerout', 'pointerenter', 'pointerleave',
  'click', 'auxclick', 'mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'touchcancel',
  'dblclick', 'contextmenu', 'wheel', 'dragenter', 'dragover', 'dragleave', 'drop', 'gesturestart', 'gesturechange',
  'gestureend',
] as const;
/** The ones whose default the page would act on over the canvas: scrolling, the browser's menu, a drop's navigation. */
const PREVENTED: ReadonlySet<string> = new Set(['click', 'auxclick', 'contextmenu', 'wheel', 'dragover', 'drop']);

/** Hold live pointer and page input off a replay's canvas until the returned release runs. */
export function holdLiveInput(canvas: Element): () => void {
  const win = canvas.ownerDocument.defaultView;
  const onCanvas = (e: Event): boolean => e.composedPath().includes(canvas);
  const stop = (e: Event): void => {
    if (PREVENTED.has(e.type) && e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();
  };
  const heard = (e: Event): void => {
    if (replayedInputSurface(e)) return;
    if (e.type === 'click' && (e as MouseEvent).detail === 0 && !(e as Partial<PointerEvent>).pointerType) return;
    if (e.type === 'keydown' || e.type === 'keyup') {
      if (keyOwner(e as KeyboardEvent, canvas) === 'page') stop(e);
    } else if (e.type === 'paste') {
      if (!pasteOwnedElsewhere(e, canvas)) stop(e);
    } else if (onCanvas(e)) stop(e);
  };
  const types = [...CANVAS_TYPES, 'keydown', 'keyup', 'paste'];
  if (win) for (const type of types) win.addEventListener(type, heard, { capture: true, passive: false });
  return () => {
    if (win) for (const type of types) win.removeEventListener(type, heard, true);
  };
}

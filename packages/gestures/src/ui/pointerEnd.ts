import { isNode } from './domNode';
import { listenOn } from './releaseListeners';

/** Call `end` once, when the pointer of press `down` is released or canceled, heard on the pressed element's own
 *  document in the capture phase. Another pointer's release is not it. A release that document never saw ends it too:
 *  a move of that pointer with no button held, a new press of it, or the window losing focus, which has no event to
 *  pass. Returns the stop. Pass a React event's `nativeEvent`. For code that needs only the end of a press; a drag
 *  follows its pointer with `openPointerSession`. */
export function onPointerEnd(down: PointerEvent, end: (e?: PointerEvent) => void): () => void {
  const { pointerId } = down;
  // Synthesized events report no buttons, so a buttonless move ends only a press that reported some.
  const reportsButtons = !!down.buttons;
  const doc = (isNode(down.target) ? down.target.ownerDocument : null) ?? document;
  const ours = (e: Event): e is PointerEvent => (e as PointerEvent).pointerId === pointerId;
  let live = true;
  const finish = (e?: PointerEvent): void => {
    if (!live) return;
    stop();
    end(e);
  };
  const unlisten = listenOn(doc, {
    up: (e) => { if (ours(e)) finish(e); },
    move: (e) => { if (reportsButtons && ours(e) && e.buttons === 0) finish(e); },
    down: (e) => { if (e !== down && ours(e)) finish(e); },
    blur: () => { finish(); },
  });
  const stop = (): void => {
    if (!live) return;
    live = false;
    unlisten();
  };
  return stop;
}

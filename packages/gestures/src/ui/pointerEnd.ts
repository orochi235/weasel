import { documentOf } from './domNode';
import { isMissedRelease, reportsButtons } from './missedRelease';
import { replayedInputSurface } from './replayedInput';
import { listenOn } from './releaseListeners';

/** Call `end` once, when the pointer of press `down` is released or canceled, heard on the document the press
 *  landed in, in the capture phase. Another pointer's release is not it. A release that document never saw ends it too:
 *  a move of that pointer holding none of the press's buttons, a new press of it, or the window losing focus, which has no event to
 *  pass. Returns the stop. Pass a React event's `nativeEvent`. For code that needs only the end of a press; a drag
 *  follows its pointer with `openPointerSession`. */
export function onPointerEnd(down: PointerEvent, end: (e?: PointerEvent) => void): () => void {
  const { pointerId } = down;
  const doc = documentOf(down.target) ?? document;
  const ours = (e: Event): e is PointerEvent => (e as PointerEvent).pointerId === pointerId;
  let live = true;
  const finish = (e?: PointerEvent): void => {
    if (!live) return;
    stop();
    end(e);
  };
  const unlisten = listenOn(doc, {
    up: (e) => { if (ours(e)) finish(e); },
    move: (e) => { if (ours(e) && reportsButtons(down) && isMissedRelease(e, down)) finish(e); },
    down: (e) => { if (e !== down && ours(e)) finish(e); },
    blur: () => { if (!replayedInputSurface(down)) finish(); },
  });
  const stop = (): void => {
    if (!live) return;
    live = false;
    unlisten();
  };
  return stop;
}

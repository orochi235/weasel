import { useEffect } from 'react';
import { elementsBeneath } from '../regions/probeUnderLens';
import { intoFrames } from './intoFrames';
import { scrollByWheel } from './scrollByWheel';

/** Hands a wheel over a hit box to whatever lies beneath the lens layer, so a
 *  trial's camera still zooms and a story's scroller still scrolls under a lens,
 *  inside an isolated story's frame as well. The lens itself binds no wheel. */
export function useWheelPassThrough(input: HTMLElement | null, layer: HTMLElement | null) {
  useEffect(() => {
    if (!input || !layer) return;
    const onWheel = (e: WheelEvent): void => {
      const at = { x: e.clientX, y: e.clientY };
      const [hit] = elementsBeneath(layer.ownerDocument, at);
      if (!hit) return;
      const beneath = intoFrames(hit, e.clientX, e.clientY);
      e.stopPropagation();
      // A frame's listeners test the wheel against their own realm's WheelEvent.
      const View = (beneath.el.ownerDocument.defaultView ?? window) as Window & typeof globalThis;
      const copy = new View.WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        composed: true,
        deltaX: e.deltaX,
        deltaY: e.deltaY,
        deltaZ: e.deltaZ,
        deltaMode: e.deltaMode,
        clientX: beneath.x,
        clientY: beneath.y,
        screenX: e.screenX,
        screenY: e.screenY,
        buttons: e.buttons,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
      });
      const accepted = beneath.el.dispatchEvent(copy);
      // An unclaimed pinch still belongs to the browser.
      if (!accepted || !e.ctrlKey) e.preventDefault();
      if (accepted) scrollByWheel(beneath.el, copy);
    };
    input.addEventListener('wheel', onWheel, { passive: false });
    return () => input.removeEventListener('wheel', onWheel);
  }, [input, layer]);
}

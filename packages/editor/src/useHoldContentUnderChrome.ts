import type { View } from '@weasel-js/core';
import { type Dispatch, type RefObject, type SetStateAction, useLayoutEffect, useRef } from 'react';

/** `el`'s height in its own CSS pixels, the scale a transformed ancestor puts on its box taken out, as the view
 *  pans in them. */
function layoutHeight(el: HTMLElement): number {
  const rect = el.getBoundingClientRect();
  return el.offsetWidth > 0 && rect.width > 0 ? rect.height * (el.offsetWidth / rect.width) : rect.height;
}

function observeChrome(element: HTMLElement, onResize: () => void): ResizeObserver {
  const observer = new ResizeObserver(onResize);
  observer.observe(element);
  return observer;
}

/**
 * Keep what the canvas shows still on screen while a strip of chrome above the workspace grows or
 * collapses, by panning the view as far as the strip's height changed. `rows` names what the strip
 * holds, and changes whenever a row comes or goes; the pan lands in the commit that changes it, so the
 * content never paints displaced. A height change no row change made (a row wrapping as the window
 * narrows) is taken as the strip's new height without a pan, so a later row change pans by its own
 * change alone.
 */
export function useHoldContentUnderChrome(
  chromeRef: RefObject<HTMLElement | null>,
  setView: Dispatch<SetStateAction<View>>,
  rows: string,
): void {
  const previous = useRef<{ element: HTMLElement | null; rows: string; height: number } | null>(null);
  const observation = useRef<{ element: HTMLElement; observer: ResizeObserver } | null>(null);

  useLayoutEffect(() => {
    const element = chromeRef.current;
    const prev = previous.current;
    if (!prev || prev.element !== element || prev.rows !== rows) {
      const height = element ? layoutHeight(element) : 0;
      previous.current = { element, rows, height };
      if (prev && height !== prev.height) {
        const dy = height - prev.height;
        setView((v) => ({ ...v, y: v.y + dy / v.scale.y }));
      }
    }

    if (observation.current?.element === element) return;
    observation.current?.observer.disconnect();
    observation.current = null;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = observeChrome(element, () => {
      if (observation.current?.observer === observer && previous.current) {
        previous.current.height = layoutHeight(element);
      }
    });
    observation.current = { element, observer };
  });

  useLayoutEffect(() => () => {
    observation.current?.observer.disconnect();
    observation.current = null;
  }, []);
}

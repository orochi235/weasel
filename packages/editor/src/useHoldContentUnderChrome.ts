import type { View } from '@weasel-js/geom';
import { type Dispatch, type RefObject, type SetStateAction, useLayoutEffect, useRef } from 'react';

function heightAtWidth(element: HTMLElement, width: number): number {
  const { style } = element;
  const original = style.cssText;
  style.boxSizing = 'border-box';
  style.width = style.minWidth = style.maxWidth = `${width}px`;
  const height = element.offsetHeight;
  style.cssText = original;
  return height;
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
  const previous = useRef<{ element: HTMLElement | null; rows: string; width: number; height: number } | null>(null);
  const observation = useRef<{ element: HTMLElement; observer: ResizeObserver } | null>(null);

  useLayoutEffect(() => {
    const element = chromeRef.current;
    const prev = previous.current;
    if (!prev || prev.element !== element || prev.rows !== rows) {
      const width = element?.offsetWidth ?? 0;
      const height = element?.offsetHeight ?? 0;
      previous.current = { element, rows, width, height };
      if (prev) {
        const rowHeight = element && element === prev.element && width !== prev.width
          ? heightAtWidth(element, prev.width) : height;
        const dy = rowHeight - prev.height;
        if (dy !== 0) setView((v) => ({ ...v, y: v.y + dy / v.scale.y }));
      }
    }

    if (observation.current?.element === element) return;
    observation.current?.observer.disconnect();
    observation.current = null;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = observeChrome(element, () => {
      if (observation.current?.observer === observer && previous.current) {
        previous.current.width = element.offsetWidth;
        previous.current.height = element.offsetHeight;
      }
    });
    observation.current = { element, observer };
  });

  useLayoutEffect(() => () => {
    observation.current?.observer.disconnect();
    observation.current = null;
  }, []);
}

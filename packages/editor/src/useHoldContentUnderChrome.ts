import type { View } from '@weasel-js/core';
import { type Dispatch, type RefObject, type SetStateAction, useLayoutEffect, useRef } from 'react';

/** `el`'s height in its own CSS pixels, the scale a transformed ancestor puts on its box taken out, as the view
 *  pans in them. */
function layoutHeight(el: HTMLElement): number {
  const rect = el.getBoundingClientRect();
  return el.offsetWidth > 0 && rect.width > 0 ? rect.height * (el.offsetWidth / rect.width) : rect.height;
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
  const height = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = chromeRef.current;
    if (!el) return;
    const next = layoutHeight(el);
    const prev = height.current;
    height.current = next;
    if (prev === null || next === prev) return;
    const dy = next - prev;
    setView((v) => ({ ...v, y: v.y + dy / v.scale.y }));
  }, [chromeRef, setView, rows]);
  useLayoutEffect(() => {
    const el = chromeRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // Delivered after the commit's layout effect above, so a row change has already panned by then.
    const observer = new ResizeObserver(() => { height.current = layoutHeight(el); });
    observer.observe(el);
    return () => observer.disconnect();
  }, [chromeRef]);
}

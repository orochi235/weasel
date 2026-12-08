import { useLatest } from '@weasel-js/react';
import { type RefObject, useEffect } from 'react';
import { observeLater } from '../../surface/observeLater';

const CAPTURE = { capture: true, passive: true } as const;

/**
 * Calls `moved` while `on` whenever `host` can have moved or resized with no render to say so: a scroll anywhere in its
 * window, the window resizing, and the host's own box changing (a splitter, a collapsing sidebar). The same triggers the
 * full loupe's `useLensRemeasure` watches.
 */
export function useHostMoves(
  host: RefObject<HTMLElement | null>,
  on: boolean,
  moved: () => void,
): void {
  const movedRef = useLatest(moved);
  useEffect(() => {
    const el = host.current;
    if (!on || !el) return;
    const fire = () => movedRef.current();
    const view = el.ownerDocument.defaultView ?? window;
    view.addEventListener('scroll', fire, CAPTURE);
    view.addEventListener('resize', fire);
    const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fire);
    const unobserve = resized ? observeLater(resized, el) : null;
    return () => {
      view.removeEventListener('scroll', fire, CAPTURE);
      view.removeEventListener('resize', fire);
      unobserve?.();
      resized?.disconnect();
    };
  }, [host, on, movedRef]);
}

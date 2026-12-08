import { useLatest } from '@weasel-js/react';
import { type RefObject, useContext, useEffect } from 'react';
import { LabContext } from '../../lab/LabContext';
import { observeLater } from '../../surface/observeLater';
import type { Remeasurable } from '../lens/useLensRemeasure';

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

/**
 * Routes a lens that is up over a lab's regions again whenever what lies under its still reticle can change: the
 * host moving or resizing, and the lab's trials changing.
 */
export function useRoutedRemeasure(
  routed: Remeasurable | null,
  host: RefObject<HTMLElement | null>,
  visible: boolean,
): void {
  const trials = useContext(LabContext)?.trials;
  const on = visible && routed !== null;
  useHostMoves(host, on, () => routed?.remeasure());
  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of trials can move what lies under the lens, and the effect's job is to re-run on it
  useEffect(() => {
    if (on) routed?.remeasure();
  }, [on, routed, trials]);
}

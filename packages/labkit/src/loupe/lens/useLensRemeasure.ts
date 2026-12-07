import { watchColorScheme } from '@weasel-js/react';
import { useEffect } from 'react';
import { useLabContext } from '../../lab/LabContext';
import { observeLater } from '../../surface/observeLater';
import { watchShadowScrolls } from './shadowScrolls';

/** A source whose attached lenses can be told to look again at what lies under them. */
export interface Remeasurable {
  remeasure(): void;
}

/** Where `el` is drawn and how big, as a key two of which compare equal for the same box. */
function boxKeyOf(el: Element): string {
  const { left, top, width, height } = el.getBoundingClientRect();
  return `${left},${top},${width},${height}`;
}

/**
 * Has each source look again whenever what lies under a lens can change without a reticle moving: the trials, the
 * color mode, `also` (whatever else of the host's changes what a trial shows), a scroll, inside an open shadow root
 * too, a resize, the system color scheme, which an `auto` lab follows, and a trial's host no longer `data-pending`.
 */
export function useLensRemeasure(
  sources: readonly Remeasurable[],
  body: HTMLElement | null,
  rerender: () => void,
  also?: unknown,
) {
  const { trials, mode } = useLabContext();
  // biome-ignore lint/correctness/useExhaustiveDependencies: each is a change that can move what lies under a lens, and the effect's job is to re-run on it
  useEffect(() => {
    for (const source of sources) source.remeasure();
  }, [sources, trials, mode, also]);
  useEffect(() => {
    if (sources.length === 0 || !body) return;
    const remeasure = () => {
      for (const source of sources) source.remeasure();
    };
    // A resize or a scroll anywhere in the page can move the lab body, and with it every reticle's client point, which
    // only a render recomputes.
    const moved = () => {
      rerender();
      remeasure();
    };
    const view = body.ownerDocument.defaultView ?? window;
    view.addEventListener('scroll', moved, { capture: true, passive: true });
    const unwatchShadows = watchShadowScrolls(body, moved);
    view.addEventListener('resize', moved);
    const unwatchScheme = watchColorScheme(moved);
    // A splitter or a collapsing sidebar resizes the body with no window event.
    const measured = boxKeyOf(body);
    let first = true;
    const resized =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            // The first callback reports the body's size when observing began, which may already differ from the one
            // the lenses were placed by.
            if (!first || boxKeyOf(body) !== measured) moved();
            first = false;
          });
    const unobserve = resized ? observeLater(resized, body) : null;
    // A host takes no pointer while `data-pending`, so a hit test skips it; a new story's host is only found once that
    // attribute goes, after the trials have already changed. The host can sit above the lab, as a workshop's does.
    const unveiled =
      typeof MutationObserver === 'undefined' ? null : new MutationObserver(remeasure);
    unveiled?.observe(body.ownerDocument.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-pending'],
    });
    return () => {
      view.removeEventListener('scroll', moved, { capture: true });
      unwatchShadows();
      view.removeEventListener('resize', moved);
      unwatchScheme();
      unobserve?.();
      resized?.disconnect();
      unveiled?.disconnect();
    };
  }, [sources, body, rerender]);
}

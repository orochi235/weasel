import { watchColorScheme } from '@weasel-js/react';
import { useEffect } from 'react';
import { useLabContext } from '../../lab/LabContext';
import { watchShadowScrolls } from './shadowScrolls';
import { watchMoves } from './watchMoves';

/** A source whose attached lenses can be told to look again at what lies under them. */
export interface Remeasurable {
  remeasure(): void;
}

/**
 * Has each source look again whenever what lies under a lens can change without a reticle moving: the trials, the
 * color mode, `also` (whatever else of the host's changes what a trial shows), a scroll, inside an open shadow root
 * too, a resize, the system color scheme, which an `auto` lab follows, and a trial's host no longer `data-pending`.
 * `rerender` draws the host again where a trial changed with nothing rendered: a scroll inside a shadow root in it, and
 * the system color scheme.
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
    // What a host draws from the trials, such as its readouts, can change with these; `<LensOverlay>` renders itself on
    // a scroll or a resize of the page.
    const changed = () => {
      rerender();
      remeasure();
    };
    const unwatchMoves = watchMoves(body, remeasure);
    const unwatchShadows = watchShadowScrolls(body, changed);
    const unwatchScheme = watchColorScheme(changed);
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
      unwatchMoves();
      unwatchShadows();
      unwatchScheme();
      unveiled?.disconnect();
    };
  }, [sources, body, rerender]);
}

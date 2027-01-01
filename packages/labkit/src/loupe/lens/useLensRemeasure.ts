import { useContext, useEffect } from 'react';
import { useLabContext } from '../../lab/LabContext';
import { LensRegionsContext } from '../regions/lensRegionContext';
import { watchBeneath } from '../watchBeneath';

/** A source whose attached lenses can be told to look again at what lies under them. */
export interface Remeasurable {
  remeasure(): void;
}

/**
 * Has each source look again whenever what lies under a lens can change without a reticle moving: the trials, the
 * color mode, `also` (whatever else of the host's changes what a trial shows), and whatever `watchBeneath` watches.
 * `rerender` draws the host again where a trial changed with nothing rendered.
 */
export function useLensRemeasure(
  sources: readonly Remeasurable[],
  body: HTMLElement | null,
  rerender: () => void,
  also?: unknown,
  visible = true,
) {
  const { trials, mode } = useLabContext();
  const regions = useContext(LensRegionsContext);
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
    return watchBeneath(body, { moved: remeasure, changed }, visible ? regions : null);
  }, [sources, body, rerender, regions, visible]);
}

import { useCommittedElement, useLatest } from '@weasel-js/react';
import { type RefObject, useContext, useEffect } from 'react';
import { LabContext } from '../../lab/LabContext';
import type { Remeasurable } from '../lens/useLensRemeasure';
import { LensRegionsContext } from '../regions/lensRegionContext';
import { watchBeneath } from '../watchBeneath';
import { watchMoves } from '../watchMoves';

/**
 * Calls `moved` while `on` whenever `host` can have moved or resized with no render to say so (`watchMoves`). An element
 * mounted or swapped in behind `host` later is watched from then.
 */
export function useHostMoves(
  host: RefObject<HTMLElement | null>,
  on: boolean,
  moved: () => void,
): void {
  const movedRef = useLatest(moved);
  const el = useCommittedElement(host);
  useEffect(() => {
    if (!on || !el) return;
    return watchMoves(el, () => movedRef.current());
  }, [el, on, movedRef]);
}

/**
 * Routes a lens that is up over a lab's regions again whenever what lies under its still reticle can change: the lab's
 * trials, and whatever `watchBeneath` watches. Any but the host moving, which aims the lens again, also samples: a
 * hollow lens attaches nothing whose rerouting would say its color may have changed.
 */
export function useRoutedRemeasure(
  routed: Remeasurable | null,
  host: RefObject<HTMLElement | null>,
  visible: boolean,
  resample: () => void,
  hostRevision = 0,
): void {
  const resampleLatest = useLatest(resample);
  const trials = useContext(LabContext)?.trials;
  const regions = useContext(LensRegionsContext);
  const on = visible && routed !== null;
  const el = useCommittedElement(host);
  useEffect(() => {
    if (!on || !el) return;
    const moved = () => routed?.remeasure();
    const changed = () => {
      moved();
      resampleLatest.current();
    };
    return watchBeneath(el, { moved, changed }, regions);
  }, [on, el, routed, resampleLatest, regions]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of trials can move what lies under the lens, and the effect's job is to re-run on it
  useEffect(() => {
    if (!on) return;
    routed?.remeasure();
    resampleLatest.current();
  }, [on, routed, trials, resampleLatest, hostRevision]);
}

import { createContext, type RefObject, useContext, useEffect } from 'react';
import type { LensSources } from '../sources/lensSource';
import type { LensRegions } from './lensRegions';

/** The regions a lab's lenses route through, provided by the lab around its trials. */
export const LensRegionsContext = createContext<LensRegions<unknown> | null>(null);

/** Declares `sources` for the element `ref` names, while mounted inside a {@link LensRegionsContext}. */
export function useLensRegion<C>(
  ref: RefObject<HTMLElement | null>,
  sources: LensSources<C> | null,
): void {
  const regions = useContext(LensRegionsContext) as LensRegions<C> | null;
  useEffect(() => {
    const el = ref.current;
    if (!regions || !el || !sources) return;
    return regions.register(el, sources);
  }, [regions, ref, sources]);
}

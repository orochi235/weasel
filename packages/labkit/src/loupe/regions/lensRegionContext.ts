import { createContext, type RefObject, useContext, useEffect, useRef } from 'react';
import type { LensSources } from '../sources/lensSource';
import type { LensRegions } from './lensRegions';

/** The regions a lab's lenses route through, provided by the lab around its trials. */
export const LensRegionsContext = createContext<LensRegions<unknown> | null>(null);

interface Held<C> {
  regions: LensRegions<C>;
  el: HTMLElement;
  sources: LensSources<C>;
  off: () => void;
}

/**
 * Declares `sources` for the element `ref` names, while mounted inside a {@link LensRegionsContext}. The element is
 * read after every render of the caller, so a ref handed to a replacement element moves the declaration with it.
 */
export function useLensRegion<C>(
  ref: RefObject<HTMLElement | null>,
  sources: LensSources<C> | null,
): void {
  const regions = useContext(LensRegionsContext) as LensRegions<C> | null;
  const held = useRef<Held<C> | null>(null);
  // No dependency list: a ref's element can change with nothing a dependency list sees.
  useEffect(() => {
    const el = ref.current;
    const was = held.current;
    if (was && was.regions === regions && was.el === el && was.sources === sources) return;
    was?.off();
    held.current =
      regions && el && sources
        ? { regions, el, sources, off: regions.register(el, sources) }
        : null;
  });
  useEffect(
    () => () => {
      held.current?.off();
      held.current = null;
    },
    [],
  );
}

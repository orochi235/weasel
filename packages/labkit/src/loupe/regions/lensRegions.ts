import { type Claims, createClaims, createEmitter } from '@weasel-js/registry';
import type { LensSources } from '../sources/lensSource';
import { routedParentOf } from './routedSpace';

/** A part of the page that says what a lens over it shows: its element, and the sources it offers. */
export interface LensRegionEntry<C> {
  element: HTMLElement;
  sources: LensSources<C>;
}

/** Releases a declaration, with in-place replacement where the registry supports it. */
export type LensRegionRelease<C> = (() => void) & { replace?: (sources: LensSources<C>) => void };

/** The regions a lab's trials declare, by element. */
export interface LensRegions<C> {
  /** Declares what a lens over `element` shows; returns the undeclaring. */
  register(element: HTMLElement, sources: LensSources<C>): LensRegionRelease<C>;
  /** The registered element nearest `el`, walking up from `el` itself as it is drawn (through shadow hosts and same-origin frames),
   *  and its sources. */
  regionOf(el: Element | null): LensRegionEntry<C> | null;
  /** Every region registered now. */
  all(): readonly LensRegionEntry<C>[];
  /** Told when the sources an element offers change. */
  subscribe(fn: () => void): () => void;
}

/** An empty set of regions, for a lab to provide to its trials. */
export function createLensRegions<C>(): LensRegions<C> {
  const byElement = new Map<HTMLElement, Claims<LensSources<C>>>();
  const changes = createEmitter();
  return {
    register(element, sources) {
      let claims = byElement.get(element);
      if (!claims) {
        claims = createClaims();
        byElement.set(element, claims);
        const stack = claims;
        let current = stack.current();
        stack.subscribe(() => {
          const next = stack.current();
          if (next === current) return;
          current = next;
          if (!next) byElement.delete(element);
          changes.emit();
        });
      }
      const claim = claims.claim(sources);
      return Object.assign(claim.release, { replace: claim.set });
    },
    regionOf(el) {
      for (let at: Element | null = el; at; at = routedParentOf(at)) {
        const entry = byElement.get(at as HTMLElement)?.current();
        if (entry) return { element: at as HTMLElement, sources: entry };
      }
      return null;
    },
    all: () =>
      [...byElement].flatMap(([element, claims]) => {
        const sources = claims.current();
        return sources ? [{ element, sources }] : [];
      }),
    subscribe: (fn) => changes.subscribe(fn),
  };
}

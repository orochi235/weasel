import type { LensSources } from '../lens/lensSource';

/** A part of the page that says what a lens over it shows: its element, and the sources it offers. */
export interface LensRegionEntry<C> {
  element: HTMLElement;
  sources: LensSources<C>;
}

/** The regions a lab's trials declare, by element. */
export interface LensRegions<C> {
  /** Declares what a lens over `element` shows; returns the undeclaring. */
  register(element: HTMLElement, sources: LensSources<C>): () => void;
  /** The registered element nearest `el`, walking up from `el` itself, and its sources. */
  regionOf(el: Element | null): LensRegionEntry<C> | null;
  /** Every region registered now. */
  all(): readonly LensRegionEntry<C>[];
  /** Told on every register and undeclaring. */
  subscribe(fn: () => void): () => void;
}

/** An empty set of regions, for a lab to provide to its trials. */
export function createLensRegions<C>(): LensRegions<C> {
  const byElement = new Map<HTMLElement, LensSources<C>>();
  const listeners = new Set<() => void>();
  const changed = () => {
    for (const fn of [...listeners]) fn();
  };
  return {
    register(element, sources) {
      byElement.set(element, sources);
      changed();
      return () => {
        if (byElement.get(element) !== sources) return;
        byElement.delete(element);
        changed();
      };
    },
    regionOf(el) {
      for (let at: Element | null = el; at; at = at.parentElement) {
        const sources = byElement.get(at as HTMLElement);
        if (sources) return { element: at as HTMLElement, sources };
      }
      return null;
    },
    all: () => [...byElement].map(([element, sources]) => ({ element, sources })),
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}

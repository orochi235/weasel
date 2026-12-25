import { composedParentOf } from '@weasel-js/gestures';
import { createEmitter } from '@weasel-js/registry';
import type { LensSources } from '../sources/lensSource';

/** A part of the page that says what a lens over it shows: its element, and the sources it offers. */
export interface LensRegionEntry<C> {
  element: HTMLElement;
  sources: LensSources<C>;
}

/** The regions a lab's trials declare, by element. */
export interface LensRegions<C> {
  /** Declares what a lens over `element` shows; returns the undeclaring. */
  register(element: HTMLElement, sources: LensSources<C>): () => void;
  /** The registered element nearest `el`, walking up from `el` itself as it is drawn (out of a shadow root to its host),
   *  and its sources. */
  regionOf(el: Element | null): LensRegionEntry<C> | null;
  /** Every region registered now. */
  all(): readonly LensRegionEntry<C>[];
  /** Told on every register and undeclaring. */
  subscribe(fn: () => void): () => void;
}

/** An empty set of regions, for a lab to provide to its trials. */
export function createLensRegions<C>(): LensRegions<C> {
  // Each registration is its own entry, so undeclaring one never removes a later one for the same element, whatever
  // sources the two name.
  const byElement = new Map<HTMLElement, { sources: LensSources<C> }>();
  const changes = createEmitter();
  const changed = () => changes.emit();
  return {
    register(element, sources) {
      const entry = { sources };
      byElement.set(element, entry);
      changed();
      return () => {
        if (byElement.get(element) !== entry) return;
        byElement.delete(element);
        changed();
      };
    },
    regionOf(el) {
      for (let at: Element | null = el; at; at = composedParentOf(at)) {
        const entry = byElement.get(at as HTMLElement);
        if (entry) return { element: at as HTMLElement, sources: entry.sources };
      }
      return null;
    },
    all: () => [...byElement].map(([element, { sources }]) => ({ element, sources })),
    subscribe: (fn) => changes.subscribe(fn),
  };
}

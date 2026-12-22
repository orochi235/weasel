import { createEmitter } from '@weasel-js/registry';
import { createContext } from 'react';

export function createLensCells() {
  const changed = createEmitter();
  const labels = new Map<symbol, string>();
  const grids = new Set<symbol>();
  return {
    subscribe: changed.subscribe,
    labels: () => [...labels.values()].join(' · '),
    gridFits: () => grids.size > 0,
    label(id: symbol, label: string | undefined) {
      if (labels.get(id) === label) return;
      if (label === undefined) labels.delete(id);
      else labels.set(id, label);
      changed.emit();
    },
    grid(id: symbol, fits: boolean) {
      if (grids.has(id) === fits) return;
      if (fits) grids.add(id);
      else grids.delete(id);
      changed.emit();
    },
  };
}

export const LensCellsContext = createContext<ReturnType<typeof createLensCells> | null>(null);

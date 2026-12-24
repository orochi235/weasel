import { createEmitter } from '@weasel-js/registry';
import { createContext } from 'react';

/** Whether a cell's pixel grid draws: it does, its captured pixels are too small on screen, its capture has not landed,
 *  or it gave none, for `reason`. */
export type GridStatus =
  { state: 'fits' | 'coarse' | 'pending' } | { state: 'failed'; reason: string };

/** Which cell speaks for a lens of several: one that draws its grid makes the grid available, however the others fare. */
const GRID_PRECEDENCE: readonly GridStatus['state'][] = ['fits', 'pending', 'failed', 'coarse'];

export const joinLabels = (labels: readonly string[]): string => labels.join(' · ');

/** What the cells of one lens report of themselves, for the chrome to read. */
export function createLensCells() {
  const changed = createEmitter();
  const labels = new Map<symbol, { place: number; label: string }>();
  const grids = new Map<symbol, GridStatus>();
  return {
    subscribe: changed.subscribe,
    /** Every cell's label, in the order the cells lie. */
    labels: () =>
      joinLabels([...labels.values()].sort((a, b) => a.place - b.place).map((l) => l.label)),
    /** Null while no cell has a grid. */
    gridStatus(): GridStatus | null {
      const all = [...grids.values()];
      for (const state of GRID_PRECEDENCE) {
        const found = all.find((g) => g.state === state);
        if (found) return found;
      }
      return null;
    },
    /** Names the cell `id`, `place` cells in from the first, or forgets it without a label. */
    label(id: symbol, place: number, label: string | undefined) {
      const held = labels.get(id);
      if (held?.label === label && (label === undefined || held?.place === place)) return;
      if (label === undefined) labels.delete(id);
      else labels.set(id, { place, label });
      changed.emit();
    },
    grid(id: symbol, status: GridStatus | undefined) {
      if (grids.get(id) === status) return;
      if (status === undefined) grids.delete(id);
      else grids.set(id, status);
      changed.emit();
    },
  };
}

export const LensCellsContext = createContext<ReturnType<typeof createLensCells> | null>(null);

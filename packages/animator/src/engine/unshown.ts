import type { TargetState } from '../target';
import type { Table } from './table';

/** The animations registered since the animator's last frame, which nothing has shown yet. */
export interface Unshown {
  /** Notes `id`, just registered. */
  add(id: number): void;
  /** Says a frame has run: everything registered before it has been shown. */
  framed(): void;
  /**
   * Runs `cancelAll` with the targets moved only by unshown animations stopped without
   * committing where they stand: each keeps the committed value its animations started it at.
   * React's Strict Mode remounts an animator with no frame between, and its effects start
   * the same animations again from there.
   */
  cancelAll(cancelAll: () => void): void;
}

export function createUnshown(table: Pick<Table, 'animations' | 'on'>): Unshown {
  const ids = new Set<number>();
  return {
    add: (id) => { ids.add(id); },
    framed: () => { ids.clear(); },
    cancelAll(cancelAll) {
      const quiet = new Set<TargetState>();
      for (const id of ids) {
        const s = table.animations.get(id)?.target;
        if (s && !s.discard && !quiet.has(s) && [...table.on(s)].every((a) => ids.has(a.id))) quiet.add(s);
      }
      ids.clear();
      for (const s of quiet) s.discard = true;
      try { cancelAll(); } finally { for (const s of quiet) s.discard = false; }
    },
  };
}

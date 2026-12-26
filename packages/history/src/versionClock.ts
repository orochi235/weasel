/**
 * A history's change counter: the version every mutation bumps, the
 * listeners told of each bump, and the anchor that keeps a coalesce window
 * open only until the next bump.
 */
import { createEmitter } from '@weasel-js/registry';
import type { HistoryStep } from './historyTypes';

export function createVersionClock() {
  let version = 0;
  /** `version` as of the last push or coalesce. A batch may only merge into
   *  the top entry while this still matches: every other operation bumps
   *  `version`, so undo, redo, goto, clear, restore and `recordEntry` all
   *  expire the merge window without having to remember to. Without that, an
   *  edit made after stepping back rewrites whatever entry the step left on
   *  top, and one undo then jumps past it. */
  let anchorVersion = -1;
  const changed = createEmitter();
  const stepped = createEmitter<[HistoryStep]>();
  /** Each bump still to be delivered, in order, with what runs once its listeners have heard it. */
  const pending: { bumped: boolean; step: HistoryStep | undefined; after: (() => void) | undefined }[] = [];
  function drain(): void {
    try {
      for (let i = 0; i < pending.length; i++) {
        const { bumped, step, after } = pending[i]!;
        try {
          if (step) stepped.emit(step);
          if (bumped) changed.emit();
        } finally {
          after?.();
        }
      }
    } finally {
      pending.length = 0;
    }
  }
  return {
    current: () => version,
    /** Whether anything observes steps, so a caller can skip building one. */
    observed: () => stepped.size > 0,
    /** `anchor` opens the coalesce window at the new version before any listener hears of it, so a
     *  listener's own seal or step closes it. `after` runs once this bump's listeners have heard it, before the next
     *  queued bump is delivered: a bump made while another is delivered waits its turn, and so does its `after`. */
    bump(step?: HistoryStep, anchor = false, after?: () => void): void {
      version++;
      if (anchor) anchorVersion = version;
      pending.push({ bumped: true, step, after });
      if (pending.length === 1) drain();
    },
    /** Run `fn` in turn with the bumps still to be delivered: now, unless one is being delivered. */
    later(fn: () => void): void {
      if (pending.length === 0) fn();
      else pending.push({ bumped: false, step: undefined, after: fn });
    },
    seal(): void {
      anchorVersion = -1;
    },
    anchored: () => version === anchorVersion,
    subscribe: changed.subscribe,
    observe: stepped.subscribe,
  };
}

export type VersionClock = ReturnType<typeof createVersionClock>;

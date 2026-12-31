import type { Op } from '@weasel-js/history';

/**
 * An undo entry over one value: it holds a copy of the value as it stood `before`, and
 * catches the value to redo to each time it is undone, since a snapshot is
 * taken when an undoable event fires, before the change it announces has
 * necessarily landed. One `T` across all three is what keeps the snapshot and
 * the restore covering the same fields. It has no name, so a saved history
 * keeps neither it nor anything older: it is for a value outside the trial's
 * record, which a reload would not bring back beside the history.
 */
export function stateOp<T>(before: T, read: () => T, write: (value: T) => void): Op {
  const was = structuredClone(before);
  // Boxed, so a change that left the value `undefined` (a path unset) redoes too.
  let after: { value: T } | null = null;
  const forward: Op = {
    label: 'state',
    apply: () => {
      if (after) write(structuredClone(after.value));
    },
    invert: () => {
      after = { value: structuredClone(read()) };
      return { label: 'state', apply: () => write(structuredClone(was)), invert: () => forward };
    },
  };
  return forward;
}

import type { Op } from '@weasel-js/history';
import { sameList } from '@weasel-js/registry';

interface SelectionAdapter {
  setSelection(ids: string[]): void;
  getSelection?(): readonly string[];
}

/** Arguments to {@link createSetSelectionOp}: replace the selection `from` → `to`. */
export interface SetSelectionArgs {
  from: readonly string[];
  to: readonly string[];
  label?: string;
}

/** Op: replace the current selection with `to`; inverts back to `from`.
 *  Reports a no-op when the write leaves the selection as it was, read back
 *  through the adapter's `getSelection` where it has one, since the adapter
 *  may keep less than `to`; without one, when `from` is `to`. */
export function createSetSelectionOp(args: SetSelectionArgs): Op {
  const { from, to, label } = args;
  const argsForSerial = { from, to, label };
  return {
    name: 'setSelection',
    args: argsForSerial,
    label,
    apply(adapter) {
      const a = adapter as SelectionAdapter;
      const live = a.getSelection ? [...a.getSelection()] : [...from];
      a.setSelection([...to]);
      // What the adapter kept: it may keep less than it was given, as the
      // scene keeps only reachable, outermost ids.
      const after = a.getSelection ? a.getSelection() : to;
      const changed = !sameList(live, after);
      if (changed) argsForSerial.from = live;
      return changed ? undefined : false;
    },
    invert() {
      return createSetSelectionOp({ from: to, to: argsForSerial.from, label });
    },
  };
}

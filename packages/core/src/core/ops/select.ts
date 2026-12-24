import type { Op } from './types';
import { registerKitOpFactory } from './registry';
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
 *  Reports a no-op when the selection is already `to`, read through the
 *  adapter's `getSelection` where it has one and from `from` otherwise. */
export function createSetSelectionOp(args: SetSelectionArgs): Op {
  const { from, to, label } = args;
  const argsForSerial = { from, to, label };
  return {
    name: 'setSelection',
    args: argsForSerial,
    label,
    apply(adapter) {
      const a = adapter as SelectionAdapter;
      const live = [...(a.getSelection?.() ?? from)];
      const held = sameList(live, to);
      a.setSelection([...to]);
      if (!held) argsForSerial.from = live;
      return held ? false : undefined;
    },
    invert() {
      return createSetSelectionOp({ from: to, to: argsForSerial.from, label });
    },
  };
}

registerKitOpFactory<SetSelectionArgs>('setSelection', (args) => createSetSelectionOp(args));


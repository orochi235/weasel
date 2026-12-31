import { prefReader } from '@weasel-js/prefs';
import { useLatest } from '@weasel-js/react';
import { useCallback, useContext, useMemo } from 'react';
import { LabOverContext, PendingOverContext } from '../config/over';
import { configValueAt } from '../config/path';
import type { ResolvedConfig } from '../config/types';

/** How a trial reads and writes the lab's `over` at one path at a time. */
export interface OverWrites {
  /** The lab's `over` here: null outside a lab. */
  lab: () => { set: (path: string, value: unknown) => void } | null;
  /** The value at `path` as the lab's writes leave it, every trial's: the last write there that no commit has
   *  carried yet, else the lab's value, else the leaf's default. */
  read: (path: string) => unknown;
  /** Writes `value` at `path` through the lab's `over`. */
  write: (path: string, value: unknown) => void;
}

/** {@link OverWrites} for a trial whose config is drawn over `schema.over`. */
export function useOverWrites(schema: ResolvedConfig): OverWrites {
  const over = useLatest(useContext(LabOverContext));
  const pending = useContext(PendingOverContext);

  const read = useCallback(
    (path: string): unknown => {
      const values = pending?.values() ?? over.current?.values ?? {};
      // What the app's store holds for the setting, as an instrument's `ctx.over.read` gives it.
      return schema.over ? prefReader(schema.over, values)(path) : configValueAt(values, path);
    },
    [over, pending, schema],
  );

  const write = useCallback(
    (path: string, value: unknown): void => over.current?.set(path, value),
    [over],
  );

  return useMemo(() => ({ lab: () => over.current, read, write }), [over, read, write]);
}

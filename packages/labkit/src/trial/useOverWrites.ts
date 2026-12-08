import { useLatest } from '@weasel-js/core';
import { prefReader } from '@weasel-js/prefs';
import { deepEqual } from '@weasel-js/registry';
import { useCallback, useContext, useMemo, useRef } from 'react';
import { LabOverContext } from '../config/over';
import { configValueAt } from '../config/path';
import type { ResolvedConfig } from '../config/types';

/** A value written to the lab's `over` that its values had not taken yet, and what they held then. */
interface Pending {
  value: unknown;
  base: unknown;
}

/** How a trial reads and writes the lab's `over` at one path at a time. */
export interface OverWrites {
  /** The lab's `over` here: null outside a lab. */
  lab: () => { set: (path: string, value: unknown) => void } | null;
  /** The value at `path` as this trial's writes leave it: its last write there while the lab's values have
   *  not taken it yet, else the lab's value, else the leaf's default. */
  read: (path: string) => unknown;
  /** Writes `value` at `path` through the lab's `over`, which `read` answers with until the lab's values move. */
  write: (path: string, value: unknown) => void;
}

/** {@link OverWrites} for a trial whose config is drawn over `schema.over`. */
export function useOverWrites(schema: ResolvedConfig): OverWrites {
  const over = useLatest(useContext(LabOverContext));
  const pending = useRef(new Map<string, Pending>());

  const committed = useCallback(
    (path: string): unknown => {
      const values = over.current?.values;
      // What the app's store holds for the setting, as an instrument's `ctx.over.read` gives it.
      return schema.over
        ? prefReader(schema.over, values ?? {})(path)
        : configValueAt(values, path);
    },
    [over, schema],
  );

  const read = useCallback(
    (path: string): unknown => {
      const now = committed(path);
      const mine = pending.current.get(path);
      if (mine === undefined) return now;
      // The lab's values moved: they took the write, or something else wrote over it.
      if (!deepEqual(now, mine.base)) {
        pending.current.delete(path);
        return now;
      }
      return mine.value;
    },
    [committed],
  );

  const write = useCallback(
    (path: string, value: unknown): void => {
      const lab = over.current;
      if (!lab) return;
      pending.current.set(path, { value, base: committed(path) });
      lab.set(path, value);
    },
    [over, committed],
  );

  return useMemo(() => ({ lab: () => over.current, read, write }), [over, read, write]);
}

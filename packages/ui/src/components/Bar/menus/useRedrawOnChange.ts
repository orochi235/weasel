import { useCallback, useEffect, useLayoutEffect, useReducer, useState } from 'react';
import type { PrefGroup, PrefSection } from '@weasel-js/prefs';
import { useLatest } from '@weasel-js/react';
import { useActionsRegistry } from '@weasel-js/routing/react';

/** How many writes an open menu's rows have made, and what a write calls once made. */
export function useMenuWrites(): readonly [writes: number, wrote: () => void] {
  const [writes, setWrites] = useState(0);
  return [writes, useCallback(() => setWrites((n) => n + 1), [])];
}

/** Refreshes open rows when their schema, values, write access, or actions change. */
export function useRedrawOnChange(
  { writes, values, schema, over, canWrite, disabledAt, mixedAt }: {
    writes: number;
    values: unknown;
    schema: PrefGroup;
    over: PrefGroup | PrefSection | undefined;
    canWrite: boolean;
    mixedAt?: (path: string) => boolean;
    disabledAt?: (path: string) => boolean;
  },
  redraw: () => void,
): void {
  const redrawNow = useLatest(redraw);
  const registry = useActionsRegistry();
  // On the next render, not in the registry's notice: an action registered again is briefly gone between the two.
  const [actions, actionsChanged] = useReducer((n: number) => n + 1, 0);
  useEffect(() => registry?.subscribe(actionsChanged), [registry]);
  useLayoutEffect(() => redrawNow.current(), [writes, values, schema, over, canWrite, disabledAt, mixedAt, actions, redrawNow]);
}

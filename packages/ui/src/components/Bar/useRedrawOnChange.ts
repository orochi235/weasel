import { useCallback, useEffect, useLayoutEffect, useReducer, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import { useActionsRegistry } from '@weasel-js/routing/react';

/** How many writes an open menu's rows have made, and what a write calls once made. */
export function useMenuWrites(): readonly [writes: number, wrote: () => void] {
  const [writes, setWrites] = useState(0);
  return [writes, useCallback(() => setWrites((n) => n + 1), [])];
}

/**
 * Runs `redraw` whenever what an open menu's rows show may have changed, since a change can add or take away rows or
 * enable one: on the render after each of `writes`, on any handing over other `values`, written from inside the menu
 * or not, and when the actions registry changes, as an action registered again with another `enabled` does. `redraw`
 * does nothing while the menu is closed.
 */
export function useRedrawOnChange(writes: number, values: unknown, redraw: () => void): void {
  const redrawNow = useLatest(redraw);
  const registry = useActionsRegistry();
  // On the next render, not in the registry's notice: an action registered again is briefly gone between the two.
  const [actions, actionsChanged] = useReducer((n: number) => n + 1, 0);
  useEffect(() => registry?.subscribe(actionsChanged), [registry]);
  useLayoutEffect(() => redrawNow.current(), [writes, values, actions, redrawNow]);
}

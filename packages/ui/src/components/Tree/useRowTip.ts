import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useKitSetting } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import type {} from '../../kitSettings';

/** How long the pointer or keyboard focus rests on a row before its tooltip opens. */
export const REST_MS = 300;

/** The row whose tooltip is open, and the element the tooltip points at. */
export interface RowTip {
  id: string;
  el: HTMLElement;
}

/**
 * Which row's tooltip is open. A row is not a tooltip trigger of React Aria's: that would make the row itself
 * focusable, and a tree keeps focus on its items. So the tree times the rest itself and hands the tooltip the row.
 */
export function useRowTip(): { tip: RowTip | null; rest(id: string, el: HTMLElement): void; clear(id?: string): void } {
  const [tip, setTip] = useState<RowTip | null>(null);
  const restMs = useKitSetting('tree.tipRestMs') ?? REST_MS;
  const cancelRest = useRef<(() => void) | null>(null);
  const resting = useRef<string | null>(null);
  /** Close the open tooltip and drop a pending rest; given `id`, only that row's, so leaving one row keeps another's. */
  const clear = (id?: string): void => {
    if (id === undefined || resting.current === id) {
      cancelRest.current?.();
      cancelRest.current = null;
      resting.current = null;
    }
    setTip((cur) => (cur === null || (id !== undefined && cur.id !== id) ? cur : null));
  };
  const rest = (id: string, el: HTMLElement): void => {
    cancelRest.current?.();
    resting.current = id;
    cancelRest.current = after(restMs, () => { if (el.isConnected) setTip({ id, el }); });
  };
  // A row can leave with no pointerleave: folded away by key, filtered out, or redrawn as another element.
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- whether the row is still in the document shows only once React commits
    if (tip && !tip.el.isConnected) clear();
  });
  useEffect(() => () => {
    cancelRest.current?.();
  }, []);
  return { tip, rest, clear };
}

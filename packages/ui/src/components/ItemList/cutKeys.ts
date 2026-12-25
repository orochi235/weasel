import { useLayoutEffect, useRef } from 'react';
import { NO_CUT_KEYS, cutKeysFor } from '@weasel-js/ui-logic';

/** A key for each slot of `cuts` that stays with its cut across moves, insertions, and removals. */
export function useCutKeys(cuts: readonly string[]): readonly number[] {
  const last = useRef(NO_CUT_KEYS);
  const now = cutKeysFor(last.current, cuts);
  useLayoutEffect(() => { last.current = now; });
  return now.keys;
}

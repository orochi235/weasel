import { type Claim, createClaims, deepEqual } from '@weasel-js/registry';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ToolSlotContext } from '../chrome/types';
import type { RenderContext } from '../instrument/types';

type ToolKeys = NonNullable<ToolSlotContext['toolShortcuts']>;
type TrialSlot = Pick<
  RenderContext['trial'],
  'activeToolId' | 'setActiveTool' | 'setToolShortcuts'
>;

/** The owner a report names none for. */
const ANYONE = {};

/**
 * A trial's tool slot as its instrument sees it (`trial`: the slot and the setter it reports its tools' live keys
 * through) and as its chrome does (`chrome`: the slot and the keys reported). Each owner's report is a claim of its
 * own: the newest owner's keys show, one changing its keys keeps its place, and one withdrawing uncovers the one
 * beneath. A report reading the same as the last keeps the last, so a canvas re-reporting its keys does not re-render
 * the chrome.
 */
export function useTrialToolSlot(
  activeToolId: string | null,
  setActiveTool: (id: string) => void,
): { trial: TrialSlot; chrome: ToolSlotContext } {
  const [claims] = useState(() => createClaims<ToolKeys>());
  const [held] = useState(() => new Map<object, Claim<ToolKeys>>());
  const [keys, setKeys] = useState<ToolKeys | undefined>(undefined);
  useEffect(() => {
    const show = () => {
      const next = claims.current();
      setKeys((was) => (deepEqual(was, next) ? was : next));
    };
    show();
    return claims.subscribe(show);
  }, [claims]);
  const setToolShortcuts = useCallback(
    (next: ToolKeys | undefined, owner: object = ANYONE) => {
      const claim = held.get(owner);
      if (next === undefined) {
        claim?.release();
        held.delete(owner);
      } else if (claim) claim.set(next);
      else held.set(owner, claims.claim(next));
    },
    [claims, held],
  );
  const chrome = useMemo(
    () => ({ activeToolId, setActiveTool, ...(keys ? { toolShortcuts: keys } : {}) }),
    [activeToolId, setActiveTool, keys],
  );
  return { trial: { activeToolId, setActiveTool, setToolShortcuts }, chrome };
}

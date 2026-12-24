import {
  FloatingPanel,
  type FloatingPanelProps,
  type FloatingPlacement,
} from '@weasel-js/ui/components/FloatingPanel';
import { useMemo } from 'react';
import { DEFAULT_ANCHOR } from 'windease';
import { usePersistedState } from '../state/usePersistedState';

/** Props for `<PersistedFloatingPanel>`. */
export interface PersistedFloatingPanelProps
  extends Omit<FloatingPanelProps, 'value' | 'onChange'> {
  /** Name to remember its placement under, through `usePersistedState` — so it
   *  is remembered only inside a lab or a `<Persistence>`. Omit to forget on
   *  reload. */
  persist?: string;
}

/** A ui `FloatingPanel` whose placement is remembered across reloads. */
export function PersistedFloatingPanel({
  persist,
  anchor = DEFAULT_ANCHOR,
  ...rest
}: PersistedFloatingPanelProps) {
  // Null until the first drag, so the panel rests in the current `anchor` until then.
  const [place, setPlace] = usePersistedState<FloatingPlacement | null>(persist, null);
  // Always given a value: left to hold its own, the panel would keep a drag made under another name.
  const resting = useMemo<FloatingPlacement>(() => ({ x: 0, y: 0, anchor }), [anchor]);
  return <FloatingPanel {...rest} value={place ?? resting} onChange={setPlace} />;
}

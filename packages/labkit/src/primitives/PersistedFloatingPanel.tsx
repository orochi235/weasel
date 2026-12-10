import {
  FloatingPanel,
  type FloatingPanelProps,
  type FloatingPlacement,
} from '@weasel-js/ui/components/FloatingPanel';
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
  // Null until the first drag, so the panel rests in the current `anchor` until then, as FloatingPanel does.
  const [place, setPlace] = usePersistedState<FloatingPlacement | null>(persist, null);
  return (
    <FloatingPanel {...rest} anchor={anchor} value={place ?? undefined} onChange={setPlace} />
  );
}

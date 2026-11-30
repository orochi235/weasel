import { useCallback, useSyncExternalStore } from 'react';
import type { PrefGroup, PrefPath, PrefValueAt } from '@weasel-js/prefs-schema';
import type { PrefsStore } from './store';

/** The paths of `S` whose leaf holds a `V`. */
export type PrefPathHolding<S, V> = { [P in PrefPath<S>]: PrefValueAt<S, P> extends V ? P : never }[PrefPath<S>];

/** A boolean leaf's props for an on/off control: spread onto a `Checkbox` or a `Switch`. */
export interface PrefToggleBinding {
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
}

/** A choice leaf's props for a pick-one control: spread onto a `SegmentedBar`, a `RadioGroup` or a
 *  `CycleButton`. `onChange` ignores `null`, a deselect the leaf has no value for. */
export interface PrefChoiceBinding<V> {
  value: V;
  onChange: (next: V | string | number | null) => void;
}

function useLeaf<S extends PrefGroup, P extends PrefPath<S>>(store: PrefsStore<S>, path: P): PrefValueAt<S, P> {
  const subscribe = useCallback((onChange: () => void) => store.subscribe(onChange), [store]);
  const getSnapshot = () => store.get(path);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Binds an on/off control to a boolean leaf of `store`, so its setting outlives a reload:
 *  `<Checkbox {...usePrefToggle(store, 'view.collapse')}>`. */
export function usePrefToggle<S extends PrefGroup, P extends PrefPathHolding<S, boolean> & PrefPath<S>>(
  store: PrefsStore<S>,
  path: P,
): PrefToggleBinding {
  const isSelected = useLeaf(store, path) as boolean;
  const onChange = useCallback((next: boolean) => store.set(path, next as PrefValueAt<S, P>), [store, path]);
  return { isSelected, onChange };
}

/** Binds a pick-one control to a leaf of `store` holding a string or a number, an `enum` most often, so its
 *  setting outlives a reload: `<SegmentedBar items={…} {...usePrefChoice(store, 'view.order')} />`. A value the
 *  leaf does not allow is repaired by the store, as any write is. */
export function usePrefChoice<S extends PrefGroup, P extends PrefPathHolding<S, string | number> & PrefPath<S>>(
  store: PrefsStore<S>,
  path: P,
): PrefChoiceBinding<PrefValueAt<S, P>> {
  const value = useLeaf(store, path);
  const onChange = useCallback(
    (next: PrefValueAt<S, P> | string | number | null) => {
      if (next !== null) store.set(path, next as PrefValueAt<S, P>);
    },
    [store, path],
  );
  return { value, onChange };
}

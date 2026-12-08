import { useCallback, useSyncExternalStore } from 'react';
import { prefDecodedValue, prefLeafAt, prefValueOrDefault, type PrefGroup, type PrefLeaf, type PrefPath, type PrefValueAt } from '@weasel-js/prefs-schema';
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

/** What the control over the leaf at `path` shows: what the store holds read through the leaf's `encoding`, and
 *  its default where the store reads nothing, as an auto leaf with no `auto.value` does, so the control is never
 *  handed `undefined`. */
function useShown<S extends PrefGroup, P extends PrefPath<S>>(store: PrefsStore<S>, path: P): unknown {
  const subscribe = useCallback((onChange: () => void) => store.subscribe(onChange), [store]);
  const getSnapshot = () => store.get(path);
  const held = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const leaf = prefLeafAt(store.schema, path);
  if (!leaf) return held;
  const shown = prefDecodedValue(leaf, prefValueOrDefault(leaf, held));
  return shown === undefined && leaf.kind === 'enum' && !('clearable' in leaf && leaf.clearable) ? leaf.default : shown;
}

/** What the store holds for a control's `value` at the leaf at `path`: the leaf's `encoding` of it, where it has one.
 *  A store's leaf is a field of no object, so the encoding is handed no siblings. */
function storedFor(leaf: PrefLeaf | undefined, value: unknown): unknown {
  const encoding = (leaf as { encoding?: { write: (value: unknown, siblings: undefined) => unknown } } | undefined)?.encoding;
  return encoding ? encoding.write(value, undefined) : value;
}

/** Binds an on/off control to a boolean leaf of `store`, so its setting outlives a reload:
 *  `<Checkbox {...usePrefToggle(store, 'view.collapse')}>Collapse</Checkbox>`. */
export function usePrefToggle<S extends PrefGroup, P extends PrefPathHolding<S, boolean> & PrefPath<S>>(
  store: PrefsStore<S>,
  path: P,
): PrefToggleBinding {
  const isSelected = useShown(store, path) === true;
  const onChange = useCallback(
    (next: boolean) => store.set(path, storedFor(prefLeafAt(store.schema, path), next) as PrefValueAt<S, P>),
    [store, path],
  );
  return { isSelected, onChange };
}

/** Binds a pick-one control to a leaf of `store` holding a string or a number, an `enum` most often, so its
 *  setting outlives a reload: `<SegmentedBar items={…} {...usePrefChoice(store, 'view.order')} />`. A value the
 *  leaf does not allow is repaired by the store, as any write is. */
export function usePrefChoice<S extends PrefGroup, P extends PrefPathHolding<S, string | number> & PrefPath<S>>(
  store: PrefsStore<S>,
  path: P,
): PrefChoiceBinding<PrefValueAt<S, P>> {
  const value = useShown(store, path) as PrefValueAt<S, P>;
  const onChange = useCallback(
    (next: PrefValueAt<S, P> | string | number | null) => {
      if (next !== null) store.set(path, storedFor(prefLeafAt(store.schema, path), next) as PrefValueAt<S, P>);
    },
    [store, path],
  );
  return { value, onChange };
}

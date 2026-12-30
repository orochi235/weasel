import { useCallback, useSyncExternalStore } from 'react';
import { prefDecodedValue, prefLeafAt, prefValueOrDefault, type PrefAtPath, type PrefGroup, type PrefLeaf, type PrefPath, type PrefValueAt } from '@weasel-js/prefs-schema';
import { prefIsClearable, prefIsEncoded } from '@weasel-js/prefs-schema/internal';
import { emptyMemberOf } from './leafRecord';
import type { PrefsStore } from './store';

/** The paths of `S` whose leaf holds a `V`. */
export type PrefPathHolding<S, V> = { [P in PrefPath<S>]: PrefValueAt<S, P> extends V ? P : never }[PrefPath<S>];

/** The value a control over the leaf `L` works in: the leaf's decoded form, where it has an `encoding`. */
export type PrefControlValue<L> =
  L extends { kind: 'boolean' } ? boolean
    : L extends { kind: 'enum'; options: readonly { value: infer V }[] } ? V
    : L extends { kind: 'string' | 'color' | 'field' } ? string
    : L extends { kind: 'number' } ? number
    : never;

/** The paths of `S` whose leaf shows a `V` in its control, whatever form it is stored in. */
export type PrefControlPath<S, V> = {
  [P in PrefPath<S>]: [PrefControlValue<PrefAtPath<S, P>>] extends [never] ? never
    : PrefControlValue<PrefAtPath<S, P>> extends V ? P : never
}[PrefPath<S>];

/** What a pick-one control over the leaf `L` shows: its value, or `null` where the leaf can hold no selection. */
export type PrefChoiceValue<L> =
  | PrefControlValue<L>
  | (L extends { clearable: true } ? null : never)
  | (L extends { default: infer D } ? undefined extends D ? null : never : never)
  | (L extends { encoding?: infer E } ? E extends { read: (...args: never[]) => infer V } ? undefined extends V ? null : never : never : never);

/** A boolean leaf's props for an on/off control: spread onto a `Checkbox` or a `Switch`. */
export interface PrefToggleBinding {
  isSelected: boolean;
  /** A write would not be kept, as where a layer locks the leaf. Absent, never `false`, where one would. */
  disabled?: boolean;
  onChange: (isSelected: boolean) => void;
}

/** A choice leaf's props for a pick-one control: spread onto a `SegmentedBar`, a `RadioGroup` or a
 *  `CycleButton`. A `null` value means no selection. Deselecting clears a clearable leaf, a
 *  scoped one for the option its selectors are at, and with it every option that shares a value with it, as each one a
 *  closed `overrides` list leaves out does. */
export interface PrefChoiceBinding<V> {
  value: V;
  /** As {@link PrefToggleBinding.disabled}. */
  disabled?: boolean;
  onChange(next: NonNullable<V>): void;
  onChange(next: V | null): void;
}

/** What the control over the leaf at `path` shows: what the store holds read through the leaf's `encoding`;
 *  without one, its default where the store reads nothing, as an auto leaf with no `auto.value` does, so the
 *  control is never handed `undefined`. */
function useShown<S extends PrefGroup, P extends PrefPath<S>>(store: PrefsStore<S>, path: P): unknown {
  const subscribe = useCallback((onChange: () => void) => store.subscribe(onChange), [store]);
  const getSnapshot = () => store.get(path);
  const held = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const leaf = prefLeafAt(store.schema, path);
  if (!leaf) return held;
  // An encoding reads holding nothing as the leaf's default, which is no stored form to hand it.
  return prefIsEncoded(leaf) ? prefDecodedValue(leaf, held) : prefValueOrDefault(leaf, held);
}

/** Whether the store refuses a write to the leaf at `path`, as props: none where it takes one, so that a control keeps a
 *  `disabled` of its own. */
function useHeld<S extends PrefGroup>(store: PrefsStore<S>, path: PrefPath<S>): { disabled?: true } {
  const subscribe = useCallback((onChange: () => void) => store.subscribe(onChange), [store]);
  const getSnapshot = () => store.layers().length > 1 && store.blocked(path) !== undefined;
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot) ? { disabled: true } : {};
}

/** What the store holds for a control's `value` at the leaf at `path`: the leaf's `encoding` of it, where it has one.
 *  A store's leaf is a field of no object, so the encoding is handed no siblings. */
function storedFor(leaf: PrefLeaf | undefined, value: unknown): unknown {
  const encoding = (leaf as { encoding?: { write: (value: unknown, siblings: undefined) => unknown } } | undefined)?.encoding;
  return encoding ? encoding.write(value, undefined) : value;
}

/** What clears `leaf` under the selection shown: a scoped one is held empty there, since taking its value away would
 *  show what is shared or proposed instead. */
const clearedFor = (leaf: PrefLeaf): unknown => (leaf.scopes?.length ? emptyMemberOf(leaf) : undefined);

/** Binds an on/off control to a boolean leaf of `store`, so its setting outlives a reload:
 *  `<Checkbox {...usePrefToggle(store, 'view.collapse')}>Collapse</Checkbox>`. */
export function usePrefToggle<S extends PrefGroup, P extends PrefControlPath<S, boolean> & PrefPath<S>>(
  store: PrefsStore<S>,
  path: P,
): PrefToggleBinding {
  const isSelected = useShown(store, path) === true;
  const onChange = useCallback(
    (next: boolean) => store.set(path, storedFor(prefLeafAt(store.schema, path), next) as PrefValueAt<S, P>),
    [store, path],
  );
  return { isSelected, onChange, ...useHeld(store, path) };
}

/** Binds a pick-one control to a leaf of `store` holding a string or a number, an `enum` most often, so its
 *  setting outlives a reload: `<SegmentedBar items={…} {...usePrefChoice(store, 'view.order')} />`. A value the
 *  leaf does not allow is repaired by the store, as any write is. */
export function usePrefChoice<S extends PrefGroup, P extends PrefControlPath<S, string | number> & PrefPath<S>>(
  store: PrefsStore<S>,
  path: P,
): PrefChoiceBinding<PrefChoiceValue<PrefAtPath<S, P>>> {
  type Value = PrefChoiceValue<PrefAtPath<S, P>>;
  const value = (useShown(store, path) ?? null) as Value;
  const onChange = useCallback(
    (next: Value | null) => {
      const leaf = prefLeafAt(store.schema, path);
      if (next !== null) store.set(path, storedFor(leaf, next) as PrefValueAt<S, P>);
      else if (leaf && prefIsClearable(leaf)) store.set(path, clearedFor(leaf) as PrefValueAt<S, P>);
    },
    [store, path],
  );
  return { value, onChange, ...useHeld(store, path) };
}

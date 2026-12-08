import { useState } from 'react';
import type { Key } from 'react-aria-components';
import type { OptionKey } from '../../optionKey';

/** What {@link useSelectKey} reads: a `Select`'s selection props, and how a change React Aria reports is taken. */
interface SelectKeyProps<T extends OptionKey> {
  selectedKey: T | null | undefined;
  defaultSelectedKey: T | undefined;
  mixed: boolean | undefined;
  onSelectionChange: ((key: T) => void) | undefined;
  /** Whether every change is dropped, as for a held select. */
  shut: boolean;
  /** What a pick of `picked` from `from` comes to: a key, or `undefined` for none. */
  pick(from: Key | null, picked: Key | null): Key | null | undefined;
}

/**
 * The key a `Select` shows, held here rather than by React Aria when uncontrolled, and the handler for React Aria's
 * `onSelectionChange`. React Aria reports `null` only for a form's reset to a select that started with nothing chosen:
 * that clears the shown key and calls no callback, which is typed to take a key.
 */
export function useSelectKey<T extends OptionKey>(p: SelectKeyProps<T>): {
  shownKey: T | null;
  onChange(picked: Key | null): void;
} {
  const [ownKey, setOwnKey] = useState<T | null>(p.defaultSelectedKey ?? null);
  const shownKey = p.selectedKey === undefined ? ownKey : p.selectedKey;
  return {
    shownKey,
    onChange(picked) {
      // A mixed select hands React Aria no value, so its arrows step from there.
      const k = p.shut ? undefined : p.pick(p.mixed ? null : shownKey, picked);
      if (k === undefined) return;
      if (p.selectedKey === undefined) setOwnKey(k as T | null);
      if (k !== null) p.onSelectionChange?.(k as T);
    },
  };
}

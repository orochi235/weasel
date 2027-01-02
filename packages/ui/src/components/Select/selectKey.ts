import { useState, type RefObject } from 'react';
import type { Key } from 'react-aria-components';
import type { OptionKey } from '../../optionKey';
import { useSelectReset } from './selectReset';

/** What {@link useSelectKey} reads: a `Select`'s selection props, and how a change React Aria reports is taken. */
interface SelectKeyProps<T extends OptionKey> {
  triggerRef: RefObject<HTMLElement | null>;
  selectedKey: T | null | undefined;
  defaultSelectedKey: T | undefined;
  mixed: boolean | undefined;
  onSelectionChange: ((key: T | null) => void) | undefined;
  /** Whether every change is dropped, as for a held select. */
  shut: boolean;
  /** What a pick of `picked` from `from` comes to: a key, or `undefined` for none. */
  pick(from: Key | null, picked: Key | null): Key | null | undefined;
}

/**
 * The key a `Select` draws, none while mixed, and the handler for React Aria's `onSelectionChange`. The key is held
 * here rather than by React Aria when uncontrolled. A form's reset gives back the key the select started with,
 * a disabled row's included, and reports it, `null` for a select that started blank; React Aria's own report of the
 * reset is dropped.
 */
export function useSelectKey<T extends OptionKey>(p: SelectKeyProps<T>): {
  drawnKey: T | null;
  onChange(picked: Key | null): void;
} {
  const [ownKey, setOwnKey] = useState<T | null>(p.defaultSelectedKey ?? null);
  const [mountedKey] = useState<T | null>(p.selectedKey ?? null);
  const storedKey = p.selectedKey === undefined ? ownKey : p.selectedKey;
  const drawnKey = p.mixed ? null : storedKey;
  const take = (key: T | null) => {
    if (p.selectedKey === undefined) setOwnKey(key);
    p.onSelectionChange?.(key);
  };
  const { dispatching, cancel } = useSelectReset(p.triggerRef, {
    storedKey, drawnKey, mixed: p.mixed, refuses: p.shut,
    initialKey: p.defaultSelectedKey ?? mountedKey,
    onReset: take,
  });
  return {
    drawnKey,
    onChange(picked) {
      if (p.shut || dispatching()) return;
      // A mixed select hands React Aria no value, so its arrows step from there.
      const key = p.pick(drawnKey, picked);
      if (key === undefined) return;
      cancel();
      take(key as T | null);
    },
  };
}

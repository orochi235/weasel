import { useRef } from 'react';
import { finishColorPicksWithin } from './usePickerClose';

/**
 * Finish a pick before a surrounding editor replaces its value or unmounts its field. `onChange` may return the value
 * the owner actually applied, as the kit's edit protocol lets it; `finish` then hands back that, not the pick.
 */
export function useColorPickBoundary<V, Applied extends V | null = V>(onChange: (next: V) => Applied | void) {
  const root = useRef<HTMLDivElement>(null);
  const finishing = useRef<{ value: V | Applied | undefined } | null>(null);
  return {
    root,
    onChange(next: V): Applied | void {
      const applied = onChange(next);
      if (finishing.current) finishing.current.value = applied === undefined ? next : applied;
      return applied;
    },
    finish<T extends V | undefined>(value: T, settle?: () => void): V | Applied | T {
      const current: { value: V | Applied | T } = { value };
      const previous = finishing.current;
      finishing.current = current;
      try {
        finishColorPicksWithin(root.current);
        settle?.();
        return current.value;
      } finally {
        finishing.current = previous;
      }
    },
  };
}

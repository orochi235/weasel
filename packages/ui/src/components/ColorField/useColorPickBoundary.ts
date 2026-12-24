import { useRef } from 'react';
import { finishColorPicksWithin } from './usePickerClose';

/** Finish a pick before a surrounding editor replaces its value or unmounts its field. */
export function useColorPickBoundary<V, R>(onChange: (next: V) => R) {
  const root = useRef<HTMLDivElement>(null);
  const finishing = useRef<{ value: V | undefined } | null>(null);
  return {
    root,
    onChange(next: V): R {
      if (finishing.current) finishing.current.value = next;
      return onChange(next);
    },
    finish<T extends V | undefined>(value: T): V | T {
      const current: { value: V | T } = { value };
      const previous = finishing.current;
      finishing.current = current;
      try {
        finishColorPicksWithin(root.current);
        return current.value;
      } finally {
        finishing.current = previous;
      }
    },
  };
}

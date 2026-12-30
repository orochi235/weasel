/**
 * The lab's selection: React state, behind the shape the `selection` dep and
 * the kernel's factories read.
 */

import { useMemo, useState } from 'react';
import type { NodeId, SelectionApi } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';

type Modifiers = { shift: boolean; meta: boolean; ctrl: boolean };

export function useSolidSelection() {
  const [selection, setSelection] = useState<readonly NodeId[]>([]);
  const selectionRef = useLatest(selection);
  const selectionApi = useMemo<SelectionApi>(
    () => ({
      get current() {
        return selectionRef.current;
      },
      get: () => selectionRef.current,
      set: (ids: readonly NodeId[]) => setSelection(ids),
      add: (id: NodeId) => setSelection((prev) => (prev.includes(id) ? prev : [...prev, id])),
      remove: (id: NodeId) => setSelection((prev) => prev.filter((x) => x !== id)),
      clear: () => setSelection([]),
      toggle: (id: NodeId) =>
        setSelection((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
      contains: (id: NodeId) => selectionRef.current.includes(id),
      applyClick: (id, modifiers, _between, selectable) =>
        setSelection((prev) => {
          const next = modifiers.shift
            ? (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
            : [id];
          return selectable ? selectable(next) : next;
        }),
      intentOf: (modifiers: Modifiers) => (modifiers.shift ? 'toggle' as const : 'replace' as const),
      adapterMethods: {
        getSelection: () => [...selectionRef.current],
        setSelection: (ids: readonly NodeId[]) => setSelection(ids),
      },
    }),
    [selectionRef],
  );
  return { selection, setSelection, selectionRef, selectionApi };
}

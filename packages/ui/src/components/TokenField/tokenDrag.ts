import { useMemo, useRef, useState } from 'react';
import { moveItems, movedIndex } from '@weasel-js/ui-input';
import { useReorderDragList, type ReorderItem } from '../../useReorderDragList';
import { wrapLine } from '../../wrapLine';
import { useEditTarget } from '../../editTarget';

/** The rows of a token field: its chips, which are the container's children marked `data-token`. */
export const TOKEN_ROW = '[data-token]';

/** Whether two lists hold the same tokens in the same places. */
function sameTokens<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((t, i) => Object.is(t, b[i]));
}

/** Reorders a list as a drop moved the tokens: the tokens themselves, or anything kept beside them by position. */
export type TokenMove = <U>(list: readonly U[]) => U[];

/**
 * How a token field's chips are dragged: along the lines they wrap onto, read in order. `onMoved` gets the move a
 * drop made, to apply to the list of this render, and the index the dragged token now holds; `onPress` a press on a
 * chip that never dragged.
 *
 * A chip's drag id is its index in a generation of the list that ends whenever the tokens change. A drag whose list
 * changes under it then drops nothing, rather than moving whichever token took the grabbed one's place. `idOf`
 * names the chip at an index. `refused` while the tokens cannot move: it cancels the drag under way for the rest of
 * its press, so a hold that comes and goes mid-drag still drops nothing.
 */
export function useTokenDrag<T>(
  value: readonly T[],
  onMoved: (move: TokenMove, at: number) => void,
  onPress: (at: number) => void,
  refused = false,
) {
  const container = useRef<HTMLElement | null>(null);
  const [line] = useState(() => wrapLine(() => [...(container.current?.querySelectorAll(`:scope > ${TOKEN_ROW}`) ?? [])]));
  const [seen, setSeen] = useState({ value, generation: 0 });
  if (seen.value !== value && !sameTokens(seen.value, value)) setSeen({ value, generation: seen.generation + 1 });
  // A drag of the list this one takes the place of drops nothing, though the two hold the same tokens.
  useEditTarget(() => setSeen((was) => ({ ...was, generation: was.generation + 1 })));
  const { generation } = seen;
  const idOf = (at: number): string => `${generation}:${at}`;
  const items = useMemo(
    (): ReorderItem[] => value.map((_, i) => ({ id: `${generation}:${i}`, label: '' })),
    [value, generation],
  );
  const indexOf = (id: string): number => items.findIndex((it) => it.id === id);
  const drag = useReorderDragList({
    items,
    selectedIds: [],
    line,
    rowSelector: TOKEN_ROW,
    reorderRefused: refused,
    onReorder: ([id], target) => {
      const from = indexOf(id!);
      if (from >= 0) onMoved((list) => moveItems(list, [from], target), movedIndex([from], target, value.length));
    },
    onPress: (id) => { const at = indexOf(id); if (at >= 0) onPress(at); },
  });
  const ref = (el: HTMLElement | null): void => {
    container.current = el;
    drag.containerProps.ref(el);
  };
  return { drag, ref, idOf };
}

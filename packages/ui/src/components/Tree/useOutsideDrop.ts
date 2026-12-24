import { useCallback, useEffect, useImperativeHandle, useState, type Ref } from 'react';
import { sameMark, type DropMark, type ResolvedDrop, type TreeDropTarget } from '../../dropTarget';

/** What a caller dropping onto a `Tree` from outside it asks, through the tree's `dropRef`. */
export interface TreeDropHandle {
  /**
   * Where something let go at this client point would land, or `null` where the tree takes nothing: off its box,
   * disabled or read-only, with no rows, or where `canDrop`, asked with no ids, refuses. It is the hit test behind the mark an
   * `externalDrag` draws, read from the rows as they are laid out now, so it is right for a release the tree has
   * not rendered a move for. `canDrop` is asked in the same call, so what it answers from must be current then
   * too: a ref, and not state set by the event that is asking.
   */
  targetAt(point: { x: number; y: number }): TreeDropTarget | null;
}

export interface UseOutsideDropOptions {
  /** The client point of a drag begun outside the tree, while there is one. */
  at: { x: number; y: number } | null | undefined;
  /** The tree is disabled or read-only, and takes nothing. */
  held: boolean;
  /** Where a drop of nothing the tree holds would land at a client point, or `null` off the tree's box. */
  resolve(ids: readonly string[], x: number, y: number): ResolvedDrop | null;
  handle?: Ref<TreeDropHandle>;
}

/** A drag begun outside a `Tree`: the mark for where it would land, and the answer to where a drop does. */
export function useOutsideDrop({ at, resolve, handle, held }: UseOutsideDropOptions): DropMark | null {
  const hitAt = useCallback((x: number, y: number): ResolvedDrop | null => (held ? null : resolve([], x, y)), [resolve, held]);

  const [mark, setMark] = useState<DropMark | null>(null);
  // After every render, since the rows under a pointer that is still, and what `canDrop` takes, can change with any. It
  // settles once the mark is right.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const next = (at && hitAt(at.x, at.y)?.mark) ?? null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the mark comes from measured row rects, which only an effect may read
    if (!sameMark(mark, next)) setMark(next);
  });

  useImperativeHandle(handle, () => ({ targetAt: (p) => hitAt(p.x, p.y)?.target ?? null }), [hitAt]);
  return mark;
}

import { useCommittedElement, useLatest } from '@weasel-js/react';
import { type RefObject, useLayoutEffect } from 'react';
import type { HostPointer } from './hostLoupe';
import { useHostMoves } from './useHostMoves';

/**
 * Keeps a still pointer's hover true to its host, which can change under it with no pointer event to say so. Once the
 * element it entered is no longer `hostRef`'s, it has left. While the lens is up, a host that moves has the lens
 * follow the pointer again; a lens coming up does so itself (`followPointer`).
 */
export function useFollowHost(
  hostRef: RefObject<HTMLElement | null>,
  visible: boolean,
  pointer: HostPointer,
  { leave, followPointer }: { leave: () => void; followPointer: () => void },
): void {
  const el = useCommittedElement(hostRef);
  const latest = useLatest({ hostRef, leave });
  // Compared with the element entered, not cleaned up after, so StrictMode's remount keeps a live hover.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `el` is the signal that the host changed
  useLayoutEffect(() => {
    const { hostRef: ref, leave: left } = latest.current;
    if (pointer.over && pointer.host !== ref.current) left();
  }, [el, pointer, latest]);
  useHostMoves(hostRef, visible, followPointer);
}

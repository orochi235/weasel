import { composedParentOf } from '@weasel-js/gestures';
import { useCommittedElement, useLatest } from '@weasel-js/react';
import { type RefObject, useLayoutEffect } from 'react';
import type { HostPointer } from './hostLoupe';
import { useHostMoves } from './useHostMoves';

/** Whether the pointer's last spot still lies over the host it entered: what a hit test finds there is the host or
 *  something drawn in it. True where the document has no hit test to ask. */
function stillOver({ host, client }: HostPointer): boolean {
  if (!host || !client) return false;
  const root = host.getRootNode() as Document | ShadowRoot;
  if (typeof root.elementFromPoint !== 'function') return true;
  let at = root.elementFromPoint(client.clientX, client.clientY);
  while (at && at !== host) at = composedParentOf(at);
  return at !== null;
}

/**
 * Keeps a still pointer's hover true to its host, which can change under it with no pointer event to say so. Once the
 * element it entered is no longer `hostRef`'s, it has left. While the lens is up, a host that moves is aimed at again
 * from the pointer, so the lens stays under it, or has been left when it moved out from under the pointer.
 */
export function useFollowHost(
  hostRef: RefObject<HTMLElement | null>,
  visible: boolean,
  pointer: HostPointer,
  { leave, aimAtPointer }: { leave: () => void; aimAtPointer: () => void },
): void {
  const el = useCommittedElement(hostRef);
  const latest = useLatest({ hostRef, leave });
  // Compared with the element entered, not cleaned up after, so StrictMode's remount keeps a live hover.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `el` is the signal that the host changed
  useLayoutEffect(() => {
    const { hostRef: ref, leave: left } = latest.current;
    if (pointer.over && pointer.host !== ref.current) left();
  }, [el, pointer, latest]);
  useHostMoves(hostRef, visible, () => {
    if (stillOver(pointer)) aimAtPointer();
    else leave();
  });
}

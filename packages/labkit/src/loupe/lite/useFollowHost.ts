import { useCommittedElement, useLatest, useVisibleRaf } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import { contentBoxOf, layoutBoxOf } from '@weasel-js/routing';
import { type RefObject, useCallback, useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { labBodyOf } from '../../lab/labBody';
import { watchMoves } from '../watchMoves';
import type { HostPointer } from './hostLoupe';
import { carriedFrom, litePortalHost, watchPlacementTheme } from './liteSeat';

function readPlacement(host: HTMLElement) {
  const body = labBodyOf(host);
  const seat = body ?? litePortalHost(host);
  return {
    seat,
    values: {
      host: contentBoxOf(host),
      seat: layoutBoxOf(seat),
      left: seat.clientLeft,
      top: seat.clientTop,
      scrollLeft: seat.scrollLeft,
      scrollTop: seat.scrollTop,
      carried: body ? undefined : [...carriedFrom(host, seat)],
    },
  };
}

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
): number {
  const el = useCommittedElement(hostRef);
  const latest = useLatest({ hostRef, leave });
  // Compared with the element entered, not cleaned up after, so StrictMode's remount keeps a live hover.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `el` is the signal that the host changed
  useLayoutEffect(() => {
    const { hostRef: ref, leave: left } = latest.current;
    if (pointer.over && pointer.host !== ref.current) left();
  }, [el, pointer, latest]);
  const follow = useLatest(followPointer);
  const [revision, moved] = useReducer((n: number) => n + 1, 0);
  const previous = useRef<ReturnType<typeof readPlacement> | null>(null);
  const check = useCallback(
    (forceAim = false) => {
      if (!el) return;
      const next = readPlacement(el);
      const was = previous.current;
      const changed = !was || was.seat !== next.seat || !deepEqual(was.values, next.values);
      if (changed || forceAim) follow.current();
      if (!changed) return;
      previous.current = next;
      moved();
    },
    [el, follow],
  );
  const frames = useVisibleRaf(
    (_time, loop) => {
      check();
      loop.request();
    },
    { target: hostRef },
  );
  useEffect(() => {
    if (!visible || !el) return;
    check();
    frames.request();
    const off = watchMoves(el, () => check(true));
    const offTheme = watchPlacementTheme(el, () => check());
    return () => {
      off();
      offTheme();
      frames.cancel();
      previous.current = null;
    };
  }, [visible, el, check, frames]);
  return revision;
}

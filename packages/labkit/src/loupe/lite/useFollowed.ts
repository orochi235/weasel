import { useLatest, useVisibleRaf, type VisibleRafTarget } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import { useEffect, useLayoutEffect, useReducer, useRef } from 'react';

/**
 * `read()`, read fresh at every render, and read again on every visible frame so the caller re-renders when the
 * answer changes — for a value that moves outside React, such as a camera a host pans on its own.
 */
export function useFollowed<T>(
  read: (() => T) | undefined,
  target?: VisibleRafTarget,
): T | undefined {
  const readRef = useLatest(read);
  // What the last commit rendered, which a frame compares against: a render between frames may have moved it.
  const committed = useRef<{ value: T } | null>(null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const following = read !== undefined;
  const value = read?.();
  useLayoutEffect(() => {
    committed.current = following ? { value: value as T } : null;
  });
  const loop = useVisibleRaf(
    (_time, loop) => {
      const r = readRef.current;
      if (!r) return;
      loop.request();
      const next = r();
      if (committed.current && deepEqual(committed.current.value, next)) return;
      rerender();
    },
    { target },
  );
  useEffect(() => {
    if (!following) return;
    loop.request();
    return () => loop.cancel();
  }, [loop, following]);
  return value;
}

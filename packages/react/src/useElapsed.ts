import { transport, type Transport } from '@msb235/blits';
import { useEffect, useRef, useState } from 'react';
import type { FrameClock } from './scheduledFrame';
import { useVisibleRafOnClock, type VisibleRaf, type VisibleRafOptions } from './useVisibleRaf';

/**
 * `useVisibleRaf` whose frame is handed the milliseconds the loop has run, counted from its
 * first frame and leaving out every stretch it spent suspended: an hour in a background tab adds
 * nothing. The count is a blits transport's time, synced with the frame clock rather than
 * `performance.now()`, so an injected `requestFrame` keeps it on its own clock, and a swap to another
 * clock adds nothing for the jump between their origins. Another `requestFrame` function is another clock, so pass a
 * stable one: with a wrapper built each render, the intervals between frames go uncounted. A `cancel()` does not stop the count; only
 * suspension does.
 */
export function useElapsedRaf(
  frame: (elapsedMs: number, loop: VisibleRaf) => void,
  options: VisibleRafOptions = {},
): VisibleRaf {
  const clock = useRef<Transport | null>(null);
  /** The frame clock `clock` was last synced with: a new one counts from its own origin. */
  const source = useRef<FrameClock | null>(null);
  const { onResume } = options;
  return useVisibleRafOnClock((now, loop, requestFrame) => {
    let c = clock.current;
    if (c && requestFrame !== source.current) c.rebase();
    source.current = requestFrame;
    if (!c) {
      c = clock.current = transport({ seek: 'jump' });
      c.sync(now);
      c.seek(0);
    } else c.sync(now);
    frame(c.now, loop);
  }, {
    ...options,
    onResume: () => {
      clock.current?.rebase();
      onResume?.();
    },
  });
}

/**
 * The milliseconds a component has been on screen, as state: it re-renders every frame while
 * visible, and stands still while the document is hidden or `target` is out of view.
 */
export function useElapsed(options: VisibleRafOptions = {}): number {
  const [elapsed, setElapsed] = useState(0);
  const loop = useElapsedRaf((ms, self) => {
    self.request();
    setElapsed(ms);
  }, options);
  useEffect(() => {
    loop.request();
    return () => loop.cancel();
  }, [loop]);
  return elapsed;
}

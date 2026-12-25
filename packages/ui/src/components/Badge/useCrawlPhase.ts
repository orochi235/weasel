import { useEffect, useRef, useState } from 'react';
import { useVisibleRaf, type VisibleRafTarget } from '@weasel-js/react';

/**
 * `phase` moved on by `speed` bump steps a second over `dtMs`. It is never wrapped: a pattern reduces it by its
 * own repeat count, so each bump keeps its identity as the crawl carries it past the outline's start.
 */
export function advancePhase(phase: number, speed: number, dtMs: number): number {
  return phase + (speed * dtMs) / 1000;
}

/**
 * A phase, in bump steps, that advances `crawl` steps a second (0.2 for `true`), and rests at 0 when `crawl` is off.
 * It stands still while `target`, the badge, is out of view, as well as while its document is hidden.
 */
export function useCrawlPhase(crawl: boolean | number | undefined, target?: VisibleRafTarget): number {
  const [phase, setPhase] = useState(0);
  const lastRef = useRef<number | null>(null);
  const loop = useVisibleRaf(
    (now, self) => {
      const speed = typeof crawl === 'number' ? crawl : 0.2;
      const last = lastRef.current;
      lastRef.current = now;
      if (last !== null) setPhase((p) => advancePhase(p, speed, now - last));
      self.request();
    },
    // A crawl does not advance while nobody is watching it, so the frame that
    // resumes it must not apply the whole interval at once.
    { target, onResume: () => { lastRef.current = null; } },
  );

  useEffect(() => {
    if (!crawl) return;
    lastRef.current = null;
    loop.request();
    return () => loop.cancel();
  }, [crawl, loop]);
  return crawl ? phase : 0;
}

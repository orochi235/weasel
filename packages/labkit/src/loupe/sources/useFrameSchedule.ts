import { useVisibleRaf } from '@weasel-js/react';
import { useCallback, useRef } from 'react';

/** Runs each function handed to it on the next visible frame, each once however many times it arrives before then.
 *  One that throws stops none of the others: the first error is thrown again once they have all run. */
export function useFrameSchedule(): (run: () => void) => void {
  const due = useRef<(() => void)[]>([]);
  const frame = useVisibleRaf(() => {
    const runs = due.current;
    due.current = [];
    let failed: { error: unknown } | null = null;
    for (const run of runs) {
      try {
        run();
      } catch (error) {
        failed ??= { error };
      }
    }
    if (failed) throw failed.error;
  });
  return useCallback(
    (run: () => void) => {
      if (!due.current.includes(run)) due.current.push(run);
      frame.request();
    },
    [frame],
  );
}

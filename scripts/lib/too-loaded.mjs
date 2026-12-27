// The exits of a run that stopped before it could answer for its tests. Imports nothing.

/** The exit code of a run stopped with more tests timed out than it allows (`scripts/vitest-timeout-retries.ts`). */
export const TOO_LOADED_EXIT = 75;

/** The exit code of a run a vitest process of which died by a signal nobody sent it (`scripts/lib/overlap-verdict.mjs`). */
export const CRASHED_EXIT = 70;

/** Whether `status` is one of those: it says nothing of the commit, and the run is placed again. */
export const stoppedShort = (status) => status === TOO_LOADED_EXIT || status === CRASHED_EXIT;

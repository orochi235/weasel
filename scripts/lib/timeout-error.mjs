// Its own module, with no imports, so a setup file running in a browser can read it.

/** The message vitest gives a test or a hook that ran out of time. */
export const TIMEOUT_ERROR = /^(Test|Hook) timed out in \d+ms/;

/** What the error of a test failed by containment starts with (`scripts/vitest-timeout-contain.setup.ts`). */
export const CONTAINED = 'weasel: contained: ';

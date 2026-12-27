import { expect } from 'vitest';

// A property file replays one seed, so its tally guards pass or fail alike on every run. A deep run explores: each
// fixture's `runs()` returns a fresh seed beside a count `WEASEL_PBT_RUNS` really raised, and that overrides this one.
// Loaded only for property files, so the rest pay nothing.
if (/\.pbt\.test\.tsx?$/.test(expect.getState().testPath ?? '')) {
  const fc = await import('fast-check');
  fc.configureGlobal({ seed: 0x5eed });
}

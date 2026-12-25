import { expect } from 'vitest';

// A property file's ordinary run replays one seed, so its tally guards pass or fail alike on every run; a deep run
// (`WEASEL_PBT_RUNS`) draws fresh seeds to explore. Loaded only for property files, so the rest pay nothing.
// A deep run is the count every fixture's `runs()` takes, a safe positive integer; one it ignores keeps the seed too.
const deep = Number(process.env.WEASEL_PBT_RUNS);
if (/\.pbt\.test\.tsx?$/.test(expect.getState().testPath ?? '') && !(Number.isSafeInteger(deep) && deep > 0)) {
  const fc = await import('fast-check');
  fc.configureGlobal({ seed: 0x5eed });
}

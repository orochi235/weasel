/** Which tracked files are vitest's: `check:test-projects` holds each to a project, and a fleet run selects from them. */

/** Suites run by another runner, and the config that runs them. */
export const NOT_VITEST = [
  ['tests/visual/', 'playwright — npm run test:visual'],
  ['tests/e2e/', 'playwright — npm run test:e2e:demos (helpers/ are vitest and stay in scope)'],
  ['tests/perf/', 'playwright — npm run test:perf; vitest bench — npm run perf:bench (lib/ is vitest and stays in scope)'],
  ['apps/draw/tests-e2e/', 'playwright — npm run test:e2e:draw'],
  ['apps/forge/a11y.', 'the browser project with WEASEL_A11Y=1 — npm run test:a11y (a11y.shards is vitest and stays in scope)'],
  ['scripts/fixtures/', 'a vitest of their own, spawned by the test that reads them (scripts/vitest-timeout-contain.test.ts)'],
];

/** Vitest directories inside a NOT_VITEST suite. */
const VITEST_WITHIN = ['tests/e2e/helpers/', 'tests/perf/lib/', 'apps/forge/a11y.shards'];

export const isVitestFile = (path) => {
  if (!/\.(test|spec)\.(ts|tsx|mts|mjs|js)$/.test(path)) return false;
  return !NOT_VITEST.some(([prefix]) => path.startsWith(prefix) && !VITEST_WITHIN.some((dir) => path.startsWith(dir)));
};

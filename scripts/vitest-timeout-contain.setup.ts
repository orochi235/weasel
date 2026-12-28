import { beforeEach } from 'vitest';
import { CONTAINED, TIMEOUT_ERROR } from './lib/timeout-error.mjs';

// vitest moves on from a test that times out without stopping its body, and what that body does next lands in the
// tests after it: a global set, a mount, an event. So once a test or a hook in a file times out, every later test in
// the file fails at once, naming it, and the leftover body stops at its next Testing Library wait or event: a
// `findBy*`, a `waitFor`, a `fireEvent`, or a user-event call. Its file is then run again whole, alone, by
// `scripts/vitest-overlap.mjs`, which takes that verdict; only a vitest it spawned loads this file
// (`scripts/vitest-timeout-retries.ts`). A test marked `fails` that times out contains nothing: it
// times out on purpose. docs/traps/testing.md has the rest.

/** On a Testing Library wrapper: the wrapper it calls, so another setup file can tell it is already in the chain. */
const WRAPS: unique symbol = Symbol.for('weasel:wraps');
const CONTAINS: unique symbol = Symbol.for('weasel:contains');
const STATE: unique symbol = Symbol.for('weasel:contained');

type Wrapper = ((cb: () => unknown) => unknown) & { [WRAPS]?: Wrapper; [CONTAINS]?: true };
type DomConfig = { asyncWrapper: Wrapper; eventWrapper: Wrapper };
type Dom = { getConfig: () => DomConfig; configure: (config: Partial<DomConfig>) => void };
type TaskResult = { errors?: ReadonlyArray<{ message?: string }> };
type Suite = { name: string; fullTestName?: string; type: string; result?: TaskResult; tasks?: Suite[] };

/**
 * The test or suite that timed out in this file. This module is evaluated again for every file, under every pool and
 * without isolation too, and so is this state; it is kept on `globalThis` for the wrapper, which a non-isolated run
 * installs once for all its files.
 */
const state: { poisonedBy?: string } = {};
(globalThis as { [STATE]?: typeof state })[STATE] = state;

function containedError(): Error | undefined {
  const by = (globalThis as { [STATE]?: typeof state })[STATE]?.poisonedBy;
  return by === undefined ? undefined : new Error(`${CONTAINED}an earlier test in this file timed out (${by})`);
}

function refuse(): void {
  const error = containedError();
  if (error) throw error;
}

const timedOut = (result: TaskResult | undefined) => (result?.errors ?? []).some((e) => TIMEOUT_ERROR.test(e.message ?? ''));

/** The first suite in `suite`, itself included, whose `beforeAll` or `afterAll` timed out. */
function suiteTimedOut(suite: Suite): Suite | undefined {
  if (suite.type !== 'suite') return undefined;
  if (timedOut(suite.result)) return suite;
  for (const child of suite.tasks ?? []) {
    const found = suiteTimedOut(child);
    if (found) return found;
  }
  return undefined;
}

function containing(inner: Wrapper, async: boolean): Wrapper {
  const wrapper: Wrapper = async
    ? async (cb) => {
        refuse();
        const value = await inner(cb);
        refuse();
        return value;
      }
    : (cb) => {
        refuse();
        const value = inner(cb);
        refuse();
        return value;
      };
  wrapper[WRAPS] = inner;
  wrapper[CONTAINS] = true;
  return wrapper;
}

function contains(wrapper: Wrapper | undefined): boolean {
  for (let f = wrapper; f; f = f[WRAPS]) if (f[CONTAINS]) return true;
  return false;
}

// Testing Library's module as the file loaded it, or nothing before it has. In Node, read only once loaded, as the act
// guard does: importing it would load it into every file. A browser file has no `require`, and the browser setup has
// loaded it already.
const loadedDom: () => Dom | undefined = await (async () => {
  if (typeof (globalThis as { process?: { versions?: { node?: string } } }).process?.versions?.node === 'string') {
    const { createRequire } = await import('node:module');
    const require = createRequire(import.meta.url);
    let path: string | undefined;
    try {
      path = require.resolve('@testing-library/dom');
    } catch {
      return () => undefined;
    }
    return () => (path && require.cache[path] ? (require(path) as Dom) : undefined);
  }
  const dom = (await import('@testing-library/dom').catch(() => undefined)) as unknown as Dom | undefined;
  return () => dom;
})();

/**
 * Puts the containing wrappers over Testing Library's, once per chain. React Testing Library sets its own when it
 * loads, after this file, and replaces whatever was there, so this runs again before every test.
 */
function guardTestingLibrary(): void {
  const dom = loadedDom();
  if (!dom) return;
  const config = dom.getConfig();
  const changed: Partial<DomConfig> = {};
  if (!contains(config.asyncWrapper)) changed.asyncWrapper = containing(config.asyncWrapper, true);
  if (!contains(config.eventWrapper)) changed.eventWrapper = containing(config.eventWrapper, false);
  if (changed.asyncWrapper || changed.eventWrapper) dom.configure(changed);
}

guardTestingLibrary();

beforeEach(({ task, onTestFailed }) => {
  guardTestingLibrary();
  if (state.poisonedBy === undefined) {
    const suite = suiteTimedOut(task.file as unknown as Suite);
    if (suite) state.poisonedBy = suite.fullTestName ?? suite.name;
  }
  refuse();
  if (task.fails) return;
  // After the test's own hooks, so its `afterEach` (an unmount, a cleanup) still waits and fires events as it means to.
  onTestFailed(() => {
    if (timedOut(task.result)) state.poisonedBy ??= task.fullTestName ?? task.name;
  });
});

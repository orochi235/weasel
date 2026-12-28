import { AsyncLocalStorage } from 'node:async_hooks';
import { createRequire } from 'node:module';
import { aroundEach } from 'vitest';

// vitest moves on from a test that times out without stopping its body. If that body is inside an async act(), or
// starts one, while the next test's runs, the two end out of order and React's act depth stays one too high for the
// rest of the file: no act() is outermost again, nothing flushes its queue, and every later render is an empty
// <div />. Interleaved waitFor calls likewise leave IS_REACT_ACT_ENVIRONMENT wrong. So each test runs with a life of
// its own (an AsyncLocalStorage store its body inherits), and once a timed-out test's hooks are done its body may not
// start or resume an act() or a waitFor; this hook waits for the ones in flight before the next test starts.
// docs/traps/testing.md has the history.

type Act = (callback: () => unknown) => PromiseLike<unknown>;
/** On a Testing Library wrapper: the wrapper it calls, so each setup file wrapping it can tell it is already in the chain. */
const WRAPS: unique symbol = Symbol.for('weasel:wraps');
type AsyncWrapper = ((cb: () => Promise<unknown>) => Promise<unknown>) & { [WRAPS]?: AsyncWrapper };
type Life = { name: string; refused: boolean; warned: boolean; running: Set<Promise<void>> };

/** How long a timed-out body may take to finish the act() or waitFor it is in: past any waitFor's own timeout. */
const STOPS_WITHIN = 15_000;

// Not an import: React's ES module namespace copies `act` when first imported, so the patch has to land on the
// CommonJS exports before anything imports React. RTL reads `act` from those exports when it loads.
const require = createRequire(import.meta.url);
const react = require('react') as {
  act: Act;
  __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: { actQueue: unknown };
};
const reactAct = react.act;
const internals = react.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
const domPath = (() => {
  try {
    return require.resolve('@testing-library/dom');
  } catch {
    return undefined;
  }
})();
// A test that fakes timers must not stop the drain's deadline.
const wait = globalThis.setTimeout;
const unwait = globalThis.clearTimeout;

const lives = new AsyncLocalStorage<Life>();
let actsRunning = 0;
/** Set once React's act state can no longer be trusted in this file: why, for every later act() to throw. */
let broken: string | undefined;

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as PromiseLike<unknown> | null)?.then === 'function';

function refusal(life: Life, what: string): Error {
  if (!life.warned) {
    life.warned = true;
    console.warn(`act guard: refused ${what} from "${life.name}", which timed out and has ended`);
  }
  return new Error(`${what} refused: "${life.name}" timed out and has ended`);
}

/** Counts a call in flight against its test; the returned function ends it. */
function track(life: Life | undefined): () => void {
  let release!: () => void;
  const settled = new Promise<void>((resolve) => {
    release = resolve;
  });
  life?.running.add(settled);
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    life?.running.delete(settled);
    release();
  };
}

function guardedAct(callback: () => unknown): PromiseLike<unknown> {
  if (broken) throw new Error(broken);
  const life = lives.getStore();
  if (life?.refused) throw refusal(life, 'act()');
  let async = false;
  const result = reactAct(() => {
    const value = callback();
    async = isThenable(value);
    return value;
  });
  // A sync act() has left its scope by now; only an async one can overlap another.
  if (!async) return result;
  actsRunning++;
  const ended = track(life);
  let open = true;
  const end = () => {
    if (!open) return;
    open = false;
    actsRunning--;
    ended();
  };
  return {
    then(resolve, reject) {
      result.then(
        (value) => {
          end();
          // A body that timed out stops here rather than going on into the next test.
          if (life?.refused) reject?.(refusal(life, 'act()'));
          else resolve?.(value as never);
        },
        (error: unknown) => {
          end();
          reject?.(error);
        },
      );
      return undefined as never;
    },
  };
}

react.act = guardedAct;

let guardedWait: AsyncWrapper | undefined;

/** Wraps Testing Library's waitFor once the file has loaded it; RTL sets its wrapper when it loads. */
function guardWaits(): void {
  if (!domPath || !require.cache[domPath]) return;
  const dom = require(domPath) as {
    getConfig: () => { asyncWrapper: AsyncWrapper };
    configure: (config: { asyncWrapper: AsyncWrapper }) => void;
  };
  const inner = dom.getConfig().asyncWrapper;
  // scripts/vitest-timeout-contain.setup.ts wraps it too, over this one.
  for (let f: AsyncWrapper | undefined = inner; f; f = f[WRAPS]) if (f === guardedWait) return;
  const wrapper: AsyncWrapper = async (cb) => {
    const life = lives.getStore();
    if (life?.refused) throw refusal(life, 'waitFor');
    const ended = track(life);
    let value: unknown;
    try {
      value = await inner(cb);
    } finally {
      ended();
    }
    if (life?.refused) throw refusal(life, 'waitFor');
    return value;
  };
  wrapper[WRAPS] = inner;
  guardedWait = wrapper;
  dom.configure({ asyncWrapper: guardedWait });
}

/** Waits for the test's act() and waitFor calls in flight to end; false if they outlast `STOPS_WITHIN`. */
async function stopped(life: Life): Promise<boolean> {
  if (life.running.size === 0) return true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((resolve) => {
    timer = wait(() => resolve(false), STOPS_WITHIN);
  });
  try {
    while (life.running.size > 0) {
      if (!(await Promise.race([Promise.all(life.running).then(() => true), late]))) return false;
    }
    return true;
  } finally {
    unwait(timer);
  }
}

/** An empty sync act() resets React's act queue only when it is outermost, so a queue left set means a depth above 0. */
function actDepthStuck(): boolean {
  reactAct(() => {});
  return internals.actQueue !== null;
}

const global = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };

// Destructured: in a file whose `it` is a `test.extend`, vitest parses this hook's second argument as a fixture
// request and refuses a plain identifier, failing every test in the file.
aroundEach(async (runTest, { task, signal }) => {
  guardWaits();
  const life: Life = { name: task.fullTestName ?? task.name, refused: false, warned: false, running: new Set() };
  const actEnvironment = global.IS_REACT_ACT_ENVIRONMENT;
  await lives.run(life, runTest);
  // Only a timeout or a cancel leaves a body running; its hooks (RTL's cleanup among them) have had their act() calls.
  if (signal.aborted) life.refused = true;
  try {
    if (!(await stopped(life))) {
      broken = `React's act() can't be trusted after "${life.name}": its act() or waitFor was still running ${STOPS_WITHIN} ms after it ended`;
      throw new Error(broken);
    }
    // Once broken the depth stays up, and the test that broke it has been named.
    if (!broken && actsRunning === 0 && actDepthStuck()) {
      broken = `React's act() depth was left above 0 by "${life.name}" (two async act() calls ended out of order), so no later act() in this file would flush a render`;
      throw new Error(broken);
    }
  } finally {
    if (typeof actEnvironment === 'boolean') global.IS_REACT_ACT_ENVIRONMENT = actEnvironment;
  }
}, STOPS_WITHIN + 5_000);

// Proves the patch landed before any module took its own copy of React's `act`.
if ((await import('react')).act !== guardedAct) {
  throw new Error('act guard: React was imported before scripts/vitest-act-guard.setup.ts; list it first in setupFiles');
}

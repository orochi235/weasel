import { after, LONGEST_TIMER_MS } from '@weasel-js/registry';

/** Runs in the worker. A message with `ms` books timer `id`; one without clears
 *  it. Each timer posts its id back once, when it elapses, as `after` waits.
 *  `at` is when the main thread booked it, on the clock both threads share
 *  (`timeOrigin + now()`, since each has its own origin): the worker waits what
 *  is left of `ms`, so its startup and the message's trip count against it. What is left is rounded up to a whole
 *  ms, since a native timer truncates a fraction and would wake before the delay was up. A delay past the longest
 *  timer waits in chunks, each reading the clock on waking, so a chunk that ran late does not add its lateness. */
const WORKER_SOURCE = `const timers = new Map();
const LONGEST = ${LONGEST_TIMER_MS};
self.onmessage = (e) => {
  const id = e.data.id;
  clearTimeout(timers.get(id));
  timers.delete(id);
  if (e.data.ms === undefined || e.data.ms === Infinity) return;
  const clock = () => performance.timeOrigin + performance.now();
  const wait = (left, deadline) => {
    timers.set(id, setTimeout(() => {
      // A chunk's task can run late, so what is left is read off the clock, never more than the chunks still to go.
      const rest = Math.min(left - LONGEST, Math.ceil(deadline - clock()));
      if (rest > 0) return wait(rest, deadline);
      timers.delete(id);
      self.postMessage(id);
    }, Math.min(left, LONGEST)));
  };
  const spent = e.data.at === undefined ? 0 : clock() - e.data.at;
  const left = Math.ceil(Math.max(0, e.data.ms - Math.max(0, spent)));
  wait(left, clock() + left);
};
`;

/** The timer pair `createTickTimer` returns, shaped for `SchedulerOptions`. */
export interface TickTimer {
  /** One-shot, as `createScheduler` expects. */
  setTimer(cb: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  /** Terminate the worker and drop every pending timer. A `setTimer` after it books nothing and never runs its
   *  callback. */
  dispose(): void;
}

interface Pending {
  cb: () => void;
  ms: number;
  /** `performance.now()` when it was booked. */
  at: number;
  fallback?: () => void;
}

function spawn(): { worker: Worker; url: string } | null {
  if (
    typeof Worker !== 'function' ||
    typeof Blob !== 'function' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return null;
  }
  let url: string | undefined;
  try {
    url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' }));
    return { worker: new Worker(url), url };
  } catch {
    if (url !== undefined) URL.revokeObjectURL(url);
    return null;
  }
}

/**
 * A timer for the scheduler's pass that is not held to the main thread's
 * hidden-tab clamp: each delay runs inside a dedicated Worker, which posts back
 * when it elapses. Falls back to `setTimeout` when no worker can be made — no
 * `Worker` global, a constructor that throws, or a worker that fails to load,
 * which is how a CSP refusal can arrive.
 */
export function createTickTimer(): TickTimer {
  let nextId = 1;
  const pending = new Map<number, Pending>();
  let spawned = spawn();
  /** Kept apart from `spawned === null`, which also means the worker failed and the fallback runs. */
  let disposed = false;

  const fire = (id: number): void => {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    p.cb();
  };
  const arm = (id: number, p: Pending): void => {
    // Rounded up: a native timer truncates a fraction of a ms, and would wake before the delay was up.
    p.fallback = after(Math.ceil(Math.max(0, p.ms - (performance.now() - p.at))), () => fire(id));
  };
  const release = (): void => {
    if (!spawned) return;
    spawned.worker.terminate();
    URL.revokeObjectURL(spawned.url);
    spawned = null;
  };

  if (spawned) {
    spawned.worker.addEventListener('message', (e: MessageEvent) => fire(e.data as number));
    spawned.worker.addEventListener('error', () => {
      if (!spawned) return;
      release();
      // Anything posted to a worker that never loaded is lost with it.
      for (const [id, p] of pending) arm(id, p);
    });
  }

  return {
    setTimer(cb, ms) {
      const id = nextId++;
      // A handle `clearTimer` ignores, since nothing is pending under it.
      if (disposed) return id;
      const p: Pending = { cb, ms, at: performance.now() };
      pending.set(id, p);
      if (spawned) spawned.worker.postMessage({ id, ms, at: performance.timeOrigin + p.at });
      else arm(id, p);
      return id;
    },
    clearTimer(handle) {
      const id = handle as number;
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      if (p.fallback !== undefined) p.fallback();
      else spawned?.worker.postMessage({ id });
    },
    dispose() {
      disposed = true;
      for (const p of pending.values()) p.fallback?.();
      pending.clear();
      release();
    },
  };
}

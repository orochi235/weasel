import { isStorageAbsent } from './absent';
import { createRetryTimer } from './backoff';
import { type Attempt, createBatches, createFollowUp, createHeldSend, type Taking } from './batches';
import type { RecordFlushOptions } from './records';
import { createSendTimer } from './sendTimer';
import type { StorageAdapter } from './types';

/** What the queue holds for a record to delete. */
export const DELETED = Symbol('deleted');

/** What a write queue reads from the cache it writes for. */
export interface WriteQueueOptions {
  storage: StorageAdapter;
  prefix: string;
  debounceMs: number;
  maxWaitMs: number;
  retryMs: number | false;
  retryMaxMs: number;
  /** Whether a batch may leave now. */
  writable(): boolean;
  closed(): boolean;
  stopped(): boolean;
  /** Called when the last write to `name` on its way to storage has landed or failed. */
  settled?(name: string): void;
  /** Called after a flush, a batch, or a discard leaves nothing queued or on its way. */
  drained?(): void;
}

/** A cache's writes on their way to storage: the newest per record, sent on a
 *  debounce, and sent again on a backoff when storage rejects one. */
export interface WriteQueue {
  /** How many records have a write waiting to leave. */
  readonly size: number;
  /** Whether a write is waiting to leave or a batch is on its way. */
  readonly busy: boolean;
  /** Whether a write to `name` is waiting to leave. */
  has(name: string): boolean;
  /** Whether a write to `name` is waiting or on its way. */
  owns(name: string): boolean;
  /** Queue `value` for `name`, replacing a write still waiting. */
  add(name: string, value: unknown): void;
  /** Send what is queued after the debounce. */
  schedule(): void;
  /** Send what is queued now, after any batch on its way. Resolves as `RecordCache.flush` does. */
  flush(options?: RecordFlushOptions): Promise<boolean>;
  /** Send what is queued in this tick, and a closing batch still waiting, beside any batch on its way, for a page about
   *  to go away. */
  leave(): void;
  /** Stop sending rejected writes again on a timer. */
  stopRetrying(): void;
  /** For a cache that has begun to close: take what is queued now and send it after any batch on its way, stop both
   *  timers, and resolve as `flush` does. Anything queued after is left for `closed()` to refuse. */
  close(): Promise<boolean>;
  /** Drop every queued write and every timer. Dropping a write makes every flush and close asked for after answer false. */
  discard(): void;
}

interface PendingWrite {
  value: unknown;
  /** Counts up with every write queued, so a later write to a record has the higher one. */
  revision: number;
  /** Its last try found no storage here: the retry timer passes it by, and any other send takes it. */
  absent?: boolean;
}

type Batch = [string, PendingWrite][];

export function createWriteQueue(options: WriteQueueOptions): WriteQueue {
  const { debounceMs, maxWaitMs, retryMs, retryMaxMs, writable, closed, stopped } = options;
  const state = createWriteState(options.settled);
  const { queued, inFlight, take } = state;
  const answers = createAnswers(state);
  const loss = createLoss();
  const write = createWriter(options, state, answers.landed, loss.lose);
  const backoff = createRetryTimer(retryMs === false ? 0 : retryMs, retryMaxMs);
  const stopRetrying = backoff.stop;
  const batches = createBatches(tellDrained);
  const timer = createSendTimer(debounceMs, maxWaitMs, () => sendNext());
  const followUp = createFollowUp(batches, sendNow);
  const closingSend = createHeldSend(batches);

  /** Send what is queued once nothing is on its way: a rejected write is back in the queue by then, so a newer write
   *  to its record stands. */
  function sendNext(): Attempt {
    timer.stop();
    return send('all');
  }

  function send(taking: Taking): Attempt {
    return batches.busy() ? followUp(taking) : sendNow(taking);
  }

  function tellDrained(): void {
    if (!batches.busy() && queued.size === 0 && !closed()) options.drained?.();
  }

  function sendNow(taking: Taking = 'all', attempt: Attempt = { ended: false }): Attempt {
    const batch = writable() && !closed() ? take(taking) : [];
    if (batch.length === 0) end(attempt);
    else {
      stopRetrying();
      void deliver(batch, attempt);
    }
    return attempt;
  }

  function deliver(batch: Batch, attempt: Attempt): Promise<void> {
    return batches.run(async () => {
      const sent = await Promise.all(batch.map(([name, entry]) => write.send(name, entry)));
      if (sent.every((outcome) => outcome === 'landed')) {
        write.warnAgain();
        backoff.reset();
      } else if (sent.includes('failed')) retry();
    }, () => end(attempt));
  }

  function end(attempt: Attempt): void {
    attempt.ended = true;
    answers.check();
  }

  function sendClosing(batch: Batch, attempt: Attempt): void {
    if (batch.length > 0 && !stopped()) void deliver(batch, attempt);
    else {
      if (batch.length > 0) loss.lose();
      for (const [name] of batch) state.release(name);
      end(attempt);
    }
  }

  function retry(): void {
    stopRetrying();
    if (retryMs === false || closed() || stopped() || !state.retries()) return;
    // The debounce goes on: its own send takes the writes this one leaves.
    backoff.start(() => void send('retried'));
  }

  return {
    get size() {
      return queued.size;
    },
    get busy() {
      return queued.size > 0 || batches.busy();
    },
    has: (name) => queued.has(name),
    owns: (name) => queued.has(name) || inFlight.has(name),
    add: state.add,
    schedule: () => {
      if (writable() && !closed()) timer.schedule();
    },
    flush: (options) => {
      const wanted = state.owned();
      if (options?.names) {
        const names = new Set(options.names);
        for (const name of wanted.keys()) if (!names.has(name)) wanted.delete(name);
      }
      if (options?.immediate) timer.stop();
      const answer = answers.after(wanted, options?.immediate ? sendNow() : sendNext());
      // With nothing to send, no batch ends to say so.
      if (!batches.busy()) queueMicrotask(tellDrained);
      return loss.answered(answer);
    },
    leave: () => {
      timer.stop();
      // A closing batch waits on the batch on its way; leaving, it goes beside it, as a queued write would.
      closingSend.now();
      sendNow();
    },
    stopRetrying,
    close: () => {
      timer.stop();
      stopRetrying();
      const wanted = state.owned();
      const batch = writable() ? take('all') : [];
      // Nothing left queued is ever sent: it only says that its record did not land.
      for (const entry of queued.values()) entry.value = undefined;
      const attempt: Attempt = { ended: false };
      closingSend.hold(() => sendClosing(batch, attempt));
      return loss.answered(answers.after(wanted, attempt));
    },
    discard: () => {
      // What is queued is the newest write to its record, and never leaves.
      if (queued.size > 0) loss.lose();
      queued.clear();
      timer.stop();
      stopRetrying();
      queueMicrotask(tellDrained);
    },
  };
}

/**
 * Whether a write left the queue without landing and will never be sent, with no newer write to its record on its way:
 * dropped by `discard`, rejected after the stop, or held back from a closing batch. A flush or close asked for after
 * answers false; one asked for before already waits on that write, unless it did not cover it.
 */
function createLoss(): { lose(): void; answered(answer: Promise<boolean>): Promise<boolean> } {
  let lost = false;
  return {
    lose: () => {
      lost = true;
    },
    answered: async (answer) => {
      const lostBefore = lost;
      return (await answer) && !lostBefore;
    },
  };
}

/** How a write ended: it landed, storage rejected it, or the storage does not exist here. */
type SendOutcome = 'landed' | 'failed' | 'absent';

/** Sends single writes, warning about the first of a run that storage rejects. */
function createWriter(
  { storage, prefix, stopped, closed, retryMs }: WriteQueueOptions,
  { queued, inFlight, release }: WriteState,
  landed: (name: string, revision: number) => void,
  lost: () => void,
): { send(name: string, entry: PendingWrite): Promise<SendOutcome>; warnAgain(): void } {
  let warned = false;
  /** What becomes of a write storage rejected with `error`, as the queue's retry decides it. */
  const whatNext = (error: unknown): string => {
    if (closed() || stopped()) return 'it will not be sent again';
    if (retryMs === false || isStorageAbsent(error)) return 'it stays queued for the next flush';
    return 'trying again';
  };
  /** Put a write that did not land back in the queue, unless one queued or sent since is newer, and stands. One that
   *  fails once the cache is closing is never sent again, but stays queued, without its value, so the cache still
   *  says it did not land. */
  const keep = (name: string, entry: PendingWrite, absent: boolean): void => {
    if (queued.has(name) || inFlight.get(name)?.newest !== entry) return;
    if (stopped()) lost();
    else queued.set(name, { value: closed() ? undefined : entry.value, revision: entry.revision, absent });
  };
  return {
    warnAgain: () => {
      warned = false;
    },
    send: async (name, entry) => {
      const key = prefix + name;
      try {
        // Adapter code run for another write of the batch can stop the cache.
        if (stopped()) {
          keep(name, entry, false);
          return 'failed';
        }
        if (entry.value === DELETED) await storage.delete(key);
        else await storage.set(key, entry.value);
        const flight = inFlight.get(name);
        if (flight?.newest === entry) flight.landed = true;
        landed(name, entry.revision);
        return 'landed';
      } catch (error) {
        if (!warned) {
          warned = true;
          console.warn(`[storage] could not write "${key}"; ${whatNext(error)}`, error);
        }
        const absent = isStorageAbsent(error);
        keep(name, entry, absent);
        return absent ? 'absent' : 'failed';
      } finally {
        release(name);
      }
    },
  };
}

/** Whether the writes a flush covers landed. A newer write to the same record landing counts for the one it replaced. */
function createAnswers({ inFlight }: WriteState) {
  interface Waiter {
    wanted: Map<string, number>;
    attempt: Attempt;
    resolve(landed: boolean): void;
  }
  const waiters = new Set<Waiter>();
  const checkOne = (waiter: Waiter): void => {
    const { wanted, attempt, resolve } = waiter;
    if (wanted.size > 0 && (!attempt.ended || [...wanted.keys()].some((name) => inFlight.has(name)))) return;
    waiters.delete(waiter);
    resolve(wanted.size === 0);
  };
  return {
    landed: (name: string, revision: number): void => {
      for (const { wanted } of waiters) {
        if ((wanted.get(name) ?? Infinity) <= revision) wanted.delete(name);
      }
    },
    /** Answer every flush that can be, after a batch has ended. */
    check: (): void => {
      for (const waiter of [...waiters]) checkOne(waiter);
    },
    /** Resolves true once a write as new as each in `wanted` has landed, and false when `attempt` has ended without
     *  that and no other batch is carrying one of them. */
    after: (wanted: Map<string, number>, attempt: Attempt): Promise<boolean> =>
      new Promise((resolve) => {
        const waiter: Waiter = { wanted, attempt, resolve };
        waiters.add(waiter);
        checkOne(waiter);
      }),
  };
}

function createWriteState(settled: WriteQueueOptions['settled']) {
  const queued = new Map<string, PendingWrite>();
  const inFlight = new Map<string, { count: number; newest: PendingWrite; landed: boolean }>();
  let revision = 0;

  function release(name: string): void {
    const flight = inFlight.get(name);
    if (flight && --flight.count === 0) {
      inFlight.delete(name);
      settled?.(name);
    }
  }

  function take(taking: Taking): Batch {
    const batch = [...queued].filter(([, { absent }]) => taking === 'all' || !absent);
    for (const [name, newest] of batch) {
      queued.delete(name);
      inFlight.set(name, { count: (inFlight.get(name)?.count ?? 0) + 1, newest, landed: false });
    }
    return batch;
  }

  /** The newest revision queued or on its way for each record, but for one that landed ahead of an older write. */
  function owned(): Map<string, number> {
    const newest = new Map<string, number>();
    for (const [name, flight] of inFlight) if (!flight.landed) newest.set(name, flight.newest.revision);
    for (const [name, { revision }] of queued) newest.set(name, revision);
    return newest;
  }

  /** Whether a write is queued that the retry timer would send. */
  function retries(): boolean {
    return [...queued.values()].some(({ absent }) => !absent);
  }

  function add(name: string, value: unknown): void {
    queued.set(name, { value, revision: ++revision });
  }

  return { queued, inFlight, add, release, take, retries, owned };
}

type WriteState = ReturnType<typeof createWriteState>;

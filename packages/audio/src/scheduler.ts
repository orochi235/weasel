import { LONGEST_TIMER_MS } from '@weasel-js/registry';
import { checkSpan } from './param';

/** Clock and timer for `createScheduler`. */
export interface SchedulerOptions {
  /** Engine time in ms. Backed by `AudioContext.currentTime * 1000` in production. */
  now: () => number;
  /** One-shot: it fires once and the pass re-arms it. `setInterval` here would
   *  leave every previous timer running. */
  setTimer: (cb: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
  /** How far ahead to book events, in ms. Default 100. Throws on one that is not finite, or not
   *  longer than `interval`. */
  lookahead?: number;
  /** Time between passes, in ms. Default 25. Throws on one that is not above 0 and at most
   *  2^31 − 1, the longest a timer waits, or not shorter than `lookahead`. */
  interval?: number;
  /** An event fired `lateMs` after its time `when`: the passes that should
   *  have reached it inside the lookahead stalled, and whatever it starts will
   *  sound late by that much. Never called for an event booked inside the
   *  lookahead or for a time already past, which no pass was meant to catch. */
  onLate?: (lateMs: number, when: number) => void;
  /** Whether callbacks may fire now, asked before a pass or flush fires anything and again before each callback, since
   *  the one before may have changed the answer. While it is false nothing fires and every unfired event stays queued.
   *  The engine answers false once its context has closed, which a `statechange` event reports only later. */
  canFire?: () => boolean;
}

interface Entry {
  when: number;
  fire: (when: number) => void;
  key?: string;
  /** Booked for a time past the lookahead, so a pass reaching it late is reported. */
  waited: boolean;
  /** Canceled after a pass took it into its batch: checked before it is reported late and before it fires. */
  canceled?: boolean;
}

/** A queue of callbacks keyed to engine time. See `createScheduler`. */
export interface Scheduler {
  /** Start the passes, the first one `interval` ms out, or at once (a zero-delay timer) with `promptly`, for a clock
   *  that has just started moving again with callbacks already due. A no-op while running. */
  start(opts?: { promptly?: boolean }): void;
  /** Stop the timer, and the batch being fired: a sibling a callback's stop leaves unfired goes back in the queue.
   *  The queue survives; `clear()` empties it. */
  stop(): void;
  /** Book `fire` for engine time `when`, receiving `when` so it can hand the
   *  true time to `source.start()` rather than "now". It runs on the first
   *  pass whose lookahead window reaches it — or, when the window already
   *  covers it and the scheduler is running, at the end of the current task,
   *  in time order with everything else then due. At most two such end-of-task
   *  rounds run between passes of the timer, however their bookings were made
   *  (by ordinary code, by a callback, or by a callback after an `await`); a
   *  booking past those waits for a zero-delay pass in a new task, so callbacks
   *  that keep booking inside the lookahead cannot hold the thread in microtasks.
   *  So a third separate booking inside one interval waits for that pass rather
   *  than the end of its own task. A callback that throws, or returns a promise
   *  that rejects, is reported with `console.error` and the rest still fire. `reportLate: false` keeps
   *  it from `onLate`, for a callback whose work no longer depends on when it
   *  runs. Returns a cancel that drops this event alone until it fires. */
  schedule(when: number, fire: (when: number) => void, key?: string, opts?: { reportLate?: boolean }): () => void;
  /** Drop every event with this key not yet fired: queued, or in the batch being fired, so a callback can cancel a
   *  sibling that came due alongside it. */
  cancelKey(key: string): void;
  /** Drop every queued event, and the unfired rest of a batch being fired. Without this, a stop/start cycle fires
   *  everything that came due meanwhile in one burst on the first pass. */
  clear(): void;
  /** Events not yet fired and not canceled: the queue, and the unfired rest of a batch being fired. */
  pending(): number;
}

/** Throws on a lookahead or pass interval {@link createScheduler} could not run with. */
export function checkSchedulerTiming(opts: Pick<SchedulerOptions, 'lookahead' | 'interval'>): void {
  checkSpan('scheduler lookahead', opts.lookahead);
  const { interval } = opts;
  if (interval !== undefined && !(interval > 0 && interval <= LONGEST_TIMER_MS)) {
    throw new RangeError(`@weasel-js/audio: a scheduler interval is above 0 and at most ${LONGEST_TIMER_MS} ms, not ${interval}`);
  }
  // Passes further apart than the lookahead reach a booked event only after its time.
  const lookahead = opts.lookahead ?? LOOKAHEAD_MS;
  if (!((interval ?? INTERVAL_MS) < lookahead)) {
    throw new RangeError(`@weasel-js/audio: a scheduler interval is shorter than its lookahead, ${lookahead} ms, not ${interval ?? INTERVAL_MS}`);
  }
}

const LOOKAHEAD_MS = 100;
const INTERVAL_MS = 25;
/** End-of-task flushes allowed between two passes of the timer. */
const FLUSH_ROUNDS = 2;

/** Report a rejection of what a callback returned, as a throw from it is reported: an async callback's failure would
 *  otherwise be an unhandled rejection. */
function reportRejection(out: unknown, what: string): void {
  if (out !== null && (typeof out === 'object' || typeof out === 'function') && typeof (out as PromiseLike<unknown>).then === 'function') {
    (out as PromiseLike<unknown>).then(undefined, (err: unknown) => {
      console.error(`@weasel-js/audio scheduler: ${what} rejected`, err);
    });
  }
}

/** Fire `due`, held latest first so the next to fire is taken off its end in constant time, each past a callback that
 *  throws, taking each out just before it fires: `stop` puts what is left back in the queue and `clear` drops it,
 *  emptying `due` either way; once `canFire` refuses, the rest stays in `due`. An entry stays at the end of `due` while
 *  `onLate` reports it, so a `cancelKey`, `clear` or `stop` from inside `onLate` reaches it too. The clock is read for
 *  each entry, since the callbacks before it may have taken time. */
function fireBatch(due: Entry[], now: () => number, onLate: SchedulerOptions['onLate'], canFire: () => boolean): void {
  while (due.length > 0) {
    // What is left stays in `due` for the caller to put back.
    if (!canFire()) return;
    const entry = due[due.length - 1]!;
    if (entry.canceled) {
      due.pop();
      continue;
    }
    if (entry.waited) {
      const at = now();
      if (entry.when < at) {
        // Reported once: a `stop` inside `onLate` requeues it, and the pass that fires it later stays quiet.
        entry.waited = false;
        try {
          reportRejection(onLate?.(at - entry.when, entry.when), 'onLate');
        } catch (err) {
          console.error('@weasel-js/audio scheduler: onLate threw', err);
        }
        // `onLate` is the caller's code too: it may have canceled this event, cleared the batch or stopped.
        if (due[due.length - 1] !== entry || entry.canceled) continue;
      }
    }
    due.pop();
    try {
      reportRejection(entry.fire(entry.when), 'callback');
    } catch (err) {
      console.error('@weasel-js/audio scheduler: callback threw', err);
    }
  }
}

/** Empty a batch, latest first, into a list of what was not canceled, in the order it would have fired. */
function unfired(batch: Entry[]): Entry[] {
  return batch.splice(0).reverse().filter((e) => !e.canceled);
}

/**
 * Lookahead scheduler. Each pass fires everything due within `lookahead` ms,
 * in time order, handing each callback its own scheduled time. An event
 * scheduled inside that window does not wait up to `interval` for the next
 * pass: the end of the current task fires what is due then.
 *
 * It runs on its own timer rather than on an animation frame, which stops
 * entirely when nothing is animating. The timer is one-shot: the pass re-arms
 * it at the end, so passes cannot overlap. A main-thread `setTimeout` is clamped
 * to a second in a hidden tab, which the lookahead cannot cover; the engine
 * passes `createTickTimer` instead.
 */
export function createScheduler(opts: SchedulerOptions): Scheduler {
  checkSchedulerTiming(opts);
  const lookahead = opts.lookahead ?? LOOKAHEAD_MS;
  const interval = opts.interval ?? INTERVAL_MS;
  let queue: Entry[] = [];
  let running = false;
  /** Whether a pass timer is armed. Kept apart from `handle`, which is the caller's and may be any value, null too. */
  let armed = false;
  let handle: unknown = null;
  /** Bumped on every arm and disarm: a timer that fires under an older token was stopped or replaced, and does nothing. */
  let token = 0;
  /** The armed timer's delay, so a run of bookings from inside a flush arms the zero-delay pass once. */
  let armedMs = 0;

  let flushQueued = false;
  /** Bumped by `stop`: a flush queued before it does nothing, even after a `start` in the same task. */
  let flushRun = 0;
  /** End-of-task flushes run since a pass last ran from its timer. Counted by task rather than by call stack, since a
   *  callback that books after an `await` has left the flush's stack but not its run of microtasks. */
  let rounds = 0;
  /** The unfired rest of the batch being fired, latest first, where `stop` and `clear` can reach it. */
  let batch: Entry[] = [];

  const disarm = (): void => {
    token += 1;
    if (armed) opts.clearTimer(handle);
    armed = false;
    handle = null;
  };

  const arm = (ms: number): void => {
    disarm();
    const mine = token;
    armed = true;
    armedMs = ms;
    handle = opts.setTimer(() => {
      if (mine !== token) return;
      armed = false;
      handle = null;
      pass();
    }, ms);
  };

  const canFire = opts.canFire ?? ((): boolean => true);

  const fireDue = (): void => {
    if (!canFire()) return;
    const now = opts.now();
    const horizon = now + lookahead;
    const due: Entry[] = [];
    const rest: Entry[] = [];
    for (const entry of queue) (entry.when <= horizon ? due : rest).push(entry);
    queue = rest;
    // Sorted, stably, then reversed: fired off the end, ties go in booking order.
    due.sort((a, b) => a.when - b.when).reverse();
    batch = due;
    fireBatch(due, opts.now, opts.onLate, canFire);
    // Refused partway: the unfired rest goes back ahead of later bookings, as `stop` puts it.
    if (due.length > 0) queue = unfired(due).concat(queue);
  };

  const pass = (): void => {
    // Only a timer calls this: a task of its own has run, so the end-of-task rounds start over.
    rounds = 0;
    fireDue();
    // A callback that stopped and started the scheduler, or booked from a flush, has armed the next pass already.
    if (running && !armed) arm(interval);
  };

  // A microtask rather than firing inside `schedule()`: everything booked in
  // one task is fired as one batch, sorted by time, exactly as a pass would.
  const flush = (run: number): void => {
    if (run !== flushRun) return;
    flushQueued = false;
    if (!running) return;
    rounds += 1;
    fireDue();
  };

  return {
    start(startOpts) {
      if (running) return;
      running = true;
      arm(startOpts?.promptly ? 0 : interval);
    },
    stop() {
      if (!running) return;
      running = false;
      disarm();
      flushRun += 1;
      flushQueued = false;
      // The queue survives a stop, the unfired rest of a batch included. That rest was booked before anything its
      // callbacks added, so it goes first and the stable sort keeps booking order among ties; concatenated, not spread
      // into a call, which a batch of a few hundred thousand entries would overflow.
      queue = unfired(batch).concat(queue);
    },
    schedule(when, fire, key, entryOpts) {
      if (!Number.isFinite(when)) throw new RangeError(`@weasel-js/audio: a time to schedule at is finite, not ${when}`);
      const waited = when > opts.now() + lookahead;
      const entry: Entry = { when, fire, key, waited: waited && entryOpts?.reportLate !== false };
      queue.push(entry);
      if (running && !waited) {
        // Two rounds, so a callback a flush fires may book once more at the end of the task and a pattern step started
        // now sounds its events on time. Past them a pass in a new task picks it up.
        if (rounds >= FLUSH_ROUNDS) {
          if (!(armed && armedMs === 0)) arm(0);
        } else if (!flushQueued) {
          flushQueued = true;
          const run = flushRun;
          queueMicrotask(() => flush(run));
        }
      }
      return () => {
        entry.canceled = true;
        const at = queue.indexOf(entry);
        if (at >= 0) queue.splice(at, 1);
      };
    },
    cancelKey(key) {
      queue = queue.filter((e) => e.key !== key);
      // The batch being fired too: a callback's cancel reaches a sibling not yet fired.
      for (const e of batch) if (e.key === key) e.canceled = true;
    },
    clear() {
      queue = [];
      batch.splice(0);
    },
    pending() {
      let unfired = 0;
      for (const e of batch) if (!e.canceled) unfired += 1;
      return queue.length + unfired;
    },
  };
}

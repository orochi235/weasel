import { createEmitter } from '@weasel-js/registry';

/**
 * The scene's change notice: its version, its subscribers, and when a change
 * reaches them.
 */
export interface Notifier {
  /** Count a change, and call the subscribers unless the call is held. */
  notify(): void;
  /** Starts at 1, since a canvas reports `0` for nothing painted yet. */
  version(): number;
  subscribe(listener: () => void): () => void;
  /** Run `fn` with the calls it causes held, then make one for all of them
   *  once the outermost holder is done. `settle` runs while the hold is
   *  still open, before any subscriber is called. */
  deferred<T>(fn: () => T, settle?: () => void): T;
  /** Run `fn` with the calls it causes held and then dropped: its caller
   *  notifies once itself, and what `whenSettled` queued runs after that call.
   *  The version still counts each one. When `fn` throws its caller may never
   *  notify, so the calls it held go out then, once, and what it queued runs
   *  after them. */
  muted<T>(fn: () => T): T;
  /** Run `fn` now, or, while a call is held, once the outermost holder is done
   *  and after the subscribers it notifies, including any pass over them that
   *  was already under way when it was queued: for a change notice of another
   *  kind that an edit can cause, so it never reports the edit half applied.
   *  A function queued twice in one hold runs once; one that throws is logged,
   *  and the rest still run. */
  whenSettled(fn: () => void): void;
}

/** `around` runs each call out to a subscriber or a settled callback: a scene runs them with no session acting. */
export function createNotifier(
  around: (fn: () => void) => void = (fn) => fn(),
  beforeNotice?: () => void,
): Notifier {
  const changed = createEmitter();
  let version = 1;
  let held = 0;
  // Passes over the subscribers in progress: an edit a subscriber makes must
  // not run what the outer edit queued before that pass reaches the rest.
  let emitting = 0;
  let pending = false;
  const settled = new Set<() => void>();
  const run = (fn: () => void): void => {
    try {
      around(fn);
    } catch (err) {
      console.error('weasel: a settled callback threw', err);
    }
  };
  const emit = (): void => {
    emitting++;
    try {
      around(changed.emit);
    } finally {
      emitting--;
    }
  };
  const busy = (): boolean => held > 0 || emitting > 0;
  const flush = (): void => {
    if (busy()) return;
    for (const fn of settled) {
      settled.delete(fn);
      run(fn);
    }
  };

  const release = (): void => {
    try {
      if (held === 1) beforeNotice?.();
    } finally {
      held--;
    }
  };

  return {
    notify() {
      version++;
      if (held > 0) {
        pending = true;
        return;
      }
      held++;
      release();
      emit();
      flush();
    },
    version: () => version,
    subscribe: changed.subscribe,
    deferred(fn, settle) {
      held++;
      try {
        return fn();
      } finally {
        try {
          settle?.();
        } finally {
          release();
          if (held === 0 && pending) {
            pending = false;
            emit();
          }
          flush();
        }
      }
    },
    muted(fn) {
      const was = pending;
      held++;
      let result;
      try {
        result = fn();
      } catch (err) {
        release();
        // A caller whose `fn` threw may never notify: what it changed, a rollback included, is told now.
        if (held === 0 && pending) {
          pending = false;
          emit();
        }
        flush();
        throw err;
      }
      release();
      pending = was;
      return result;
    },
    whenSettled(fn) {
      if (busy()) settled.add(fn);
      else run(fn);
    },
  };
}

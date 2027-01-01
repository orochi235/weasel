/** Many changes announced as one. See {@link createChangeBatch}. */
export interface ChangeBatch {
  /** Something changed: announced now, or once the outermost `batch` running ends. A change made while an
   *  announcement runs, by a listener, is announced once that one has returned, or at once under
   *  {@link ChangeBatchOptions.nested}. */
  changed(): void;
  /** Run `fn`, announcing whatever it changed once when it returns or throws, or not at all if it changed
   *  nothing. The outermost call announces. If `fn` returns, an announcement error propagates in place of the
   *  result. If `fn` throws, its error propagates and any announcement error is logged to `console.error`. */
  batch<T>(fn: () => T): T;
}

/** Options for {@link createChangeBatch}. */
export interface ChangeBatchOptions {
  /** Announce a change made while an announcement runs at once, inside it. For a store whose listeners are handed no
   *  value and drop what they derived from it: a listener that writes and reads back then finds its own write. */
  nested?: boolean;
}

/** The batching half of a store that notifies through `announce`: call `changed` where it would have. `announce` is
 *  never called inside itself unless `nested`, so the last thing each listener hears is the latest. */
export function createChangeBatch(announce: () => void, options?: ChangeBatchOptions): ChangeBatch {
  const nested = options?.nested ?? false;
  let depth = 0;
  let pending = false;
  let announcing = false;
  const settle = (): void => {
    if (depth > 0) return;
    if (nested) {
      if (!pending) return;
      pending = false;
      announce();
      return;
    }
    if (announcing) return;
    announcing = true;
    const errors: unknown[] = [];
    while (pending) {
      pending = false;
      try {
        announce();
      } catch (error) {
        errors.push(error);
      }
    }
    announcing = false;
    if (errors.length > 0) throw errors[0];
  };
  const end = (): void => {
    depth--;
    settle();
  };
  return {
    changed() {
      pending = true;
      settle();
    },
    batch(fn) {
      depth++;
      let out: ReturnType<typeof fn>;
      try {
        out = fn();
      } catch (error) {
        try {
          end();
        } catch (announceError) {
          console.error('weasel: announcing a failed batch threw', announceError);
        }
        throw error;
      }
      end();
      return out;
    },
  };
}

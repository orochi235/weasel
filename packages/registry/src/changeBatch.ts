/** Many changes announced as one. See {@link createChangeBatch}. */
export interface ChangeBatch {
  /** Something changed: announced now, or once the outermost `batch` running ends. A change made while an
   *  announcement runs, by a listener, is announced once that one has returned. */
  changed(): void;
  /** Run `fn`, announcing whatever it changed once when it returns or throws, or not at all if it changed
   *  nothing. Nests; the outermost call announces. Returns what `fn` does, and throws what it throws: an error the
   *  announcement throws after that goes to `console.error`. */
  batch<T>(fn: () => T): T;
}

/** The batching half of a store that notifies through `announce`: call `changed` where it would have. `announce` is
 *  never called inside itself, so the last thing each listener hears is the latest. */
export function createChangeBatch(announce: () => void): ChangeBatch {
  let depth = 0;
  let pending = false;
  let announcing = false;
  const settle = (): void => {
    if (depth > 0 || announcing) return;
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

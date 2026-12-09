import { after } from '@weasel-js/registry';

/** Requests the page sends a worker and the answers it waits on, matched by id. */
export interface Requests<T> {
  /** Send a request under a fresh id, and wait for its answer: `missing` when none comes within
   *  the timeout or the requests are drained first. `settled` hears the answer as it lands, in
   *  the same task, after the promise has its answer. A `send` that throws leaves nothing waiting
   *  and rethrows. */
  ask(send: (id: number) => void, settled?: (value: T) => void): Promise<T>;
  /** Answer request `id`. An id no longer waiting gets `discard`: its answer came too late. */
  settle(id: number, value: T): void;
  /** Whether request `id` still waits. */
  waits(id: number): boolean;
  /** Answer everything still waiting as missing. A `settled` that throws stops none of the
   *  others; the first error rethrows once all are answered. */
  drain(): void;
  /** How many requests wait. */
  readonly size: number;
}

export interface RequestBounds<T> {
  /** The answer a request gets when the worker gives none. */
  missing: () => T;
  /** Milliseconds a request waits; `Infinity` waits until drained. */
  timeout: number;
  /** A request timed out. */
  onTimeout?: () => void;
  /** Frees an answer nobody waits for any more, such as a bitmap that came after its timeout. */
  discard?: (value: T) => void;
}

export function createRequests<T>(bounds: RequestBounds<T>): Requests<T> {
  let next = 0;
  const waiting = new Map<number, { answer: (value: T) => void; cancel: () => void }>();
  const finish = (id: number, value: T) => {
    const entry = waiting.get(id);
    if (!entry) return;
    waiting.delete(id);
    entry.cancel();
    entry.answer(value);
  };
  return {
    ask(send, settled) {
      const id = ++next;
      let resolve!: (value: T) => void;
      const promise = new Promise<T>((r) => { resolve = r; });
      const cancel = after(bounds.timeout, () => { finish(id, bounds.missing()); bounds.onTimeout?.(); });
      waiting.set(id, { answer: (value) => { resolve(value); settled?.(value); }, cancel });
      try {
        send(id);
      } catch (e) {
        waiting.delete(id);
        cancel();
        throw e;
      }
      return promise;
    },
    settle(id, value) {
      if (waiting.has(id)) finish(id, value);
      else bounds.discard?.(value);
    },
    waits: (id) => waiting.has(id),
    drain() {
      let failed: { error: unknown } | undefined;
      for (const id of [...waiting.keys()]) {
        try {
          finish(id, bounds.missing());
        } catch (error) {
          failed ??= { error };
        }
      }
      if (failed) throw failed.error;
    },
    get size() { return waiting.size; },
  };
}

/** The waits between a replay's events, each cut short when its `signal` aborts. */
import { after } from '@weasel-js/registry';

/** Wait a frame, or until `signal` aborts: a hidden tab runs no frames. */
export function rafTick(signal: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const raf = typeof requestAnimationFrame === 'function';
    const done = () => {
      if (raf) cancelAnimationFrame(handle);
      else clearTimeout(handle);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const handle: number = raf ? requestAnimationFrame(done) : (setTimeout(done, 0) as unknown as number);
    signal?.addEventListener('abort', done);
  });
}

/** Wait `ms`, or until `signal` aborts. */
export function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (ms <= 0 || signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { cancel(); signal?.removeEventListener('abort', done); resolve(); };
    const cancel = after(ms, done);
    signal?.addEventListener('abort', done);
  });
}

/** Wait for `work`, or until `signal` aborts: the host's preparation is a wait like any other. */
export function untilAborted(work: Promise<void> | void, signal: AbortSignal | undefined): Promise<void> {
  if (!signal || work === undefined) return Promise.resolve(work);
  return new Promise((resolve, reject) => {
    const done = () => { signal.removeEventListener('abort', done); resolve(); };
    signal.addEventListener('abort', done);
    work.then(done, (err: unknown) => { signal.removeEventListener('abort', done); reject(err); });
    if (signal.aborted) done();
  });
}

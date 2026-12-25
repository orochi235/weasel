import { unclaim } from './claims';
import type { GraphNodeDef } from './types';

/**
 * Whether one def's source runs, kept in one record that the wrapper holding the def shares with the `Outgoing` entry
 * a replace moves it to, never copied, so whatever a hook does to it is seen by every pass. A start, stop or release
 * asked for while one of the def's own hooks is on the stack is remembered and carried out when that hook returns.
 */
export interface Run {
  readonly def: GraphNodeDef;
  /** `def.start` returned since the last `def.stop`, and the source has not reported that it ended. */
  running: boolean;
  /** The last `def.start` threw, so a start while the graph plays tries it again. */
  failed: boolean;
  /** Released: it never starts again, and is stopped and disposed once no hook of its is on the stack. */
  released: boolean;
  /** The hook of `def` on the stack now. */
  hook: 'start' | 'stop' | null;
  /** What was asked for while `hook` ran, the last request winning, and at what context time. */
  want: { kind: 'start' | 'stop'; when: number } | null;
  /** The release asked for while `hook` ran. */
  release: (() => void) | null;
  /** Counts `def.start` calls, so an `ended` from an earlier start is ignored. */
  token: number;
}

export const createRun = (def: GraphNodeDef): Run => ({
  def, running: false, failed: false, released: false, hook: null, want: null, release: null, token: 0,
});

/** Run `f` on each of `items`, every one tried even past one that throws; then rethrow the first error.
 *  A def's hooks are the caller's code, so one that throws must not strand the rest of a start or teardown. */
export function runEach<T>(items: Iterable<T>, f: (item: T) => void): void {
  let failed: { error: unknown } | null = null;
  for (const item of items) {
    try {
      f(item);
    } catch (error) {
      failed ??= { error };
    }
  }
  if (failed) throw failed.error;
}

const run = (step: () => void): void => step();

/** Run `hook` as `r`'s `kind` hook, then whatever was asked for meanwhile; the first error of the two is rethrown. */
function inHook(r: Run, kind: 'start' | 'stop', hook: () => void): void {
  r.hook = kind;
  runEach([hook, () => {
    r.hook = null;
    settle(r);
  }], run);
}

function settle(r: Run): void {
  const { want, release } = r;
  r.want = null;
  r.release = null;
  if (release) release();
  else if (want?.kind === 'stop') stopRun(r, want.when);
  else if (want?.kind === 'start') startRun(r, want.when);
}

/** Start `r`'s source unless it runs, is released, or has no `start`. A def whose `start` throws is left not running
 *  and marked failed; one that reports `ended` from this start stops running, and an `ended` from an earlier one is
 *  ignored. */
export function startRun(r: Run, when: number): void {
  const { def } = r;
  if (r.released || !def.start) return;
  if (r.hook) {
    r.want = r.hook === 'stop' ? { kind: 'start', when } : null;
    return;
  }
  if (r.running) return;
  r.token += 1;
  const token = r.token;
  let ended = false;
  inHook(r, 'start', () => {
    r.failed = true;
    def.start!(when, () => {
      if (r.token !== token) return;
      ended = true;
      r.running = false;
    });
    r.failed = false;
    if (!ended) r.running = true;
  });
}

/** Stop `r`'s source if it runs, clearing `running` before its `stop` hook is called. */
export function stopRun(r: Run, when: number): void {
  if (r.hook) {
    r.want = r.hook === 'start' ? { kind: 'stop', when } : null;
    return;
  }
  if (!r.running) return;
  r.running = false;
  inHook(r, 'stop', () => r.def.stop?.(when));
}

/** Release `r`: stop it if it runs, then `cut` its faders, dispose it and free its def, every step tried past one that
 *  throws. While one of its hooks is on the stack, all of that waits for the hook to return. */
export function releaseRun(r: Run, when: number, cut: () => void): void {
  if (r.released) return;
  r.released = true;
  const finish = (): void => runEach([() => stopRun(r, when), cut, () => r.def.dispose?.(), () => unclaim(r.def)], run);
  if (r.hook) r.release = finish;
  else finish();
}

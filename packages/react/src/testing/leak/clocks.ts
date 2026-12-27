import { isOpen, stackHere, type Live, type Patch, type Scope } from './records';

/** A timer or frame callback still pending, kept so `flush` can run it now rather than wait out its delay. */
export interface Pending {
  rec: Live;
  run: (time?: number) => void;
  clear: () => void;
}

/** The global `eval` of `scope`, called indirectly so its code runs in the global scope, not this module's. */
const globalEval = (scope: Scope): ((code: string) => unknown) => {
  const own = scope.eval;
  return typeof own === 'function' ? (code) => own.call(undefined, code) : (code) => globalThis.eval.call(undefined, code);
};

export function watchTimer(
  { scope, records, replace }: Patch,
  pending: Map<number, Pending>,
  kind: 'timeout' | 'interval',
  set: 'setTimeout' | 'setInterval',
  clear: 'clearTimeout' | 'clearInterval',
): void {
  const realSet = scope[set] as typeof setTimeout;
  const realClear = scope[clear] as typeof clearTimeout;
  replace(scope, set, ((cb: TimerHandler, ms?: number, ...args: unknown[]) => {
    const rec: Live = { kind, what: `${set}(${ms ?? 0})`, stack: stackHere(), held: () => isOpen(scope) };
    // A test's clock can call back before it hands out the handle, and then nothing is left pending.
    let id: number | undefined;
    let spent = false;
    const fire = () => {
      if (kind === 'timeout') {
        spent = true;
        if (id !== undefined) pending.delete(id);
        records.delete(rec);
      }
      if (typeof cb === 'function') (cb as (...a: unknown[]) => void).apply(scope, args);
      // A string handler runs as script in the global scope, as the timer it stands in for would run it.
      else globalEval(scope)(String(cb));
    };
    const handle = realSet(fire, ms) as unknown as number;
    id = handle;
    if (spent) return handle;
    pending.set(handle, { rec, run: () => fire(), clear: () => realClear(handle) });
    records.add(rec);
    return handle;
  }) as never);
  replace(scope, clear, ((id?: number) => {
    realClear(id);
    const p = id === undefined ? undefined : pending.get(id);
    // One id pool: either clear function stops either kind of timer.
    if (p) {
      pending.delete(id!);
      records.delete(p.rec);
    }
  }) as never);
}

/** What a frame of `scope` that started now would be stamped with. */
export const nowIn = (scope: Scope): number => ((scope.performance as Performance | undefined) ?? performance).now();

export function watchFrames({ scope, records, replace }: Patch, frames: Map<number, Pending>): void {
  const request = scope.requestAnimationFrame;
  if (typeof request !== 'function') return;
  const realRequest = request.bind(scope);
  const realCancel = scope.cancelAnimationFrame.bind(scope);
  replace(scope, 'requestAnimationFrame', (cb: FrameRequestCallback) => {
    const rec: Live = { kind: 'frame', what: 'animation frame', stack: stackHere(), held: () => isOpen(scope) };
    let id: number | undefined;
    let spent = false;
    const run = (time = nowIn(scope)) => {
      spent = true;
      if (id !== undefined) frames.delete(id);
      records.delete(rec);
      cb(time);
    };
    const handle = realRequest(run);
    id = handle;
    if (spent) return handle;
    frames.set(handle, { rec, run, clear: () => realCancel(handle) });
    records.add(rec);
    return handle;
  });
  replace(scope, 'cancelAnimationFrame', (id: number) => {
    realCancel(id);
    const p = frames.get(id);
    if (p) {
      frames.delete(id);
      records.delete(p.rec);
    }
  });
}

/**
 * Runs every pending callback in `map` but an interval's, and says how many ran. One canceled by a callback run
 * before it in the same pass is no longer in `map`, and does not run. Once the window closes, all it has pending is
 * dropped, as the browser does. `time` is what every frame callback of the pass is given.
 */
export function runAll(map: Map<number, Pending>, { scope, records }: Pick<Patch, 'scope' | 'records'>, time?: number): number {
  const due = [...map].filter(([, p]) => p.rec.kind !== 'interval');
  let ran = 0;
  for (const [id, p] of due) {
    if (map.get(id) !== p) continue;
    if (!isOpen(scope)) {
      for (const late of map.values()) {
        late.clear();
        records.delete(late.rec);
      }
      map.clear();
      break;
    }
    p.clear();
    p.run(time);
    ran++;
  }
  return ran;
}

/** The timers and frames one window has pending, by handle: a handle is unique only within its window. */
export interface Clocks {
  scope: Scope;
  pending: Map<number, Pending>;
  frames: Map<number, Pending>;
}

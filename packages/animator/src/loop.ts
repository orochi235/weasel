import type { SupervisorFactory, WatchCompletion } from './supervisor';
import type {
  AnimationHandle,
  Animator,
  LoopFactory,
  LoopOptions,
  TweenLoopOptions,
} from './types';

/**
 * Loop primitive. Repeatedly invokes `factory(i, next)` to produce a child
 * animation. The factory is responsible for wiring its returned handle's
 * `onDone` to call `next` — that's how the loop advances. Pause/resume/
 * setTimeScale reach the current child and each later one; cancel stops the
 * in-flight child and prevents future iterations. Played backward, it starts each pass before
 * the one in flight at that pass's end, and ends at the start of pass 0.
 *
 * A factory that throws cancels the loop and what the pass had started, and the throw goes on: to
 * the caller for pass 0, and to whatever called `next` for a later pass. A pass that leaves without
 * calling `next`, canceled or retired for a throw, cancels the loop on the next frame. `count` is a
 * whole number or `Infinity`, and anything else throws a `RangeError`.
 *
 * The loop is registered with the animator under a supervisor entry, so
 * `animator.cancel(handle)`, `animator.cancelKey(key)`, and
 * `animator.isActive(key)` all work for it.
 */
export function createLoop(
  createSupervisor: SupervisorFactory,
  watchCompletion: WatchCompletion,
  factory: LoopFactory,
  opts: LoopOptions = {},
): AnimationHandle {
  const max = opts.count ?? Infinity;
  if (!(max === Infinity || (Number.isInteger(max) && max >= 0))) {
    throw new RangeError(`animator.loop: count is a whole number of passes or Infinity, not ${max}`);
  }
  let canceled = false;
  let current: AnimationHandle | null = null;

  const supervisor = createSupervisor({ kind: 'loop', cancelKey: opts.cancelKey, label: opts.label });
  supervisor.setOnCancel((o) => {
    // External cancel path (animator.cancel/cancelKey or handle.cancel).
    // Mark canceled so `next` short-circuits; tear down the current child.
    canceled = true;
    current?.cancel(o);
    current = null;
  });

  const applyRate = (paused: boolean, timeScale: number): void => {
    if (!current) return;
    if (paused) current.pause();
    else current.resume();
    current.setTimeScale(timeScale);
  };
  supervisor.setOnRate(applyRate);

  // Started at its end inside a loop run back, it starts its last pass at that pass's end.
  const fromEnd = supervisor.atEnd && max < Infinity;
  /** The pass in flight. */
  let pass = fromEnd ? max : -1;
  let first = true;
  /** Passes started so far. */
  let starts = 0;

  /** A pass that left without calling `next`: canceled, or retired for a throw. */
  let left: AnimationHandle | null = null;
  // Looked at on the next frame, by when a nested loop or stagger, which leaves before its
  // `onDone`, has called `next`. A loop whose pass left without it is canceled.
  const watchPass = (pass: AnimationHandle): void => {
    watchCompletion(pass.id, () => {
      if (pass !== current || canceled) return;
      left = pass;
      supervisor.setOnFrame(() => {
        if (left && left === current && !canceled) supervisor.cancel();
        left = null;
      });
    });
  };

  const next = (): void => {
    if (canceled) return;
    // Played backward, it starts each pass before at its end, and ends at the start of pass 0.
    const back = first ? fromEnd : supervisor.rate() < 0;
    // Its first pass starts as late as the loop did, a late outer item's; later ones on time.
    const late = first ? supervisor.ahead : 0;
    first = false;
    const i = back ? pass - 1 : pass + 1;
    if (i < 0 || i >= max) {
      current = null;
      // Natural completion: deregister the supervisor so isActive() goes
      // false. `canceled` makes a late `next` a no-op.
      canceled = true;
      supervisor.finish();
      opts.onDone?.();
      return;
    }
    pass = i;
    current = null;
    const start = ++starts;
    try {
      // A factory that advanced the loop before returning, or ended it, has already tracked what runs.
      const tracked = (): boolean => start !== starts || canceled;
      const started = supervisor.cancelStartsOnError(() => {
        const handle = supervisor.starting(back, () => factory(i, next), late);
        if (!tracked() && !supervisor.owns(handle)) {
          throw new Error(`animator.loop: pass ${i}'s factory returned another animator's animation; start each pass on the loop's own animator`);
        }
        return handle;
      });
      if (!tracked()) {
        current = started;
        watchPass(started);
      }
    } catch (err) {
      // A pass that cannot start ends the loop: left registered, it would hold `isActive` and the
      // frame loop for good, with no pass in flight to call `next`.
      try { supervisor.cancel(); } catch { /* Preserve the start's error. */ }
      throw err;
    }
    if (supervisor.isPaused() || supervisor.timeScale() !== 1) {
      applyRate(supervisor.isPaused(), supervisor.timeScale());
    }
  };

  next();

  return {
    id: supervisor.id,
    cancel: (o) => supervisor.cancel(o),
    pause: () => supervisor.pause(),
    resume: () => supervisor.resume(),
    setTimeScale: (s) => supervisor.setTimeScale(s),
    timeScale: () => supervisor.timeScale(),
    isPaused: () => supervisor.isPaused(),
  };
}

/**
 * Sugar over `createLoop` for the common case of looping a tween between two
 * values. `direction` controls per-iteration from/to:
 *   - `restart` (default): from→to every iteration
 *   - `reverse`: to→from every iteration
 *   - `alternate`: even iterations from→to, odd iterations to→from
 */
export function createTweenLoop<T>(
  animator: Animator,
  createSupervisor: SupervisorFactory,
  watchCompletion: WatchCompletion,
  opts: TweenLoopOptions<T>,
): AnimationHandle {
  const direction = opts.direction ?? 'restart';
  return createLoop(
    (o) => createSupervisor({ ...o, kind: 'tweenLoop' }),
    watchCompletion,
    (i, next) => {
      const flipped = direction === 'reverse' || (direction === 'alternate' && i % 2 === 1);
      const from = flipped ? opts.to : opts.from;
      const to = flipped ? opts.from : opts.to;
      return animator.tween({
        from,
        to,
        ms: opts.ms,
        easing: opts.easing,
        interpolate: opts.interpolate,
        onTick: opts.onTick,
        onDone: next,
      });
    },
    { count: opts.count, onDone: opts.onDone, cancelKey: opts.cancelKey, label: opts.label },
  );
}

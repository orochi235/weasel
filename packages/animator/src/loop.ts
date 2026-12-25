import type { Supervisor, SupervisorFactory, WatchCompletion } from './supervisor';
import type {
  AnimationHandle,
  Animator,
  CancelOptions,
  LoopFactory,
  LoopOptions,
  TweenLoopOptions,
} from './types';

/** One pass of a loop: whether its `next` has acted. */
interface Pass {
  advanced: boolean;
}

/** Throws for what pass `i`'s factory returned where the loop could never wait on it: another
 *  animator's animation, the loop itself, or a loop whose passes lead back to it. */
function refuseUnwaitable(supervisor: Supervisor, i: number, handle: AnimationHandle): void {
  if (!supervisor.owns(handle)) {
    throw new Error(`animator.loop: pass ${i}'s factory returned another animator's animation; start each pass on the loop's own animator`);
  }
  if (supervisor.loopsBack(handle)) {
    throw new Error(`animator.loop: pass ${i}'s factory returned the loop itself, or a loop whose passes lead back to it; neither could ever advance`);
  }
}

/** Cancels the loop when `pass` leaves without calling `next`: canceled, or retired for a throw.
 *  Looked at on the next frame, by when a nested loop or stagger, which leaves before its
 *  `onDone`, has called it. `inFlight` answers whether `pass` is still the loop's pass in flight. */
function watchLeaving(
  supervisor: Supervisor, watchCompletion: WatchCompletion, pass: AnimationHandle, inFlight: () => boolean,
): void {
  watchCompletion(pass.id, () => {
    if (!inFlight()) return;
    supervisor.setOnFrame(() => {
      if (inFlight()) supervisor.cancel();
    });
  });
}

/**
 * Loop primitive. Repeatedly invokes `factory(i, next)` to produce a child
 * animation. The factory is responsible for wiring its returned handle's
 * `onDone` to call `next` — that's how the loop advances. Pause/resume/
 * setTimeScale reach the current child and each later one; cancel stops the
 * in-flight child and prevents future iterations; one that comes while a pass is starting cancels what
 * that pass's factory returns, with the same options. Each pass's `next` acts once, and only while that
 * pass is the latest started. Played backward, it starts each pass before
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
  /** The options an outside cancel gave, for a pass whose start that cancel came during. */
  let canceledWith: CancelOptions | null = null;
  let current: AnimationHandle | null = null;

  const supervisor = createSupervisor({ kind: 'loop', cancelKey: opts.cancelKey, label: opts.label });
  supervisor.setOnCancel((o) => {
    // External cancel path (animator.cancel/cancelKey or handle.cancel).
    // Mark canceled so `next` short-circuits; tear down the current child.
    canceled = true;
    canceledWith = o;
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
  /** The index of the pass in flight. */
  let index = fromEnd ? max : -1;
  let first = true;
  /** The latest pass started: its `next` is the only one that acts, and only once. A pass is
   *  told apart by its start, not its index, since a loop played backward visits an index again. */
  let latest: Pass | null = null;

  const watchPass = (pass: AnimationHandle): void => {
    watchLeaving(supervisor, watchCompletion, pass, () => pass === current && !canceled);
  };

  const advance = (): void => {
    if (canceled) return;
    // Played backward, it starts each pass before at its end, and ends at the start of pass 0.
    const back = first ? fromEnd : supervisor.rate() < 0;
    // Its first pass starts as late as the loop did, a late outer item's; later ones on time.
    const late = first ? supervisor.ahead : 0;
    first = false;
    const i = back ? index - 1 : index + 1;
    current = null;
    supervisor.passes(null);
    if (i < 0 || i >= max) {
      // Natural completion: deregister the supervisor so isActive() goes
      // false. `canceled` makes a late `next` a no-op.
      canceled = true;
      supervisor.finish();
      opts.onDone?.();
      return;
    }
    index = i;
    const pass: Pass = { advanced: false };
    latest = pass;
    const next = (): void => {
      if (pass !== latest || pass.advanced) return;
      pass.advanced = true;
      advance();
    };
    try {
      const started = supervisor.cancelStartsOnError(() => {
        const handle = supervisor.starting(back, () => factory(i, next), late);
        // A factory that advanced the loop before returning, or ended it, has already tracked what runs.
        if (pass.advanced) return handle;
        // Canceled while the pass was starting: what it started goes with the loop.
        if (canceled) {
          handle.cancel(canceledWith ?? undefined);
          return handle;
        }
        refuseUnwaitable(supervisor, i, handle);
        return handle;
      });
      if (!pass.advanced && !canceled) {
        current = started;
        supervisor.passes(started);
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

  advance();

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

import type { ElementAnimation, ElementBinding } from '../../elementTarget';
import { discards, type TargetState } from '../../target';
import type { AnimationHandle } from '../../types';
import type { ActiveAnimation, AnimationSeed } from '../context';
import type { Handoffs, Placed } from './handoffs';
import { keptSamples, sampleTimes, type Motion } from './motion';

/** At most this many keyframes a run: a long one is sampled more coarsely. */
const MOST_KEYFRAMES = 600;

/** What a run does as it ends, is canceled, or is taken back, which differs by kind. */
export interface RunEnds {
  /** Where it commits on ending at its end; null where its destination is committed already. */
  endCommit(motion: Motion): number[] | null;
  /** Starts the rest of the run on the main thread from `local` ms into `motion`, playing
   *  backward when `backward`. `onDone` ends this run. */
  takeBack(motion: Motion, local: number, backward: boolean, onDone: () => void): AnimationHandle;
  onDone?: () => void;
}

/** A run handed to the compositor: its motion, the browser animation showing it, and the
 *  main-thread animation that carries on from it once it is taken back. */
export interface Run {
  readonly motion: Motion;
  /** ms into its motion its own clock stands. */
  local(): number;
  /** The animation carrying on from it on the main thread, once taken back. */
  readonly child: AnimationHandle | null;
  /** It has let go of its target: ended, canceled, or taken back. */
  readonly gone: boolean;
  /** Starts its motion over as `motion` from where its clock stands. */
  replace(motion: Motion): void;
}

function animate(binding: ElementBinding, s: TargetState, motion: Motion): ElementAnimation {
  const ms = Math.max(motion.ms, 1);
  const times = sampleTimes(ms, binding.sampleRate, MOST_KEYFRAMES);
  const rows = times.map((t) => motion.at(t));
  const frames = keptSamples(times, rows).map((k) => ({ ...binding.style(s.axes.from(rows[k]!)), offset: times[k]! / ms }));
  return binding.element.animate(frames, { duration: ms, fill: 'both', easing: 'linear' });
}

/** Puts `next` in `old`'s place among the runs kept on the animator's clock, and cancels `old`. */
function swap(hs: Handoffs, old: Placed, next: Placed): void {
  old.animation.cancel();
  hs.remove(old);
  hs.add(next);
  hs.place(next);
}

/** Whether run `a` plays backward: from its time scale, which keeps its sign while it is paused. */
function backwardOf(table: Handoffs['host']['table'], a: ActiveAnimation | undefined): boolean {
  return a ? a.timeScale * table.direction() < 0 : false;
}

/** Starts the main-thread continuation of run `id`, `a` on the table, from `local` ms into
 *  `motion` at the pace `a` held. The run ends with it, whichever way it leaves: `completed` where
 *  it finishes, unless `canceling()` says the run's own cancel is what ends it. */
function carryOn(
  hs: Handoffs, id: number, a: ActiveAnimation | undefined, motion: Motion, local: number, ends: RunEnds,
  canceling: () => boolean, completed: () => void,
): AnimationHandle {
  const { ctx, table } = hs.host;
  const backward = backwardOf(table, a);
  let child: AnimationHandle;
  try {
    child = ends.takeBack(motion, local, backward, () => { if (ctx.has(id)) completed(); });
  } catch (error) {
    // The run has let go already: with nothing carrying it on, it leaves the table.
    table.retire(id);
    throw error;
  }
  if (a?.paused) child.pause();
  if (a && a.timeScale !== 1) child.setTimeScale(a.timeScale);
  ctx.sleep(id, Infinity);
  table.watchCompletion(child.id, () => { if (!canceling()) table.retire(id); });
  return child;
}

/**
 * Hands `motion` on `s` to the compositor as the animation `seed` registers, and fills in the
 * seed's tick, cancel, and rate hooks. The caller registers the seed, then calls `start` with
 * the handle.
 */
export function launch(
  hs: Handoffs, s: TargetState, binding: ElementBinding, first: Motion, seed: AnimationSeed, ends: RunEnds,
): Run & { start(): void } {
  const { ctx, table } = hs.host;
  const { id } = seed;
  let motion = first;
  let placed: Placed = { id, animation: animate(binding, s, motion), offset: 0 };
  let child: AnimationHandle | null = null;
  let gone = false;
  /** Its own cancel is under way, which cancels its continuation in turn. */
  let canceling = false;
  /** The browser animation reached its end, or its start played backward. */
  let finished = false;
  /** It ended on its own, or its continuation did: `onDone` runs as it leaves the table. */
  let done = false;
  /** Asks for the frame that ends the run once the browser animation has: the run asks for no
   *  frames until then. Its own clock decides whether it has ended, since the browser's counts
   *  time the animator's does not, such as time hidden. */
  const onFinish = (animation: ElementAnimation): void => {
    animation.onfinish = () => {
      if (gone || animation !== placed.animation) return;
      finished = true;
      ctx.sleep(id, 0);
      ctx.wake();
    };
  };
  onFinish(placed.animation);

  const entry = () => table.animations.get(id);
  const local = (): number => {
    const a = entry();
    return Math.min(motion.ms, Math.max(0, (a ? table.clockOf(a) : 0) - placed.offset));
  };
  /** Lets go of the target and the browser animation, showing `value` inline first. */
  const letGo = (value: readonly number[] | null): void => {
    if (gone) return;
    gone = true;
    try {
      if (value) binding.write(s.axes.from(value));
    } finally {
      // Gone from here, so no later teardown comes back for the rest: a style that throws skips none of it.
      placed.animation.cancel();
      hs.remove(placed);
      if (s.handoff === handoff) s.handoff = null;
      const a = entry();
      if (a) a.compositor = false;
    }
  };
  /** Commits `value`, then lets go showing `shown()`, even past a setter that throws. */
  const commitAndLetGo = (value: readonly number[] | null, shown: () => readonly number[]): void => {
    try {
      if (value && !discards(s as never)) s.set(s.axes.from(value));
    } finally {
      letGo(shown());
    }
  };
  const end = (atStart: boolean): true => {
    const at = atStart ? motion.at(0) : ends.endCommit(motion);
    commitAndLetGo(at, () => at ?? s.axes.to(s.get()));
    done = true;
    return true;
  };
  const release = (): void => {
    if (gone) return;
    const [a, at] = [entry(), local()];
    // Going forward the continuation commits where the run stands, which shows it; going backward
    // the committed value stays the destination, so where the run stands is shown inline.
    letGo(backwardOf(table, a) ? motion.at(at) : null);
    child = carryOn(hs, id, a, motion, at, ends, () => canceling, () => {
      done = true;
      ctx.finish(id);
    });
  };
  const handoff = {
    read: () => motion.at(local()),
    velocity: (key: string) => (key === seed.cancelKey ? motion.velocity(local()) : null),
    release,
    stop: () => { table.retire(id); },
    owner: ctx.targets.token,
  };

  seed.compositor = true;
  seed.idle = true;
  seed.due = motion.ms;
  seed.tick = (nowMs, scale) => {
    // Ahead of `child`, which leaves on the tripwire without ending this run.
    if (ctx.tripwire()) { if (!child) letGo(motion.at(local())); return true; }
    if (child) return false;
    const at = nowMs - placed.offset;
    if (scale < 0 && at <= 0) return end(true);
    if (scale > 0 && at >= motion.ms) {
      if (motion.rests) return end(false);
      // Still moving where its sampling stopped: the main thread carries it on from there.
      release();
      return false;
    }
    // The browser ended ahead of the animator's clock: placed back, it finishes again.
    if (finished) { finished = false; hs.place(placed); ctx.sleep(id, motion.ms - at); }
    return false;
  };
  seed.onFinish = () => { if (done) ends.onDone?.(); };
  seed.onCancel = (commit = true) => {
    canceling = true;
    if (child) { child.cancel({ commit }); return; }
    if (gone) return;
    const value = motion.at(local());
    commitAndLetGo(commit ? value : null, () => (discards(s as never) || !commit ? s.axes.to(s.get()) : value));
  };
  // Once taken back, its continuation holds its key and answers for both.
  seed.stopsAt = (at) => (gone ? at : motion.at(local()));
  seed.onRate = (paused, timeScale) => {
    if (child) {
      if (paused) child.pause(); else child.resume();
      child.setTimeScale(timeScale);
    } else if (!gone) hs.place(placed);
  };
  s.handoff = handoff;

  return {
    get motion() { return motion; },
    local,
    get child() { return child; }, get gone() { return gone; },
    start() { hs.add(placed); hs.place(placed); },
    replace(next) {
      if (gone) return;
      const a = entry();
      const offset = a ? table.clockOf(a) : 0;
      const old = placed;
      const animation = animate(binding, s, next);
      motion = next;
      placed = { id, animation, offset };
      finished = false;
      onFinish(placed.animation);
      swap(hs, old, placed);
      ctx.sleep(id, motion.ms);
    },
  };
}

import { discards, stateOf, type Behind, type TargetState } from '../target';
import type { AnimationKind, PhysicsHandle, TargetPhysicsOptions } from '../types';
import type { AnimationContext, AnimationSeed } from './context';
import { axesFor, comeOut, commitOffset, startAttached, standingAxes, leaveTarget, goBehind, setBeside, stoppedAt, takeUp } from './offsets';
import { applyOffset, composeOffsets, composeVelocities, isZeroOffset, offsetBetween, offsetVelocity, restOffset, rotationBlocks, scaleOffsetBy, zeroOffset } from './offsetMath';
import { lengthOf, resolveSpringConstants } from './physicsAnimation';
import { createSpringVoices, type SpringVoices, type SpringVoicesOptions } from './springVoices';
import { showingOfMove, velocityFor } from './carried';
import { createSteering } from './steering';

const any = (a: readonly number[]): boolean => a.some((x) => x !== 0);

/** The spring's constants, refused where blits' closed forms cannot solve them. */
export function constantsFor(o: Parameters<typeof resolveSpringConstants>[0], kind: AnimationKind, toward: boolean) {
  const c = resolveSpringConstants(o);
  if (!(c.damping > 0) || !(c.mass > 0) || (toward && !(c.stiffness > 0)) || !Number.isFinite(c.mass + c.damping + c.stiffness)) {
    throw new Error(`${kind}: an animation on a target needs positive damping and mass, and stiffness to reach \`to\`, each finite`);
  }
  return c;
}

type Along = readonly number[];

/** When a spring or a coast can next have landed, from blits. Until then its tick reads no voice:
 *  one with no `onTick` is not ticked, and one with is only shows its value. */
function restWaits(
  ctx: AnimationContext, id: number, quiet: boolean, voices: () => SpringVoices, land: () => void,
) {
  /** On its own clock, the soonest it can have landed; 0 asks the next tick to read it. */
  let from = 0;
  /** Takes back the check a write queued for after the frame; null where none waits. */
  let queued: (() => void) | null = null;
  /** One that never lands is ticked every frame: a sleep of Infinity would leave it unticked
   *  played backward too, where it ends at its start. */
  const sleep = (ms: number): void => { if (ms < Infinity) ctx.sleep(id, ms); };
  /** Once a frame has read a write: lands it if that frame landed it, or waits again. Paused,
   *  it leaves that to its own tick, which runs once it plays again. */
  const check = (): void => {
    queued = null;
    if (!ctx.has(id)) return;
    if (ctx.paused(id)) sleep(0);
    else if (voices().landed()) land();
    else sleep(voices().landsIn());
  };
  return {
    /** Whether a tick at `nowMs` can tell nothing yet. Played backward, every tick reads. */
    early: (nowMs: number, scale: number): boolean => scale >= 0 && nowMs < from,
    /** Waits until it can have landed. Answers false, as the tick of one still moving does. */
    again(nowMs: number, scale: number): false {
      const left = voices().landsIn();
      if (quiet) sleep(left);
      else from = scale > 0 ? nowMs + left : 0;
      return false;
    },
    /** A write has moved it. One with no `onTick` waits on, unticked, until a frame has read the
     *  move, then checks once however many writes came in between. */
    moved(): void {
      from = 0;
      if (quiet && !queued) queued = ctx.afterFrame(check);
    },
    /** It has left: a check still queued goes with it. */
    drop(): void {
      queued?.();
      queued = null;
    },
  };
}

/** The voices a spring or a coast starts with: `move` behind the target's holds, all of its
 *  voice the move, and the rest of `start`, with `velocity`, on top. The rest is cued first: with
 *  `replaces` it takes over the key's voices on the target, the move not among them. */
function startVoices(
  ctx: AnimationContext, s: TargetState, o: Omit<SpringVoicesOptions, 'behind' | 'moveAtStart'>,
  move: Along, start: Along, velocity: Along, coast: boolean, replaces: string | undefined,
): { voices: SpringVoices; behind: Behind } {
  const behind = goBehind(s, {
    own: () => voices.moved(), left: () => voices.moved(), leaving: () => voices.leaving(), share: new Array<number>(move.length).fill(1), tag: o.tag,
  });
  const top = restOffset(s.axes, start, move);
  const moves = !isZeroOffset(s.axes, move);
  const voices = createSpringVoices(ctx.codec, s, { ...o, behind, moveAtStart: moves });
  if (replaces !== undefined || !moves || !isZeroOffset(s.axes, top) || any(velocity)) voices.rest(top, velocity, coast, replaces);
  if (moves) voices.move(move);
  return { voices, behind };
}

/** Commits `to` on `s`, where there is one, and starts the voices by `begin` from the offset at
 *  its start and the move its destination makes in the committed value, both taken from the
 *  destination as `s` stored it, which its setter may have rounded. */
function place<R>(
  ctx: AnimationContext, s: TargetState, id: number, to: unknown, given: number[] | null,
  begin: (start: number[], move: number[], base: number[], from: number[]) => R,
): R & { dest: number[] | null } {
  const ax = s.axes;
  return startAttached(ctx, s, id, to, (before, dest) => {
    const committed = standingAxes(ax, before);
    const start = offsetBetween(ax, given ?? committed, dest ?? committed);
    const move = dest ? offsetBetween(ax, before.committed, dest) : zeroOffset(ax);
    return { ...begin(start, move, dest ?? committed, given ?? committed), dest };
  });
}

/** Folds into the move the share of it a released hold kept, so a later destination's shift
 *  shows whole rather than at that share. */
function unkeep(s: TargetState, voices: SpringVoices, behind: Behind): void {
  voices.scaleMove(behind.kept!);
  behind.kept = null;
  behind.move?.kept(new Array<number>(s.axes.count).fill(1));
  s.dimmed = s.behind.some((b) => b.kept !== null);
}

/** Interrupts what holds `key` for `seed`. Without a `velocity` of its own the call's rest takes the
 *  key's voices on `s` over through blits' `replaces`, and `carried` is what that cannot reach,
 *  read ahead of the interrupt, which takes it off the target; `starts` is the whole velocity it
 *  starts with, those voices' included. */
function claimKey(
  ctx: AnimationContext, s: TargetState, key: string, seed: AnimationSeed, velocity: number[] | null,
): { replaces: string | undefined; carried: number[] | null; starts: number[] | null } {
  const replaces = velocity == null ? key : undefined;
  const carried = replaces === undefined ? velocity : velocityFor(ctx.codec, s, key, false);
  const starts = replaces === undefined ? velocity : velocityFor(ctx.codec, s, key, true);
  ctx.interrupt(key, seed);
  return { replaces, carried, starts };
}

/** The committed basis stays available to a cancel that runs inside the setter. */
function steerCommit<T>(s: TargetState<T>, live: () => boolean) {
  const ax = s.axes;
  let pending: number[] | null = null;
  return {
    cancelShift(): number[] | null {
      return pending && offsetBetween(ax, pending, ax.to(s.get()));
    },
    write(value: T, before: number[], reconcile: (stored: number[], shift: number[]) => void): void {
      const outer = pending;
      pending = before;
      let failure: { error: unknown } | undefined;
      try {
        s.set(value);
      } catch (error) {
        failure = { error };
      } finally {
        pending = outer;
      }
      try {
        if (!live()) return;
        const stored = ax.to(s.get());
        const shift = offsetBetween(ax, before, stored);
        if (!failure || !isZeroOffset(ax, shift)) reconcile(stored, shift);
      } finally {
        if (failure) throw failure.error;
      }
    },
  };
}

/** The part of the move a setter left on screen follows the rest into the coast. */
function coastResidual(
  s: TargetState, behind: Behind, top: Along, kept: Along, shift: Along, velocity: Along,
): { value: number[]; velocity: number[] } {
  const ax = s.axes;
  const visible = scaleOffsetBy(ax, composeOffsets(ax, kept, shift), showingOfMove(s, behind, false));
  return {
    value: composeOffsets(ax, top, visible),
    velocity: composeVelocities(ax, top, velocity, visible, new Array<number>(ax.count).fill(0)),
  };
}

/** A call whose interrupt ran already, by `id`, and the velocity it read ahead of it. */
export interface Interrupted {
  id: number;
  velocity: number[] | null;
}

/**
 * A spring or a coast on a target. A spring commits its destination as it starts and its voices
 * are what is left to travel. A coast has no destination: its voice is how far it has gone, which
 * it commits when it stops.
 */
export function startOffsetPhysics<T>(
  ctx: AnimationContext,
  o: TargetPhysicsOptions<T>,
  kind: AnimationKind, interrupted?: Interrupted,
): PhysicsHandle<T> {
  const s = stateOf(o.target);
  const ax = s.axes;
  const dest = o.to == null ? null : axesFor(ax, o.to, 'to');
  const constants = constantsFor(o, kind, dest != null);
  const given = o.from === undefined ? null : axesFor(ax, o.from, 'from');
  const velocity = o.velocity === undefined ? interrupted?.velocity ?? null : axesFor(ax, o.velocity, 'velocity');
  const restThreshold = o.restThreshold ?? 0.01;

  const id = interrupted?.id ?? ctx.nextId();
  const interrupts = o.interrupt !== false;
  const seed = {
    id, kind, cancelKey: o.cancelKey, label: o.label, target: s, keepExisting: !interrupts, targetOnly: o.interrupt === 'target',
  } as AnimationSeed;
  ctx.targets.check(s as never);
  const { replaces, carried, starts } = !interrupted && o.cancelKey != null && interrupts
    ? claimKey(ctx, s as never, o.cancelKey, seed, velocity) : { replaces: undefined, carried: velocity, starts: velocity };
  s.handoff?.release();
  const placed = place(ctx, s as never, id, o.to ?? null, given, (start, move, base, from) => startVoices(
    ctx, s as never, { id, nextId: ctx.nextId, ...constants, threshold: restThreshold, tag: o.cancelKey },
    move, start, carried == null ? new Array<number>(ax.count).fill(0)
      : o.velocity === undefined ? carried : offsetVelocity(ax, applyOffset(ax, base, move), carried, {
        given: from, shown: applyOffset(ax, base, start),
      }),
    o.to == null, replaces,
  ));
  return runOffsetPhysics(ctx, o, seed, constants, restThreshold, starts, placed);
}

function runOffsetPhysics<T>(
  ctx: AnimationContext, o: TargetPhysicsOptions<T>, seed: AnimationSeed,
  constants: ReturnType<typeof constantsFor>, restThreshold: number, starts: number[] | null,
  placed: { dest: number[] | null; voices: SpringVoices; behind: Behind },
): PhysicsHandle<T> {
  const s = stateOf(o.target);
  const ax = s.axes;
  const { id, kind } = seed;
  let dest = placed.dest;
  const waits = restWaits(ctx, id, !o.onTick, () => voices, () => {
    // A setter that throws as it commits still takes it off the table, as it does from a tick.
    try { finish(); } finally { ctx.finish(id); }
  });
  const { voices, behind } = placed;

  let left = false;
  const commit = steerCommit(s, () => !left);
  const leave = (save: boolean): void => {
    if (left) return;
    left = true;
    waits.drop();
    const moved = voices.moved();
    const shown = comeOut(s, behind, moved);
    leaveTarget(ctx, s as never, save ? () => {
      const shift = commit.cancelShift();
      commitOffset(s, voices.own().value, moved, shift ? composeOffsets(ax, shown, shift) : shown);
    } : null, () => voices.stop());
  };
  /** It ended on its own: the frame, or whatever takes it off the table, runs its `onDone` then. */
  let done = false;
  /** A coast commits where it stopped, and so does one played back to its start; a spring
   *  drops what is left under the threshold. */
  const finish = (commit = dest == null): true => {
    leave(commit);
    done = true;
    return true;
  };
  /** What it shows, for `onTick`. */
  const shows = (own: readonly number[]): T => ax.from(applyOffset(ax, dest ?? takeUp(s), own));

  /** A coast too slow to move, which ends on its first tick rather than emit one and wait a frame. */
  let still = dest == null && rotationBlocks(ax) === null && lengthOf(starts ?? []) < restThreshold;
  const steering = createSteering();
  const accepted = (): void => {
    still = false;
    steering.accepted();
    waits.moved();
  };
  if (!o.onTick) seed.due = 0;
  seed.onCancel = (commit = true) => leave(commit);
  seed.onFinish = () => { if (done) o.onDone?.(); };
  seed.stopsAt = (at) => (left ? at : stoppedAt(s as never, at, behind, voices.own().value, voices.moved()));
  seed.tick = (nowMs, scale) => {
    if (ctx.tripwire()) { leave(true); return true; }
    if (scale < 0 && (nowMs <= 0 || voices.rewound())) {
      const redirected = steering.during(() => o.onTick?.(shows(voices.own().value)));
      if (!ctx.has(id)) return true;
      return redirected ? false : finish(true);
    }
    if (still) return finish();
    still = false;
    const early = waits.early(nowMs, scale);
    const landing = !early && voices.landed();
    // One value a frame: the frame it lands on hands over its destination.
    const redirected = o.onTick && steering.during(() => o.onTick!(landing && dest ? ax.from(dest) : shows(voices.own().value)));
    if (!ctx.has(id)) return true;
    if (redirected || early) return false;
    if (!landing) return waits.again(nowMs, scale);
    return finish();
  };
  const goCoast = (before: number[], own: readonly number[]): void => {
    const moved = voices.moved();
    const kept = behind.kept ? scaleOffsetBy(ax, moved, behind.kept) : moved;
    const velocity = voices.velocityShowing(showingOfMove(s as never, behind));
    const coast = (_stored: number[], shift: number[]): void => {
      const top = restOffset(ax, own, moved);
      const rest = coastResidual(s as never, behind, top, kept, shift, velocity);
      dest = null;
      voices.rest(rest.value, rest.velocity, true);
      voices.settleMove();
      accepted();
    };
    if (discards(s as never)) coast(before, zeroOffset(ax));
    else commit.write(ax.from(applyOffset(ax, before, kept)), before, coast);
  };
  const setTarget = (next: T | null): void => {
    // Let go to coast where it coasts already, nothing changes: it has not been steered.
    if (left || (next == null && dest == null)) return;
    const own = voices.own();
    const before = ax.to(s.get());
    if (next == null) {
      goCoast(before, own.value);
      return;
    }
    axesFor(ax, next, 'setTarget');
    if (!(constants.stiffness > 0)) throw new Error(`${kind}: setTarget needs a positive stiffness`);
    const beside = s.beside;
    commit.write(next, before, (stored, shift) => {
      if (beside) setBeside(s as never, null);
      if (dest == null) voices.rest(own.value, own.velocity, false);
      dest = stored;
      if (behind.kept) unkeep(s as never, voices, behind);
      voices.move(shift);
      if (beside) voices.lift(beside);
      accepted();
      ctx.targets.showNow(s as never);
    });
  };
  const base = ctx.register(seed);

  return {
    ...base,
    setTarget,
    setVelocity(v) {
      if (left) return;
      const velocity = axesFor(ax, v, 'setVelocity');
      voices.push(offsetVelocity(ax, dest ?? takeUp(s), velocity));
      accepted();
    },
  };
}

import { allFinite } from './axes';
import type { AnimationContext, Standing } from './context';
import type { Reader } from './lanes';
import {
  applyOffset, bumpOffset, isUnit, rotationBlocks, composeOffsets, isZeroOffset, restOffset, scaleOffsetBy, wholeOffset, zeroOffset,
} from './offsetMath';
import { discards, type Behind, type TargetAxes, type TargetState } from '../target';

/** `value` as the target's axes, refused where it is not the target's shape or not finite. */
export function axesFor<T>(axes: TargetAxes<T>, value: T, what: string): number[] {
  const a = requireShape(axes, axes.to(value), what);
  // A velocity's rotation is a rate of change, not a rotation, so only values are held to unit length.
  if (what !== 'velocity' && what !== 'setVelocity') {
    for (const at of rotationBlocks(axes) ?? []) {
      if (!isUnit(a, at)) throw new Error(`animator: \`${what}\` has a rotation at axis ${at} that is not a unit quaternion`);
    }
  }
  return a;
}

/** `a`, refused where it does not hold the target's count of axes, each finite. */
function requireShape(axes: TargetAxes<unknown>, a: number[], what: string): number[] {
  if (a.length !== axes.count || !allFinite(a)) {
    throw new Error(`animator: \`${what}\` is not the target's shape, in finite numbers`);
  }
  return a;
}

/** Two velocities, or any two arrays of plain numbers, added axis by axis. An offset goes
 *  through `offsetMath` instead. */
export const plus = (a: readonly number[], b: readonly number[]): number[] => a.map((x, i) => x + b[i]!);

/** Counts `delta` into what `s` shows until the next frame reads its voices again. */
export function bump(s: TargetState, delta: readonly number[], sign: 1 | -1): void {
  bumpOffset(s.axes, s.adjust, delta, 0, sign);
  stale(s);
  s.row?.table.mark(s.row.index);
}

/** Counts `delta` into what `b`, an animation with a destination on `s`, shows until the next
 *  frame reads its voices again. */
export function bumpBehind(s: TargetState, b: Behind, delta: readonly number[], sign: 1 | -1): void {
  bumpOffset(s.axes, (b.adjust ??= zeroOffset(s.axes)), delta, 0, sign);
  stale(s);
  s.row?.table.mark(s.row.index);
}

/** Points `holder`, `s` or one of its `behind`, at `slot`, its voices' subject now. One whose
 *  last voice left since the frame is still in what it shows until the next, so that goes into
 *  its `adjust`; and a holder taking up a slot that voices an interrupt stopped still reach, until
 *  the claimant registers, takes their last reading out of what it shows. */
export function seat(s: TargetState, holder: { slot: Reader | null; adjust: number[] | null }, slot: Reader): void {
  const was = holder.slot;
  const count = (from: Reader, sign: 1 | -1): void => {
    bumpOffset(s.axes, (holder.adjust ??= zeroOffset(s.axes)), from.cols, from.at, sign);
    stale(s);
  };
  if (was && was !== slot && was.refs === 0) count(was, 1);
  else if (!was && slot.refs > 1) count(slot, -1);
  holder.slot = slot;
}

/** Says what waits beside `s`'s holds. */
export function setBeside(s: TargetState, beside: number[] | null): void {
  s.beside = beside;
  s.row?.table.beside(s.row.index, beside);
}

function stale(s: TargetState): void {
  if (s.stale || !s.owner) return;
  s.stale = true;
  s.owner.adjusted(s);
}

/** Adds `delta` into the committed value. */
export function absorb<T>(s: TargetState<T>, delta: readonly number[]): void {
  if (discards(s as never)) return;
  writeOffset(s, delta);
}

function writeOffset<T>(s: TargetState<T>, delta: readonly number[]): void {
  s.set(s.axes.from(applyOffset(s.axes, s.axes.to(s.get()), delta)));
}

/** Puts an animation with a destination on `s`. */
export function goBehind<T>(
  s: TargetState<T>,
  { own, left, leaving, share, tag }: Pick<Behind, 'own' | 'left' | 'leaving' | 'share' | 'tag'>,
): Behind {
  const b: Behind = {
    own, left, leaving, share, tag, kept: null, slot: null, adjust: null,
    move: s.row ? s.row.table.move(s.row.index, share) : null,
  };
  s.behind.push(b);
  return b;
}

/** Where an animation with a destination runs its voices, and counts what they add between
 *  frames: on a subject of its own for a table's row, which the table's pass shows apart, and
 *  among its target's for any other. */
export const runsOn = (s: TargetState, b: Behind): TargetState | Behind => (b.move ? b : s);

/** Counts `delta` into what the voices of `b`, an animation with a destination on `s`, show
 *  until the next frame reads them. */
export function bumpOn(s: TargetState, b: Behind, delta: readonly number[], sign: 1 | -1): void {
  if (b.move) bumpBehind(s, b, delta, sign);
  else bump(s, delta, sign);
}

/** Takes `b` out from behind `s`'s holds, and answers how much of `left` was still to show. */
export function comeOut<T>(s: TargetState<T>, b: Behind, left: readonly number[]): number[] {
  const at = s.behind.indexOf(b);
  if (at >= 0) s.behind.splice(at, 1);
  b.move?.leave();
  if (b.kept) {
    s.dimmed = false;
    for (const other of s.behind) if (other.kept) s.dimmed = true;
  }
  return b.kept ? scaleOffsetBy(s.axes, left, b.kept) : left.slice();
}

function landingOffsets(
  s: TargetState, own: readonly number[], left: readonly number[], shown: readonly number[],
): { committed: readonly number[] | null; beside: number[] | null } {
  if (discards(s)) return { committed: null, beside: null };
  const ax = s.axes;
  const top = restOffset(ax, own, left);
  if (s.held === 0) return { committed: wholeOffset(ax, top, shown), beside: null };
  return { committed: isZeroOffset(ax, shown) ? null : shown, beside: isZeroOffset(ax, top) ? null : top };
}

function besideWith(ax: TargetAxes<unknown>, beside: readonly number[] | null, delta: number[]): number[] {
  return beside ? composeOffsets(ax, delta, beside) : delta;
}

/** Where `s`, standing at `at`, stands once an animation behind its holds stops. */
export function stoppedAt(s: TargetState, at: Standing, b: Behind, own: readonly number[], left: readonly number[]): Standing {
  const ax = s.axes;
  const shown = b.kept ? scaleOffsetBy(ax, left, b.kept) : left;
  const landing = landingOffsets(s, own, left, shown);
  return {
    committed: landing.committed ? applyOffset(ax, at.committed, landing.committed) : at.committed,
    beside: landing.beside ? besideWith(ax, at.beside, landing.beside) : at.beside,
  };
}

/** Commits an animation where it stopped, leaving any covered travel beside the holds. */
export function commitOffset<T>(s: TargetState<T>, own: readonly number[], left: readonly number[], shown: readonly number[]): void {
  const landing = landingOffsets(s as TargetState, own, left, shown);
  if (landing.committed) writeOffset(s, landing.committed);
  if (landing.beside) setBeside(s as TargetState, besideWith(s.axes, s.beside, landing.beside));
  if (landing.beside || (landing.committed && s.held === 0)) s.row?.table.mark(s.row.index);
}

/** The committed value's axes as an animation about to commit a destination finds them: with
 *  what waits beside it, which a new destination replaces. */
export const takeUp = <T>(s: TargetState<T>): number[] => standingAxes(s.axes, standingOf(s));

/** Where `s` stands: its committed value's axes, and what waits beside its holds. */
export const standingOf = <T>(s: TargetState<T>): Standing => ({ committed: s.axes.to(s.get()), beside: s.beside });

/** The axes `at` comes to, as {@link takeUp} answers them. */
export const standingAxes = (axes: TargetAxes<unknown>, at: Standing): number[] =>
  (at.beside ? applyOffset(axes, at.committed, at.beside) : at.committed);

/** Owns the attachment until startup has a complete set of voices to register. */
export function startAttached<T, R>(
  ctx: AnimationContext, s: TargetState<T>, id: number, to: T | null,
  start: (before: Standing, dest: number[] | null) => R,
): R {
  const previous = s.get();
  const before = { committed: s.axes.to(previous), beside: s.beside };
  ctx.targets.attach(s as TargetState);
  let restoreVoices: (() => void) | undefined;
  try {
    if (to !== null) {
      s.set(to);
      if (s.beside) setBeside(s as TargetState, null);
    }
    const dest = to === null ? null : s.axes.to(s.get());
    ctx.seedClock();
    const slot = s.slot;
    const adjust = s.adjust.slice();
    const behind = s.behind.length;
    restoreVoices = () => {
      for (const b of s.behind.splice(behind)) b.move?.leave();
      s.slot = slot;
      s.adjust = adjust;
    };
    return start(before, dest);
  } catch (error) {
    try {
      ctx.codec.abandon(id);
      restoreVoices?.();
      if (to !== null) {
        try { s.set(previous); } catch { /* A setter can refuse the rollback. */ }
        setBeside(s as TargetState, before.beside);
      }
    } finally {
      ctx.targets.detach(s as TargetState);
    }
    throw error;
  }
}

/** Takes an animation off `s`: `commit` writes where it stopped, and a setter that throws there
 *  still stops its voices and leaves the target to whatever else moves it. */
export function leaveTarget(ctx: AnimationContext, s: TargetState, commit: (() => void) | null, stop: () => void): void {
  try {
    commit?.();
  } finally {
    stop();
    ctx.targets.detach(s);
  }
}

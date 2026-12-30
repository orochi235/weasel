import { allFinite } from './axes';
import type { AnimationContext, Standing } from './context';
import type { HoldStore } from './holdStore';
import type { Reader } from './lanes';
import {
  applyOffset, bumpOffset, isUnit, rotationBlocks, clearOffset, composeOffsets, isZeroOffset, restOffset, scaleOffsetBy, wholeOffset, zeroOffset,
} from './offsetMath';
import { discards, readTarget, type Behind, type RowTable, type TargetAxes, type TargetOwner, type TargetState } from '../target';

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
export function requireShape(axes: TargetAxes<unknown>, a: number[], what: string): number[] {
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

function besideWith(ax: TargetAxes<unknown>, beside: number[] | null, delta: number[]): number[] {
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

/** The targets one animator is moving. */
export interface TargetBook {
  /** What this animator puts in `TargetState.owner` on the targets it moves. */
  readonly token: TargetOwner;
  /** Whether another animator is moving `s`, on the main thread or the compositor. */
  elsewhere(s: TargetState): boolean;
  /** Throws where another animator is moving `s`, or where it is a removed table row. */
  check(s: TargetState): void;
  /** Counts one more animation on `s`. Throws where another animator is moving it. */
  attach(s: TargetState): void;
  /** Counts one fewer. */
  detach(s: TargetState): void;
  /** Called once the frame's voices are read: what `adjust` held is in that reading now. */
  settle(): void;
  /** Clears the last readings of departed slots as the codec sweeps them. */
  releaseDeparted(): void;
  /** Counts `by` more holds folded in `store`, which each frame asks while it has any. */
  holding(store: HoldStore, by: 1 | -1): void;
  /** Hands each moving target, and each that came to rest since the last call, to its `show`. */
  show(): void;
  /** Shows `s` now, where an animation just started on it or was redirected. */
  showNow(s: TargetState): void;
  /** Whether a target came to rest since the last `show`. */
  readonly resting: boolean;
}

const committedOf = (s: TargetState): unknown => s.get();

/** Tracks the targets whose offsets changed since the codec's last reading. */
function targetAdjustments(owner: Omit<TargetOwner, 'adjusted'>) {
  const adjusted = new Set<TargetState>();
  const token: TargetOwner = { ...owner, adjusted: (s) => { adjusted.add(s); } };
  const release = (s: TargetState, swept: boolean): void => {
    if (s.slot?.refs === 0) {
      s.slot = null;
      if (swept) clearOffset(s.axes, s.adjust);
    }
    for (const b of s.behind) {
      if (b.slot?.refs !== 0) continue;
      b.slot = null;
      b.adjust = null;
    }
  };
  return {
    token,
    remove: (s: TargetState) => adjusted.delete(s),
    settle() {
      for (const s of adjusted) {
        if (!s.stale || s.owner !== token) continue;
        release(s, false);
        clearOffset(s.axes, s.adjust);
        for (const b of s.behind) b.adjust = null;
        s.stale = false;
      }
      adjusted.clear();
    },
    releaseDeparted() {
      for (const s of adjusted) release(s, true);
    },
  };
}

function publishTargets(
  publishes: Map<() => void, TargetState[]>, stop: (s: TargetState, what: string, error: unknown) => void,
): void {
  const due = [...publishes];
  publishes.clear();
  for (const [publish, targets] of due) {
    try { publish(); } catch (error) {
      for (const s of targets) stop(s, 'publish', error);
    }
  }
}

export function createTargetBook(owner: Omit<TargetOwner, 'adjusted'>): TargetBook {
  const adjustments = targetAdjustments(owner);
  const { token } = adjustments;
  /** The moving targets with a `show`: the ones a frame has to call. */
  const showing = new Set<TargetState>();
  const rested = new Set<TargetState>();
  /** Each `publish` due, and the targets shown since that use it. */
  const publishes = new Map<() => void, TargetState[]>();
  /** Each table with a row moving, and how many of its rows are. */
  const tables = new Map<RowTable, number>();
  /** Each store holds are folded in, and how many. */
  const stores = new Map<HoldStore, number>();
  /** Stops what moves `s`, whose `show` or `publish` threw. Thrown out of a frame, either would
   *  stop the frame loop, and every animation with it. */
  const stop = (s: TargetState, what: string, error: unknown): void => {
    console.error(`useAnimator: a target's ${what} threw; stopping what moves it`, error);
    try { owner.stop(s); } catch (again) { console.error('useAnimator: stopping what moves it threw', again); }
    rested.delete(s);
  };
  /** Reads `s` by `read` and shows it; a getter that throws stops what moves `s` as a `show` does. */
  const shown = (s: TargetState, read: (s: TargetState) => unknown): void => {
    let value: unknown;
    try {
      value = read(s);
    } catch (error) {
      stop(s, 'value', error);
      return;
    }
    try {
      s.show!(value);
    } catch (error) {
      stop(s, 'show', error);
      return;
    }
    if (!s.publish) return;
    const by = publishes.get(s.publish);
    if (by) by.push(s);
    else publishes.set(s.publish, [s]);
  };
  const elsewhere = (s: TargetState): boolean => {
    const by = s.owner ?? s.handoff?.owner;
    return by != null && by !== token;
  };
  const check = (s: TargetState): void => {
    if (s.closed) throw new Error('animator: this target is a table row that has been removed');
    if (elsewhere(s)) throw new Error('animator: this target is being moved by another animator');
  };
  return {
    token,
    elsewhere,
    check,
    attach(s) {
      check(s);
      s.owner = token;
      s.live += 1;
      if (s.show) showing.add(s);
      rested.delete(s);
      if (s.row) {
        tables.set(s.row.table, (tables.get(s.row.table) ?? 0) + 1);
        s.row.table.moving(token, 1);
        s.row.table.mark(s.row.index);
      }
    },
    detach(s) {
      s.live -= 1;
      if (s.row) {
        tables.set(s.row.table, tables.get(s.row.table)! - 1);
        s.row.table.moving(token, -1);
        s.row.table.mark(s.row.index);
      }
      if (s.live > 0) return;
      s.owner = null;
      s.slot = null;
      if (s.beside) setBeside(s, null);
      for (const b of s.behind) b.move?.leave();
      s.behind.length = 0;
      s.dimmed = false;
      clearOffset(s.axes, s.adjust);
      s.stale = false;
      adjustments.remove(s);
      if (s.show && showing.delete(s)) rested.add(s);
    },
    settle() {
      adjustments.settle();
      for (const store of stores.keys()) store.frame();
      for (const t of tables.keys()) t.settle(token);
    },
    releaseDeparted: adjustments.releaseDeparted,
    holding(store, by) {
      const count = (stores.get(store) ?? 0) + by;
      if (count > 0) stores.set(store, count);
      else stores.delete(store);
    },
    show() {
      for (const s of showing) shown(s, readTarget);
      // One another animator has taken up since is that one's to show.
      for (const s of rested) if (!elsewhere(s)) shown(s, committedOf);
      rested.clear();
      for (const t of tables.keys()) {
        t.fill(token);
        // Read after the fill: a table's `show` may start a row moving.
        if (tables.get(t) === 0) tables.delete(t);
      }
      publishTargets(publishes, stop);
    },
    showNow(s) {
      if (!s.show) return;
      // One come to rest since the last frame shows its committed value, as that frame would have.
      shown(s, rested.delete(s) ? committedOf : readTarget);
      publishTargets(publishes, stop);
    },
    get resting() { return rested.size > 0; },
  };
}

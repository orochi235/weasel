import { deepEqual } from '@weasel-js/registry';
import { easeOutQuad, lerp, linear } from '@weasel-js/geom';
import {
  lineBetween, resolveKeyEasing,
  type AnimationHandle, type Animator, type Target, type TargetAxes, type TargetSpringOptions, type TargetTweenOptions,
} from '@weasel-js/animator';

/** The tween {@link rewindingTween} plays: what `animator.tween` would be given for it. */
export type RewindingTween<TPose> = Omit<TargetTweenOptions<TPose>, 'onTick' | 'interpolator'> & { from: TPose };

/** The spring {@link rewindingSpring} plays: what `animator.spring` would be given for it. */
export type RewindingSpring<TPose> = Omit<TargetSpringOptions<TPose>, 'onTick'> & { from: TPose };

/** A handle that answers for whichever leg of a move is running. */
function following(current: () => AnimationHandle): AnimationHandle {
  return {
    get id() { return current().id; },
    cancel: (o) => current().cancel(o),
    pause: () => current().pause(),
    resume: () => current().resume(),
    setTimeScale: (s) => current().setTimeScale(s),
    timeScale: () => current().timeScale(),
    isPaused: () => current().isPaused(),
  };
}

function carryPlayback(animator: Animator, leg: AnimationHandle): (next: AnimationHandle) => void {
  const paused = leg.isPaused();
  const direction = animator.playbackDirection?.() ?? (animator.timeScale() < 0 ? -1 : 1);
  const rate = Math.abs(leg.timeScale()) * direction;
  return (next) => {
    if (rate !== 1) next.setTimeScale(rate);
    if (paused) next.pause();
  };
}

function shouldTurn<TPose>(
  target: Target<TPose>, forward: boolean, start: TPose, end: TPose, applied?: () => boolean,
): boolean {
  const stored = target.committed();
  if (!deepEqual(stored, forward ? start : end)) return false;
  return applied ? applied() !== forward : !deepEqual(stored, forward ? end : start);
}

/** Whether a leg that ended showing `value` ended at `dest`, not back at its start, played backward.
 *  A spring's last value has been through the axes, which may round. */
function endedAt<TPose>(axes: TargetAxes<TPose>, value: TPose, dest: TPose): boolean {
  if (value === dest) return true;
  const want = axes.to(dest);
  return axes.to(value).every((x, i) => Math.abs(x - want[i]!) <= 1e-9 * Math.max(1, Math.abs(want[i]!)));
}

/**
 * `animator.tween(move)`, following the document when the move is undone and redone mid-flight:
 * once the document holds the pose at its other end, it turns around and travels back along the
 * positions it passed, at the pace it passed them. `start` is the document pose before the move,
 * which an undo writes back; where `move.from` is another pose, the way back ends at `from` and
 * the node then rests on `start`. Any other write still wins at once, as it does for a plain move.
 * `onDone` is called only on arrival at `move.to`.
 */
export function rewindingTween<TPose>(animator: Animator, move: RewindingTween<TPose>, start: TPose, applied?: () => boolean): AnimationHandle {
  const { target, ms, interpolate } = move;
  const ease = resolveKeyEasing(move.easing ?? easeOutQuad);
  /** `move.to` as the document stores it, which may have rounded it: what a redo writes back. */
  let end = move.to;
  /** The whole move's path, by eased progress. */
  let path: (t: number) => TPose = () => move.from;
  let current: AnimationHandle;

  const play = (at: number, forward: boolean, leg: RewindingTween<TPose>): void => {
    let last: TPose | undefined;
    const mine: AnimationHandle = current = animator.tween<TPose>({
      ...leg,
      onDone: () => { if (forward && endedAt(target.axes, last!, leg.to)) move.onDone?.(); },
      onTick(value) {
        last = value;
        if (!shouldTurn(target, forward, start, end, applied)) return;
        const elapsed = animator.live().find((row) => row.id === mine.id)?.elapsed ?? 0;
        turn(mine, at + (forward ? 1 : -1) * Math.min(leg.ms, elapsed), !forward);
      },
    });
  };

  /** Ends `leg` and carries the move on from `at` ms along it: toward `end` when `forward`, else back. */
  const turn = (leg: AnimationHandle, at: number, forward: boolean): void => {
    const span = forward ? ms - at : at;
    const dest = forward ? end : start;
    if (span < 1) {
      // Committed, so the target's other moves see the pose the document holds as their own.
      target.commit(dest);
      leg.cancel({ commit: false });
      if (forward) move.onDone?.();
      return;
    }
    const restore = carryPlayback(animator, leg);
    leg.cancel({ commit: false });
    const p = at / ms;
    const along = (u: number): TPose => path(ease(lerp(p, forward ? 1 : 0, u)));
    play(at, forward, {
      ...move, from: along(0), to: dest, ms: span, easing: linear, interpolate: (_from, _to, u) => along(u),
    });
    restore(current);
  };

  play(0, true, move);
  end = target.committed();
  path = interpolate ? (t) => interpolate(move.from, move.to, t) : lineBetween(target.axes, move.from, end);
  return following(() => current);
}

/**
 * `animator.spring(move)`, following the document as {@link rewindingTween} does: it springs
 * toward the pose at its other end from where it is, at the speed it has.
 */
export function rewindingSpring<TPose>(animator: Animator, move: RewindingSpring<TPose>, start: TPose, applied?: () => boolean): AnimationHandle {
  const { target } = move;
  let end = move.to;
  let current: AnimationHandle;
  const play = (forward: boolean, leg: RewindingSpring<TPose>): void => {
    let last: TPose | undefined;
    // Under the key it interrupts the leg before it, and starts at that one's velocity.
    const mine: AnimationHandle = current = animator.spring<TPose>({
      ...leg,
      onDone: () => { if (forward && endedAt(target.axes, last!, end)) move.onDone?.(); },
      onTick(value) {
        last = value;
        if (!shouldTurn(target, forward, start, end, applied)) return;
        const restore = carryPlayback(animator, mine);
        play(!forward, { ...move, from: value, to: forward ? start : end });
        restore(current);
      },
    });
  };
  play(true, move);
  end = target.committed();
  return following(() => current);
}

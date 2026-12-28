import type { Behind, TargetState } from '../target';
import type { Codec, Reader } from './codec';
import { bump, bumpOn, runsOn, seat } from './offsets';
import { isZeroOffset, lerpAxes, restOffset, wholeOffset, zeroOffset } from './offsetMath';

/** What {@link createTweenVoices} takes. */
export interface TweenVoicesOptions {
  /** The animation's id, which its first voice takes, and whose clock every one keeps. */
  id: number;
  nextId(): number;
  ms: number;
  ease(u: number): number;
  /** Starts it at its end, to play backward. */
  atEnd: boolean;
  /** Where the move's voice runs, behind the target's holds. */
  behind: Behind;
  /** The move its destination made in the committed value, eased to nothing behind the holds. */
  move: readonly number[];
  /** Its whole offset at its start. */
  first: readonly number[];
  /** Its whole offset at linear progress `u`, where it follows a path of its own; null for one
   *  eased from `first` to nothing. */
  at: ((u: number) => number[]) | null;
  /** The animation's `cancelKey`, which its voices are tagged with. */
  tag?: string;
}

/**
 * A tween on a target as up to two voices that sum to it, as a spring's are: the move its
 * destination made in the committed value, which a hold covers, and the rest, which shows on top
 * of a hold: a `from` away from the committed value, or what its path adds.
 */
export interface TweenVoices {
  /** Both voices summed: the animation's whole offset. */
  own(): number[];
  /** What is left of the move. */
  moved(): number[];
  /** The velocity of what is left of the move. */
  leaving(): number[];
  /** Whether every voice, played backward, has got back to its start. */
  rewound(): boolean;
  /** Stops every voice, taking out what those among the target's own counted since the frame. */
  stop(): void;
}

export function createTweenVoices(codec: Codec, s: TargetState, o: TweenVoicesOptions): TweenVoices {
  const ax = s.axes;
  const zero = zeroOffset(ax);
  const shape = { ms: o.ms, atEnd: o.atEnd, clock: o.id, tag: o.tag, angles: ax.angles, rotations: ax.rotations };
  const moveAt = (u: number): number[] => lerpAxes(ax, o.move, zero, o.ease(u));
  const whole = o.at ?? ((u: number) => lerpAxes(ax, o.first, zero, o.ease(u)));
  const rests = o.at !== null || !isZeroOffset(ax, restOffset(ax, o.first, o.move));
  const moves = !rests || !isZeroOffset(ax, o.move);
  let first = true;
  const idOf = (): number => {
    const id = first ? o.id : o.nextId();
    first = false;
    return id;
  };
  const join = (on: TargetState | Behind, cue: (id: number) => Reader): number => {
    const id = idOf();
    seat(s, on, cue(id));
    return id;
  };

  // The rest is what the whole offset leaves of the move at each step.
  const resting = rests
    ? join(s, (id) => codec.path({ id, on: s, ...shape, axes: ax.count, at: (u) => restOffset(ax, whole(u), moveAt(u)) }))
    : -1;
  if (resting >= 0) bump(s, codec.own(resting)!.value, 1);
  const moveOn = runsOn(s, o.behind);
  const moving = moves
    ? join(moveOn, (id) => codec.tween({ id, on: moveOn, ...shape, ease: o.ease, from: o.move.slice(), to: zero }))
    : -1;
  if (moving >= 0) bumpOn(s, o.behind, codec.own(moving)!.value, 1);

  const of = (id: number): number[] => (id >= 0 ? codec.own(id)?.value : undefined) ?? zero.slice();
  const all = [moving, resting].filter((id) => id >= 0);
  return {
    own: () => wholeOffset(ax, of(resting), of(moving)),
    moved: () => of(moving),
    leaving: () => (moving >= 0 ? codec.own(moving)?.velocity : undefined) ?? new Array<number>(ax.count).fill(0),
    rewound: () => all.every((id) => codec.rewound(id)),
    stop() {
      for (const id of all) {
        const own = codec.own(id);
        // Voices among the target's own are in its `slot` until the next frame reads it.
        if (own && (id === resting || moveOn === s)) bump(s, own.value, -1);
        codec.stop(id);
      }
    },
  };
}

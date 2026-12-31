import type { Behind, TargetState } from '../target';
import type { Codec, Own } from './codec';
import { bump, bumpOn, runsOn, seat } from './offsets';
import {
  composeOffsets, composeVelocities, rotationBlocks, scaleOffsetBy, scaleVelocityBy, velocityOver, wholeOffset, zeroOffset,
} from './offsetMath';

/** What {@link createSpringVoices} takes. */
export interface SpringVoicesOptions {
  /** The animation's id, which its first voice takes, and whose clock every one keeps. */
  id: number;
  nextId(): number;
  stiffness: number;
  damping: number;
  mass: number;
  /** Where the spring lands: within this of nothing left and this slow, or a coast once this slow. */
  threshold: number;
  moveAtStart: boolean;
  /** Where the move's voice runs, behind the target's holds. */
  behind: Behind;
  /** The animation's `cancelKey`, which its voices are tagged with. */
  tag?: string;
}

/**
 * A spring on a target as up to two voices that sum to it. One is the move its destinations
 * made in the committed value, which a hold covers; the other is the rest, which shows on top
 * of a hold: a `from` away from the committed value, a push, a coast. A spring is linear, so
 * the two run apart and add up to the one spring.
 */
export interface SpringVoices {
  /** Both voices summed: the animation's whole offset, and its velocity. */
  own(): Own;
  /** What is left of the move. */
  moved(): number[];
  /** The velocity of what is left of the move. */
  leaving(): number[];
  /** Adds `delta` to the move: a destination has moved the committed value by that much. */
  move(delta: readonly number[]): void;
  /** Stops the move's voice, where the committed value has taken what was left of it. */
  settleMove(): void;
  /** Starts the move over at its offset and velocity scaled axis by axis by `ws`, a rotation by
   *  its first axis's: a spring is linear, so it moves on as that share of itself would. */
  scaleMove(ws: readonly number[]): void;
  /** Starts the rest over at `from` and `velocity`, toward nothing left or, for a coast, free.
   *  Cued afresh with `replaces`, it takes over that tag's voices on the target at their velocity. */
  rest(from: readonly number[], velocity: readonly number[], coast: boolean, replaces?: string): void;
  /** Adds `delta` under the rest: what waited beside the target's holds, now on top of them in the rest. */
  lift(delta: readonly number[]): void;
  /** The velocity at which the rest alone would move what shows as both voices do, where only `ws` of the
   *  move shows, axis by axis, a rotation's by its first axis's: for a rest that goes on once the move stops. */
  velocityShowing(ws: readonly number[]): number[];
  /** Sets the animation's velocity, by way of the rest. */
  push(velocity: readonly number[]): void;
  /** Whether every voice has landed, as of the last frame. */
  landed(): boolean;
  /** The fewest ms after the last frame before every voice can have landed. */
  landsIn(): number;
  /** Whether every voice, played backward, has got back to where it was last cued. */
  rewound(): boolean;
  stop(): void;
}

interface SpringVoice {
  id: number;
  settle: number;
}

/** A voice already playing alone takes its share of a newly paired threshold. */
function splitBudget(codec: Codec, voice: SpringVoice, half: number, to: number[]): void {
  if (voice.settle === half) return;
  const motion = codec.own(voice.id)!;
  codec.recue(voice.id, motion.value, motion.velocity, to, half);
  voice.settle = half;
}

export function createSpringVoices(codec: Codec, s: TargetState, o: SpringVoicesOptions): SpringVoices {
  const n = s.axes.count;
  const ax = s.axes;
  /** No offset, and no velocity. */
  const rest = (): number[] => zeroOffset(ax);
  const still = (): number[] => new Array<number>(n).fill(0);
  const moving: SpringVoice = { id: -1, settle: o.threshold };
  const resting: SpringVoice = { id: -1, settle: o.threshold };
  let first = true;
  let coasting = false;

  const of = (v: { id: number }): Own =>
    (v.id >= 0 ? codec.own(v.id) : undefined) ?? { value: rest(), velocity: still() };

  /** Counts `delta` into what `v` shows until the next frame reads it. */
  const adjust = (v: { id: number }, delta: readonly number[], sign: 1 | -1): void => {
    if (v === moving) bumpOn(s, o.behind, delta, sign);
    else bump(s, delta, sign);
  };
  const half = o.threshold / 2;
  const cue = (
    v: SpringVoice, from: readonly number[], velocity: readonly number[], to: number[] | null, replaces?: string,
  ): void => {
    const paired = v === moving ? resting.id >= 0 : moving.id >= 0 || (first && o.moveAtStart);
    v.settle = to !== null && paired ? half : o.threshold;
    if (v.id >= 0) {
      const was = codec.own(v.id)!.value;
      codec.recue(v.id, from.slice(), velocity.slice(), to, v.settle);
      // Taken out as it was and counted in as it is now.
      adjust(v, was, -1);
      adjust(v, from, 1);
      return;
    }
    v.id = first ? o.id : o.nextId();
    first = false;
    const on = v === moving ? runsOn(s, o.behind) : s;
    seat(s, on, codec.spring({
      id: v.id, on, clock: o.id, axes: n, from: from.slice(), to, velocity: velocity.slice(),
      stiffness: o.stiffness, damping: o.damping, mass: o.mass, settle: v.settle, tag: o.tag, replaces, angles: ax.angles, rotations: ax.rotations,
    }));
    adjust(v, from, 1);
  };

  /** Whether the move's voice has to stay the last cued: rotations compose in cue order, on one subject. */
  const ordered = rotationBlocks(ax) !== null && runsOn(s, o.behind) === s;
  /** Cues the rest, and the move's voice again after it where the order counts. */
  const cueRest = (from: readonly number[], velocity: readonly number[], replaces?: string): void => {
    const to = coasting ? null : rest();
    if (!ordered || moving.id < 0) {
      const joinsMove = resting.id < 0 && moving.id >= 0 && !coasting;
      cue(resting, from, velocity, to, replaces);
      if (joinsMove) splitBudget(codec, moving, half, rest());
      return;
    }
    const m = codec.own(moving.id)!;
    adjust(moving, m.value, -1);
    cue(resting, from, velocity, to, replaces);
    moving.settle = half;
    codec.recue(moving.id, m.value, m.velocity, rest(), half);
    adjust(moving, m.value, 1);
  };

  const drop = (v: { id: number }): void => {
    if (v.id < 0) return;
    const own = codec.own(v.id);
    if (own) adjust(v, own.value, -1);
    codec.stop(v.id);
    v.id = -1;
  };

  return {
    own() {
      const r = of(resting);
      const m = of(moving);
      return { value: wholeOffset(ax, r.value, m.value), velocity: composeVelocities(ax, r.value, r.velocity, m.value, m.velocity) };
    },
    moved: () => of(moving).value,
    leaving: () => of(moving).velocity,
    move(delta) {
      const m = of(moving);
      if (moving.id < 0 && resting.id >= 0) splitBudget(codec, resting, half, rest());
      cue(moving, composeOffsets(ax, m.value, delta), composeVelocities(ax, m.value, m.velocity, delta, still()), rest());
    },
    settleMove: () => drop(moving),
    scaleMove(ws) {
      if (moving.id < 0) return;
      const m = of(moving);
      cue(moving, scaleOffsetBy(ax, m.value, ws), scaleVelocityBy(ax, m.value, m.velocity, ws), rest());
    },
    velocityShowing(ws) {
      const r = of(resting);
      const m = of(moving);
      const share = scaleOffsetBy(ax, m.value, ws);
      const v = composeVelocities(ax, r.value, r.velocity, share, scaleVelocityBy(ax, m.value, m.velocity, ws));
      return velocityOver(ax, r.value, share, still(), v);
    },
    rest(from, velocity, coast, replaces) {
      coasting = coast;
      cueRest(from, velocity, replaces);
    },
    lift(delta) {
      const r = of(resting);
      cueRest(composeOffsets(ax, r.value, delta), composeVelocities(ax, r.value, r.velocity, delta, still()));
    },
    push(velocity) {
      const m = of(moving);
      const v = velocityOver(ax, of(resting).value, m.value, m.velocity, velocity);
      if (resting.id < 0) cueRest(rest(), v);
      else codec.push(resting.id, v);
    },
    landsIn: () => Math.max(moving.id < 0 ? 0 : codec.landsIn(moving.id), resting.id < 0 ? 0 : codec.landsIn(resting.id)),
    landed: () => (moving.id < 0 || codec.landed(moving.id)) && (resting.id < 0 || codec.landed(resting.id)),
    rewound: () => (moving.id >= 0 || resting.id >= 0)
      && [moving, resting].every((v) => v.id < 0 || codec.rewound(v.id)),
    stop() {
      drop(moving);
      drop(resting);
    },
  };
}

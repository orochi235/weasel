import type { Behind, TargetState } from '../target';
import type { Codec, Own } from './codec';
import { bump, bumpOn, runsOn, seat } from './offsets';
import { composeOffsets, composeVelocities, rotationBlocks, scaleOffsetBy, velocityUnder, zeroOffset } from './offsetMath';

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
  /** Adds `delta` to the rest: an offset that shows on top of the target's holds. */
  lift(delta: readonly number[]): void;
  /** Both voices' velocity with the move's taken at `ws` axis by axis, a rotation's by its first
   *  axis's: how fast it moves what shows, where only that share of the move does. */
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

export function createSpringVoices(codec: Codec, s: TargetState, o: SpringVoicesOptions): SpringVoices {
  const n = s.axes.count;
  const ax = s.axes;
  /** No offset, and no velocity. */
  const rest = (): number[] => zeroOffset(ax);
  const still = (): number[] => new Array<number>(n).fill(0);
  const moving = { id: -1 };
  const resting = { id: -1 };
  let first = true;
  let coasting = false;

  const of = (v: { id: number }): Own =>
    (v.id >= 0 ? codec.own(v.id) : undefined) ?? { value: rest(), velocity: still() };

  /** Counts `delta` into what `v` shows until the next frame reads it. */
  const adjust = (v: { id: number }, delta: readonly number[], sign: 1 | -1): void => {
    if (v === moving) bumpOn(s, o.behind, delta, sign);
    else bump(s, delta, sign);
  };
  /** A coast settles on its speed alone and never runs beside a move, so it takes the whole
   *  threshold; a voice landing on a destination takes half, so the two together land within it. */
  const settleFor = (to: number[] | null): number => (to == null ? o.threshold : o.threshold / 2);
  const cue = (
    v: { id: number }, from: readonly number[], velocity: readonly number[], to: number[] | null, replaces?: string,
  ): void => {
    if (v.id >= 0) {
      const was = codec.own(v.id)!.value;
      codec.recue(v.id, from.slice(), velocity.slice(), to, settleFor(to));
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
      stiffness: o.stiffness, damping: o.damping, mass: o.mass, settle: settleFor(to), tag: o.tag, replaces, angles: ax.angles, rotations: ax.rotations,
    }));
    adjust(v, from, 1);
  };

  /** `velocity` taken at `ws` axis by axis, a rotation's by its first axis's. */
  const scaled = (velocity: readonly number[], ws: readonly number[]): number[] => {
    const out = velocity.map((x, i) => x * ws[i]!);
    for (const at of rotationBlocks(ax) ?? []) for (let i = at; i < at + 4; i++) out[i] = velocity[i]! * ws[at]!;
    return out;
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
      const a = of(moving);
      const b = of(resting);
      return { value: composeOffsets(ax, a.value, b.value), velocity: composeVelocities(ax, a.value, a.velocity, b.value, b.velocity) };
    },
    moved: () => of(moving).value,
    move(delta) {
      const m = of(moving);
      cue(moving, composeOffsets(ax, delta, m.value), m.velocity, rest());
    },
    settleMove: () => drop(moving),
    scaleMove(ws) {
      if (moving.id < 0) return;
      const m = of(moving);
      cue(moving, scaleOffsetBy(ax, m.value, ws), scaled(m.velocity, ws), rest());
    },
    velocityShowing(ws) {
      const a = of(moving);
      const b = of(resting);
      return composeVelocities(ax, scaleOffsetBy(ax, a.value, ws), scaled(a.velocity, ws), b.value, b.velocity);
    },
    rest(from, velocity, coast, replaces) {
      coasting = coast;
      cue(resting, from, velocity, coast ? null : rest(), replaces);
    },
    lift(delta) {
      const r = of(resting);
      cue(resting, composeOffsets(ax, delta, r.value), r.velocity, coasting ? null : rest());
    },
    push(velocity) {
      const m = of(moving);
      const v = velocityUnder(ax, m.value, m.velocity, of(resting).value, velocity);
      if (resting.id < 0) cue(resting, rest(), v, coasting ? null : rest());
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

import { getOwn, setOwn } from '@weasel-js/registry';
import type { GlMat3 } from '@weasel-js/geom';
import { createTarget, skeletonAxes, type SkeletonPose, type Skeleton, type Target } from '@weasel-js/animator';
import type { Rig } from './bindRig';

/** One binding of a rig to the scene: what a seat shows its pose through. */
export interface RigBinding {
  show(pose: SkeletonPose): void;
  /** Drop the overrides, leaving the seat as it is. */
  drop(): void;
  /** The joints' world transforms as last shown, or as the seat's pose has them while nothing is. */
  world(): ReadonlyMap<string, GlMat3>;
  /** Write the frame shown into the document, leaving the overrides up; false when nothing is shown. */
  bake(label: string): boolean;
}

/** The seat another took over from, while something still moves its target. */
interface Carried {
  seat: RigSeat;
  /** That seat's target as it read when this one was made, as its axes. */
  from: number[];
  /** For each axis of this seat, that seat's axis of the same name; -1 where it has none. */
  axis: number[];
}

/**
 * A rig's pose apart from the binding that shows it: the target, the committed pose, and the
 * placement. A rig bound again on the seat it had goes on under the animations running on its
 * target.
 */
export interface RigSeat {
  /** The joints its pose is over, in order. A binding on it may rest them elsewhere. */
  readonly joints: readonly string[];
  readonly target: Target<SkeletonPose>;
  /** The committed pose, less what `carried` adds to it. */
  committed: SkeletonPose;
  root: GlMat3 | undefined;
  binding: RigBinding | null;
  /** Whether the pose is on screen: set as a binding shows it, cleared as the rig is released. */
  shown: boolean;
  /** The seat this one took over from as the skeleton's joints changed. What moves that
   *  seat's target since then is added to this one's, on the joints both skeletons name. */
  carried: Carried | null;
  /** A seat `carried` ended on, until its last frame has shown through this one. */
  ending: RigSeat | null;
  /** The seat this one was made from, until this one is bound. */
  prior: RigSeat | null;
  /** The seat that took over from this one, once it is bound: where this one's handles act. */
  successor: RigSeat | null;
  /** The pose a reset left, whose one more show, as the animations it stopped come to rest, is not one. */
  settled: SkeletonPose | null;
}

const moving = (seat: RigSeat): boolean =>
  seat.target.active || (seat.carried !== null && moving(seat.carried.seat));

/** How far `carried`'s target has moved since it was taken over from, in the new seat's axes. */
function travel(carried: Carried): number[] {
  const { target } = carried.seat;
  const now = target.axes.to(target.read());
  return carried.axis.map((k) => (k < 0 ? 0 : now[k]! - carried.from[k]!));
}

/** The part of `pose` on `joints`. */
function jointsOf(pose: SkeletonPose, joints: readonly string[]): SkeletonPose {
  const out: SkeletonPose = {};
  for (const name of joints) {
    const joint = getOwn(pose, name);
    if (joint) setOwn(out, name, joint);
  }
  return out;
}

/**
 * A seat for a skeleton with these joints in this order. With no `prior` it is at the bind
 * pose. With one, it takes over where that seat stands: its placement, and its pose on the
 * joints `skeleton` still names. Animations go on running on the prior seat's target, and
 * this one shows them.
 */
export function createRigSeat(skeleton: Skeleton, prior?: RigSeat): RigSeat {
  const axes = skeletonAxes(skeleton);
  const joints = skeleton.joints.map((joint) => joint.name);
  const shifted = (pose: SkeletonPose, by: number[], sign: 1 | -1): SkeletonPose =>
    axes.from(axes.to(pose).map((v, i) => v + sign * by[i]!));
  const seat: RigSeat = {
    joints,
    ending: null,
    prior: prior ?? null,
    successor: null,
    settled: null,
    committed: prior ? jointsOf(prior.target.read(), joints) : {},
    root: prior?.root,
    binding: null,
    shown: prior?.shown ?? false,
    carried: prior && moving(prior) ? carry(prior, axes.names ?? []) : null,
    target: createTarget<SkeletonPose>({
      get: () => {
        const { carried } = seat;
        if (!carried) return seat.committed;
        const pose = shifted(seat.committed, travel(carried), 1);
        if (!moving(carried.seat)) {
          seat.committed = pose;
          seat.carried = null;
          seat.ending = carried.seat;
        }
        return pose;
      },
      set: (pose) => {
        const { carried } = seat;
        seat.committed = carried ? shifted(pose, travel(carried), -1) : pose;
      },
      axes,
      show: (pose) => {
        const rest = seat.settled;
        seat.settled = null;
        if (rest === null || pose !== rest) showSeat(seat, pose);
      },
    }),
  };
  return seat;
}

function carry(prior: RigSeat, names: readonly string[]): Carried {
  const { target } = prior;
  const had = target.axes.names ?? [];
  return { seat: prior, from: target.axes.to(target.read()), axis: names.map((name) => had.indexOf(name)) };
}

/** Show `pose`, what `seat`'s target reads, through its binding. A seat another took over from shows that one
 *  instead, for as long as it carries this one's motion. */
function showSeat(seat: RigSeat, pose: SkeletonPose): void {
  const next = seat.successor;
  if (!next) {
    if (!seat.binding) return;
    seat.binding.show(pose);
    seat.shown = true;
  } else if (next.carried?.seat === seat || next.ending === seat) {
    showSeat(next, next.target.read());
    next.ending = null;
  }
}

/** Make `binding` the one `seat` shows through, and show it what the last one had on screen. What was done
 *  through the seat it took over from is done through this one from here on. */
export function seatBinding(seat: RigSeat, binding: RigBinding): void {
  seat.binding = binding;
  for (let at = seat; at.prior; ) {
    const { prior } = at;
    prior.successor = at;
    at.prior = null;
    at = prior;
  }
  if (seat.shown) showSeat(seat, seat.target.read());
}

function currentSeat(seat: RigSeat): RigSeat {
  let at = seat;
  while (at.successor) at = at.successor;
  return at;
}

function releaseSeat(seat: RigSeat): void {
  seat.shown = false;
  seat.binding?.drop();
}

/** Bake what `seat`, or the one that took over from it, shows, and release it. Answers the seat baked, or null
 *  when nothing was shown. */
export function bakeSeat(seat: RigSeat, label = 'Bake rig pose'): RigSeat | null {
  const at = currentSeat(seat);
  if (!at.binding?.bake(label)) return null;
  releaseSeat(at);
  return at;
}

/** Put `seat` back at the bind pose, unplaced, with nothing shown and nothing moving it, its own target's
 *  animations and those it carries stopped. */
export function resetSeat(seat: RigSeat): void {
  const rest: SkeletonPose = {};
  const { active } = seat.target;
  const targets = [seat.target];
  for (let at = seat.carried; at; at = at.seat.carried) targets.push(at.seat.target);
  for (const target of targets) target.stop({ commit: false });
  seat.committed = rest;
  seat.carried = null;
  seat.ending = null;
  seat.root = undefined;
  seat.settled = active ? rest : null;
  releaseSeat(seat);
}

/** The {@link Rig} on `seat` for the binding `own`, of `skeleton`, made with it. Whatever holds it acts on the seat and the
 *  binding current when it is called; `own` answers `world()` where none is. */
export function seatedRig(seat: RigSeat, skeleton: Skeleton, own: RigBinding): Rig {
  return {
    skeleton,
    target: seat.target,
    pose(pose, root) {
      const at = currentSeat(seat);
      if (root) at.root = root;
      at.target.commit(at === seat ? pose : jointsOf(pose, at.joints));
      // A commit at rest shows itself; under a run, the new pose shows beneath it now, not next frame.
      if (at.target.active) showSeat(at, at.target.read());
    },
    place(root) {
      const at = currentSeat(seat);
      at.root = root;
      showSeat(at, at.target.read());
    },
    world: () => (currentSeat(seat).binding ?? own).world(),
    bake: (label) => { bakeSeat(seat, label); },
    release: () => releaseSeat(currentSeat(seat)),
  };
}

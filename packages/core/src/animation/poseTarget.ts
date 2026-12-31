import { createPart, deepEqual, getOwn } from '@weasel-js/registry';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../core/geometry/poseDescriptor';
import { documentPose, effectivePose, type PosedNode, type PoseSource } from '../core/scene/posing/effectivePose';
import type { PoseOverride, PoseOverrides } from '../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { axesOf, createTarget, offsetValue, type Target, type TargetAxes } from '@weasel-js/animator';
import { SWEEP_FLOOR, sweepAtRest, type SweptTable } from './targetSweep';

/** What {@link createPoseTarget} takes. */
export interface PoseTargetOptions<TPose> {
  /** The node whose pose it is. */
  id: string;
  /** The node's committed pose: where the document says it is. */
  get(): TPose;
  /** Commits a pose: an animation's destination as it starts, and where a canceled one stopped. */
  set(pose: TPose): void;
  /** Where the pose on screen is published while the node moves. */
  overrides: PoseOverrides<TPose>;
  /** Supplies the pose's axes through `PoseDescriptor.axes`. Without one, or where it answers
   *  null, the pose has to be a number, an array of numbers, or an object of numeric fields. */
  descriptor?: PoseDescriptor<TPose>;
}

/** The part of a scene {@link scenePoseTarget} reads and writes. A `Scene` satisfies it. */
export interface PoseTargetScene<TPose> extends PoseSource<TPose> {
  readonly overrides: PoseOverrides<TPose>;
  /** Optional, as `Scene.incarnation`: with it, a node that takes over the id of one still moving
   *  is not moved. */
  incarnation?(id: NodeId): number | undefined;
  setPose(id: NodeId, pose: TPose): void;
  untracked<T>(fn: () => T): T;
}

/** How `like`'s kind of pose maps to axes: the descriptor's own mapping, else its flat numeric
 *  fields. Null for a pose with neither. */
export function poseAxes<TPose>(
  descriptor: PoseDescriptor<TPose> | undefined,
  like: TPose,
): TargetAxes<TPose> | null {
  return descriptor?.axes?.(like) ?? (axesOf(like) as TargetAxes<TPose> | null);
}

function sameAxisLayout<TPose>(a: TargetAxes<TPose>, b: TargetAxes<TPose>): boolean {
  return a === b || (a.count === b.count && deepEqual(a.names, b.names)
    && deepEqual(a.paths, b.paths) && deepEqual(a.angles, b.angles)
    && deepEqual(a.rotations, b.rotations));
}

export function axesMapPose<TPose>(
  axes: TargetAxes<TPose>, pose: TPose, next: TargetAxes<TPose> | null,
): boolean {
  if (!next || !sameAxisLayout(axes, next)) return false;
  const flat = axes.to(pose);
  return flat.length === axes.count && flat.every(Number.isFinite);
}

/** One function per overrides table, so every target publishing into it shares one commit a frame. */
const publisherOf = createPart((overrides: { commit(): void }): (() => void) => () => overrides.commit());

/**
 * `poseAxes` for the pose `get` answers, with `from` keeping the fields that are not axes as
 * that pose has them now. Reading them once would leave them stale in every pose a canceled
 * animation commits. Null where the pose has no axes.
 */
export function liveAxes<TPose>(
  descriptor: PoseDescriptor<TPose> | undefined,
  get: () => TPose,
): TargetAxes<TPose> | null {
  let like = get();
  let axes = poseAxes(descriptor, like);
  if (!axes) return null;
  const { count, angles, rotations, names, paths } = axes;
  const current = (): TargetAxes<TPose> => {
    const now = get();
    if (now !== like) {
      const next = poseAxes(descriptor, now);
      if (next && axesMapPose(axes!, now, next)) axes = next;
      like = now;
    }
    return axes!;
  };
  return {
    count,
    angles,
    rotations,
    names,
    paths,
    to: (p) => current().to(p),
    from: (a) => current().from(a),
    add: axes.add && ((p, d) => {
      const now = current();
      return now.add ? now.add(p, d) : offsetValue(now, p, d);
    }),
    write: axes.write && ((p, out, at) => {
      const now = current();
      if (now.write) now.write(p, out, at);
      else now.to(p).forEach((n, i) => { out[at + i] = n; });
    }),
  };
}

interface Built<TPose> {
  target: Target<TPose>;
  /** Stops what moves it, leaving the committed pose as it stands, and takes its override off at once. */
  drop(): void;
}

function build<TPose>(
  opts: PoseTargetOptions<TPose>,
  onRest?: () => void,
  /** Whether something else has written the committed pose since an animation last did. */
  overwritten?: () => boolean,
  /** Whether the node is gone: its animation runs on to its end, shown nowhere. */
  gone?: () => boolean,
): Built<TPose> | null {
  const { overrides } = opts;
  const id = opts.id as NodeId;
  const axes = liveAxes(opts.descriptor, opts.get);
  if (!axes) return null;
  const entry: PoseOverride<TPose> = {};
  let installed = false;
  /** While installed, stops the run as soon as the table changes after something else wrote
   *  the pose: a drag laid over the run commits and then lets go, which would show this run's
   *  last frame until its next one. */
  let unwatch: (() => void) | null = null;
  const rest = (): void => {
    installed = false;
    unwatch?.();
    unwatch = null;
    overrides.clear(id, entry);
    onRest?.();
  };
  const drop = (): void => {
    target.stop({ commit: false });
    if (installed) rest();
  };
  const target: Target<TPose> = createTarget<TPose>({
    get: opts.get,
    set: opts.set,
    axes,
    show(pose) {
      // The writer wins: what was left to travel belonged to a pose that is no longer committed.
      if (target.active && overwritten?.()) target.stop({ commit: false });
      if (!target.active) {
        rest();
        return;
      }
      if (gone?.()) {
        if (installed) {
          installed = false;
          unwatch?.();
          unwatch = null;
          overrides.clear(id, entry);
        }
        return;
      }
      entry.pose = pose;
      // Reinstalled where it stood if the table dropped it; an override laid over it since, a drag's, is not taken back.
      if (!overrides.has(id, entry)) overrides.set(id, entry);
      installed = true;
      if (overwritten && unwatch === null) {
        unwatch = overrides.subscribe(() => {
          if (target.active && overwritten()) drop();
        });
      }
    },
    publish: publisherOf(overrides),
    // A stop after another writer, an undo before the next frame, leaves that writer's pose as it is.
    overwritten,
  });
  return { target, drop };
}

/**
 * A {@link Target} over one node's pose. Animations on it commit their destination through
 * `set` as they start, and the pose on screen reaches the paint and pick walks as a pose
 * override: installed while the node moves and cleared when it comes to rest.
 *
 * Throws for a pose with no axes. Make one per node: two targets over one node do not add.
 * {@link scenePoseTarget} keeps that one for a scene's nodes.
 */
export function createPoseTarget<TPose>(opts: PoseTargetOptions<TPose>): Target<TPose> {
  const built = build(opts);
  if (!built) {
    throw new Error('createPoseTarget: this pose has no axes; give a descriptor whose `axes` maps it');
  }
  return built.target;
}

/** What a pose move needs of a scene's node beyond its target. */
interface SceneSide {
  write(write: () => void): void;
  /** The pose on screen, whichever override shows it. */
  shown(): unknown;
}

const sceneSides = new WeakMap<object, SceneSide>();

export function writePoseTarget<TPose>(target: Target<TPose>, write: () => void): void {
  const side = sceneSides.get(target);
  if (side) side.write(write);
  else write();
}

/** The pose on screen of the node `target` moves, or `other()` for a target {@link scenePoseTarget} did not make. */
export function shownPose<TPose>(target: Target<TPose>, other: () => TPose): TPose {
  const side = sceneSides.get(target);
  return side ? side.shown() as TPose : other();
}

/** One node's target, and the descriptor it was made with. */
interface NodeTarget extends Built<unknown> {
  descriptor: PoseDescriptor<unknown>;
  /** The node it moves, by {@link PoseTargetScene.incarnation}: a later one under its id is another. */
  born: number | undefined;
  checkedPose: unknown;
}

const sceneTargets = createPart((_overrides: object): SweptTable<NodeTarget> => ({ targets: new Map(), sweepAt: SWEEP_FLOOR }));

/** Whether two poses hold the same fields, compared without allocating: a running target asks on every publish. */
function samePoseShallow(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  let count = 0;
  for (const k in ra) {
    if (!Object.hasOwn(ra, k)) continue;
    if (!Object.hasOwn(rb, k) || getOwn(ra, k) !== getOwn(rb, k)) return false;
    count++;
  }
  for (const k in rb) if (Object.hasOwn(rb, k)) count--;
  return count === 0;
}

/**
 * The pose target of node `id` in `scene`: the same one on every call, so everything animating
 * the node adds. Its committed value is the node's document pose, written without recording;
 * a caller that wants the move in history records its own op first.
 *
 * Undefined for a node that is not in the scene, or whose pose has no axes. `descriptor`
 * defaults to `RECT_POSE_DESCRIPTOR`, and is read the first time a node's target is made: the
 * node keeps it, through a target remade for a pose that changed shape, until the target is dropped.
 *
 * A target moves the node it was made for: once `loadState`, or an undo of a removal, has put
 * another node under the id, what was moving the first stops and the second has a target of its own.
 */
export function scenePoseTarget<TPose>(
  scene: PoseTargetScene<TPose>,
  id: string,
  descriptor?: PoseDescriptor<TPose>,
): Target<TPose> | undefined {
  const table = sceneTargets(scene.overrides);
  const made = table.targets;
  const nid = id as NodeId;
  const node = scene.get(nid);
  const born = scene.incarnation?.(nid);
  let was = made.get(id);
  if (was && node && was.born !== born) {
    was.drop();
    made.delete(id);
    was = undefined;
  }
  // A node keeps the descriptor its first target was made with, whatever a later call names.
  const by = (was?.descriptor as PoseDescriptor<TPose> | undefined)
    ?? descriptor ?? (RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<TPose>);
  if (!node) {
    // One removed mid-flight is kept in the table until the flight rests.
    if (was && !was.target.active) made.delete(id);
    return undefined;
  }
  const pose = documentPose(scene, node);
  const previous = was?.target as Target<TPose> | undefined;
  if (was && previous && (was.checkedPose === pose || axesMapPose(previous.axes, pose, poseAxes(by, pose)))) {
    was.checkedPose = pose;
    return previous;
  }
  // A pose that has changed shape, a polygon given more points, needs axes made for it. What is
  // still moving the old shape has been written over.
  was?.drop();
  sweepAtRest(table, (key) => !scene.get(key as NodeId));
  /** Whether another node has the id now. */
  const replaced = (): boolean => scene.get(nid) !== undefined && scene.incarnation?.(nid) !== born;
  const own = (): PosedNode<TPose> | undefined => (replaced() ? undefined : scene.get(nid));
  // A node removed or replaced mid-flight keeps answering with the last pose it had.
  let last = pose;
  /** The node's pose as an animation last left it, or as it was when the first one started. */
  let mine: TPose | undefined;
  /** While this target's own commit is being written. */
  let writing = false;
  const writeOwnPose = (write: () => void): void => {
    const wasWriting = writing;
    writing = true;
    try {
      write();
    } finally {
      mine = own()?.pose;
      writing = wasWriting;
    }
  };
  let entry: NodeTarget | undefined;
  const built = build<TPose>({
    id,
    descriptor: by,
    overrides: scene.overrides,
    get() {
      const n = own();
      if (n) last = documentPose(scene, n);
      if (n && !entry?.target.active) mine = n.pose;
      return last;
    },
    set(pose) {
      const n = own();
      if (!n) return;
      // The write runs the layout's reflow at once, and a reflow publishes glides to the overrides.
      writeOwnPose(() => {
        if (!samePoseShallow(n.pose, pose)) scene.untracked(() => scene.setPose(nid, pose));
      });
    },
  }, () => {
    if (!scene.get(nid) && made.get(id) === entry) made.delete(id);
  }, () => {
    if (writing) return false;
    if (replaced()) return true;
    const n = scene.get(nid);
    return !!n && mine !== undefined && !samePoseShallow(n.pose, mine);
  }, () => scene.get(nid) === undefined);
  if (!built) return undefined;
  entry = { ...built, descriptor: by, born, checkedPose: pose } as unknown as NodeTarget;
  sceneSides.set(built.target, {
    write: writeOwnPose,
    shown: () => {
      const n = own();
      return n ? effectivePose(scene, n) : last;
    },
  });
  made.set(id, entry);
  return built.target;
}

/**
 * A dependency's pose in the frame of the node reading it. Under a composing
 * strategy a stored pose is local to its container, so a node deriving from
 * something in another container would otherwise read it in that
 * container's frame and place itself as though the two frames were one.
 */
import { boxFrameOf, identity, invalidatePathCorners, invert, multiply, poseFrameOf, rectToRect, transformPath, type Affine, type Path, type Rect, type TransformPathOptions } from '@weasel-js/geom';
import { composeWorldPose, composesFrames, frameAtOrAbove, type PoseAdapter, type PoseComposition } from '../posing/composeFrame';
import { derivedPartsOf, pathFromParts } from './derivedParts';
import type { InheritedPaint } from '../nodeFields/inheritedPaint';
import type { DerivedDep, Node } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** The parts of a node the rebase reads. */
interface FramedNode {
  id: NodeId;
  parent?: NodeId | null;
}

/** How a dependency stored in another frame is read in the reader's. */
export interface DepCarry<TPose> {
  /** A pose in the dependency's frame, in the reader's. */
  pose(pose: TPose): TPose;
  /** The affine taking a point in the dependency's frame to the reader's, by
   *  which its path is carried; `null` where the poses are not boxes. */
  by(): Affine | null;
}

/** A dependency read from another frame: its pose rebased, and its path and
 *  children carried by the same frame change when asked for. `carry` is that
 *  change, from the frame `dep.pose` is in to the one `pose` is. */
export class RebasedDep<TPose> implements DerivedDep<TPose> {
  readonly node: Node<unknown, string, TPose>;

  constructor(
    private readonly dep: DerivedDep<TPose>,
    readonly pose: TPose,
    private readonly carry: DepCarry<TPose>,
  ) {
    this.node = dep.node;
  }

  /** The dependency's children, which it hands in its own pose's frame, in this one's. */
  get children(): readonly (DerivedDep<TPose> | undefined)[] | undefined {
    const kids = this.dep.children;
    if (kids === undefined) return undefined;
    const { carry } = this;
    return kids.map((kid) => (kid === undefined ? undefined : new RebasedDep(kid, carry.pose(kid.pose), carry)));
  }

  get scene(): object | undefined {
    return this.dep.scene;
  }

  get worldPose(): TPose {
    return this.dep.worldPose ?? this.dep.pose;
  }

  get layerVisible(): boolean | undefined {
    return this.dep.layerVisible;
  }

  get worldToFrame(): Affine | null {
    return this.dep.worldToFrame ?? null;
  }

  get path(): Path | null {
    const path = this.dep.path;
    if (path === null) return null;
    const by = this.carry.by();
    return by === null ? path : carryPathBy(path, by);
  }

  get inherited(): InheritedPaint | undefined {
    return this.dep.inherited;
  }
}

interface DependencyFrames<TPose> {
  carryOf(depId: NodeId): DepCarry<TPose> | null;
  worldToReader(): Affine | null;
}

/** `(depId) => how that dependency is read in `reader`'s frame`, `null` for
 *  one in the reader's own frame; or `null` when every pose is already in one
 *  frame — the absolute-pose model. `poseOf` answers each node's own, local
 *  pose. In a singular reader frame, dependencies in that frame are read as
 *  stored, and dependencies from other frames are read in world coordinates. */
export function depFrameRebase<TPose>(
  composition: PoseComposition<TPose> | undefined,
  reader: FramedNode,
  get: (id: NodeId) => FramedNode | undefined,
  poseOf: (id: NodeId) => TPose,
  definesFrame: (id: NodeId) => boolean,
): DependencyFrames<TPose> | null {
  if (composition === undefined || !composesFrames(composition)) return null;
  const adapter: PoseAdapter<TPose> = {
    getPose: (id) => poseOf(id as NodeId),
    getParent: (id) => get(id as NodeId)?.parent ?? null,
    definesFrame: (id) => definesFrame(id as NodeId),
  };
  const worldOf = (id: string | null): TPose | null => (id === null ? null : composeWorldPose(adapter, id, composition.compose));
  const frame = frameAtOrAbove(adapter, reader.parent ?? null);
  const carryOf = (depId: NodeId): DepCarry<TPose> | null => {
    const own = frameAtOrAbove(adapter, get(depId)?.parent ?? null);
    if (own === frame) return null;
    return {
      pose(pose) {
        const ownWorld = worldOf(own);
        const world = ownWorld === null ? pose : composition.compose(ownWorld, pose);
        const frameWorld = worldOf(frame);
        return frameWorld === null ? world : composition.decompose(frameWorld, world) ?? world;
      },
      by: () => frameChange(worldOf(own), worldOf(frame), composition),
    };
  };
  return {
    carryOf,
    worldToReader: () => frame === null ? null : frameChange(null, worldOf(frame), composition),
  };
}

/** The world-to-reader map for geometry read in the frame its children share. */
export function childReaderFrame<TPose>(
  adapter: PoseAdapter<TPose>, reader: NodeId, composition: PoseComposition<TPose>,
): Affine | null {
  if (!composesFrames(composition)) return null;
  const id = frameAtOrAbove(adapter, reader);
  if (id === null) return null;
  const frame = composeWorldPose(adapter, id, composition.compose);
  const intoWorld = frameAffineOf(composition.compose, frame);
  // A singular enclosing frame has no inverse to use for world-space copies.
  return intoWorld === null ? null : invert(intoWorld) ?? intoWorld;
}

/** The affine from the frame posed `from` in world to the one posed `to`, a
 *  `null` pose being the root frame; into world where `to` is singular, as the
 *  pose rebase falls back to. `null` where either pose is not a box. */
function frameChange<TPose>(from: TPose | null, to: TPose | null, composition: PoseComposition<TPose>): Affine | null {
  const out = from === null ? identity() : frameAffineOf(composition.compose, from);
  if (out === null || to === null) return out;
  const into = frameAffineOf(composition.compose, to);
  if (into === null) return null;
  const back = composition.decompose(to, to) === null ? null : invert(into);
  return back === null ? out : multiply(back, out);
}

const UNIT: Rect = { x: 0, y: 0, width: 1, height: 1 };

/** The affine taking a point stored in the frame posed `frame` to the frame
 *  that pose is in: where `compose` puts a unit box at the frame's origin, so
 *  it turns the content only where the composition does. `null` for a pose
 *  that is not a box. */
export function frameAffineOf<TPose>(compose: (parent: TPose, child: TPose) => TPose, frame: TPose): Affine | null {
  return isBox(frame) ? boxFrameOf(compose(frame, UNIT as TPose)) : null;
}

function isBox(pose: unknown): pose is Rect {
  const p = pose as Partial<Rect> | null;
  return typeof p === 'object' && p !== null
    && typeof p.x === 'number' && typeof p.y === 'number'
    && typeof p.width === 'number' && typeof p.height === 'number';
}

/**
 * `path`, drawn in the unturned box of a node posed at `from`, as it is drawn
 * in the box of `to`. Whatever turns the box is applied after, by whoever
 * paints it. A pose that is not a box leaves the path where it is.
 */
export function carryBoxPath(path: Path, from: unknown, to: unknown): Path {
  if (!isBox(from) || !isBox(to)) return path;
  if (from.x === to.x && from.y === to.y && from.width === to.width && from.height === to.height) return path;
  return carryPathBy(path, rectToRect(from.x, from.y, from.width, from.height, to.x, to.y, to.width, to.height));
}

/**
 * `path`, drawn in the unturned box of a node posed at `box` — where a painter
 * draws, and where a pose override's path is given — as that node is painted
 * posed at `at`: carried box to box, then turned by `at`. Where a derivation
 * reads it, beside `at` as the dependency's pose.
 */
export function pathAsPainted(path: Path, box: unknown, at: unknown): Path {
  if (!isBox(box) || !isBox(at)) return path;
  const fwd = poseFrameOf(at);
  const same = box.x === at.x && box.y === at.y && box.width === at.width && box.height === at.height;
  if (fwd === null && same) return path;
  const m = rectToRect(box.x, box.y, box.width, box.height, at.x, at.y, at.width, at.height);
  return carryPathBy(path, fwd === null ? m : multiply(fwd, m));
}

const PAINTED_CARRY: TransformPathOptions = { expandCorners: true };

/** `path` through `m`, keeping its parts. Painted and read every frame, and a
 *  derivation's memo compares the path it read by reference, so the copy is
 *  kept against it. */
export function carryPathBy(path: Path, m: Affine): Path {
  const key = m.join(',');
  let held = carried.get(path);
  const hit = held?.get(key);
  if (hit !== undefined) return hit;
  const parts = derivedPartsOf(path);
  const out = parts === undefined
    ? detached(transformPath(path, m, PAINTED_CARRY))
    : pathFromParts(parts.map((part) => ({ ...part, path: transformPath(part.path, m, PAINTED_CARRY) })))!;
  if (held === undefined) {
    held = new Map();
    carried.set(path, held);
  } else if (held.size >= CARRIED_PER_PATH) {
    held.delete(held.keys().next().value!);
  }
  held.set(key, out);
  return out;
}

/** `path` with commands and corners of its own: a transform shares its source's, and an in-place edit there would
 *  change a copy already handed out. */
function detached(path: Path): Path {
  if (path.kind !== 'polygon') return path;
  const commands = path.commands.slice();
  return path.corners === undefined
    ? { ...path, commands }
    : { ...path, commands, corners: path.corners.map((c) => (c ? { ...c } : null)) };
}

/** Copies kept per source path, one per matrix: readers in different frames each keep theirs, and a path carried
 *  under a matrix that changes every frame holds no more than this. */
const CARRIED_PER_PATH = 8;
const carried = new WeakMap<Path, Map<string, Path>>();

/** Drop geometry keyed by an override's path after in-place edits. */
export function markOverridePathEdited(path: Path): void {
  carried.delete(path);
  invalidatePathCorners(path);
  const parts = derivedPartsOf(path);
  if (parts === undefined) return;
  for (const part of parts) {
    carried.delete(part.path);
    invalidatePathCorners(part.path);
  }
}

import { transformPoint, multiply, poseFrameOf, type Affine, type PoseLinear } from '@weasel-js/geom';
import { UNION_OF_CHILDREN, statedFields, unionOfChildren, worldPoseOf, type NodeId, type Scene } from '@weasel-js/core';
import { isSymmetryGroup } from './group';
import { keepContentsPut, localPoseUnder } from './frames';

/** What {@link bakeSymmetry} did. */
export interface BakeResult {
  /** The plain group that replaced the symmetry group. */
  group: NodeId;
  /** Leaves whose pose is not a box, which kept their place but whose
   *  copies were not made. */
  skipped: NodeId[];
}

/** A box pose {@link carryPose} carries: its bounds and any turn or linear frame it already has. */
export interface BoxPose {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  transform?: PoseLinear;
}

const isBox = (pose: unknown): pose is BoxPose => {
  const p = pose as Partial<BoxPose> | null | undefined;
  return typeof p?.x === 'number' && typeof p.y === 'number'
    && typeof p.width === 'number' && typeof p.height === 'number';
};

/** Rounding left by a quarter turn's cosine, and `-0`, would otherwise reach a
 *  saved pose. */
const clean = (v: number): number => (Math.abs(v) < 1e-12 ? 0 : Math.abs(v - Math.round(v)) < 1e-12 ? Math.round(v) : v);

/** {@link clean} for one column of a linear frame, its rounding measured against the column's own length, so an
 *  authored scale too small for {@link clean}'s absolute bound is kept rather than made singular. */
function cleanColumn(x: number, y: number): [number, number] {
  const tiny = 1e-12 * Math.hypot(x, y);
  const one = (v: number): number => {
    if (Math.abs(v) <= tiny) return 0;
    const r = Math.round(v);
    return r !== 0 && Math.abs(v - r) < 1e-12 ? r : v;
  };
  return [one(x), one(y)];
}

const cleanLinear = (a: number, b: number, c: number, d: number): PoseLinear => [...cleanColumn(a, b), ...cleanColumn(c, d)];

/**
 * `pose` carried through `m`: the same box, centered where `m` takes its
 * center, and a frame that is `m`'s turn or mirror composed with the pose's
 * own. A frame wraps everything the node draws, so text, an image and a paint
 * laid out in the box all land where the live copy drew them.
 */
export function carryPose<P extends BoxPose>(pose: P, m: Affine): P {
  const frame = poseFrameOf(pose) ?? [1, 0, 0, 1, 0, 0];
  const [m0, m1, m2, m3] = multiply(m, frame);
  const [a, b, c, d] = cleanLinear(m0, m1, m2, m3);
  const [cx, cy] = transformPoint(m, pose.x + pose.width / 2, pose.y + pose.height / 2);
  const { rotation: _r, transform: _t, ...rest } = pose;
  const out = { ...rest, x: clean(cx - pose.width / 2), y: clean(cy - pose.height / 2) } as P;
  if (b === 0 && c === 0 && (a > 0 || d > 0)) {
    if (a !== 1 || d !== 1) out.transform = [a, 0, 0, d];
    return out;
  }
  const turn = Math.atan2(b, a);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  // What is left once the turn is taken back out: a mirror, or a skew the pose already had.
  const t = cleanLinear(cos * a + sin * b, -sin * a + cos * b, cos * c + sin * d, -sin * c + cos * d);
  out.rotation = turn;
  if (t[0] !== 1 || t[1] !== 0 || t[2] !== 0 || t[3] !== 1) out.transform = t;
  return out;
}

/**
 * Turn symmetry group `id` into a plain group holding its children and, for
 * every copy it drew, a real node: one undo step. A group nested inside that
 * draws copies, a symmetry group or any other, is baked first, so the copies
 * hold real nodes for its copies too. A copy keeps its leaf's data, and its pose is
 * carried through the copy's transform by {@link carryPose}; a leaf whose pose
 * is not a box is reported in `skipped`. Returns `null` when `id` is not a
 * symmetry group, and throws, changing nothing, when it is locked or when a node
 * it holds would sit in a singular frame once the group is replaced, where no
 * stored pose keeps it where it drew. A locked node inside bakes like
 * any other, and its copies are locked. In a scene that composes frames, every
 * node stays where it drew. The group's `layout` is not carried to the plain
 * group: the copies arrive in it as new children, and a layout would arrange
 * originals and copies alike away from where they drew.
 */
export function bakeSymmetry(scene: Scene<unknown, string, unknown>, id: NodeId, label = 'Bake symmetry'): BakeResult | null {
  if (!isSymmetryGroup(scene, id)) return null;
  if (scene.isLocked(id)) throw new Error(`bakeSymmetry: "${id}", a group holding it, or its layer is locked`);
  // A lock inside the group guards its nodes from edits; baking moves and copies them whole, locks included.
  return scene.batch(label, () => scene.unlocked(() => bakeInBatch(scene, id)));
}

function bakeInBatch(scene: Scene<unknown, string, unknown>, id: NodeId): BakeResult {
  const skipped: NodeId[] = [];
  for (const child of [...scene.childrenOf(id)]) {
    for (const inner of [...descendantGroups(scene, child)].reverse()) skipped.push(...bakeInBatch(scene, inner).skipped);
  }
  const group = scene.get(id)!;
  const copies = group.kind === 'group' && group.copiesFromPose
    ? group.copiesFromPose(worldPoseOf(scene, id, 'document'), group) ?? [] : [];
  const index = (group.parent === null ? scene.roots : scene.childrenOf(group.parent)).indexOf(id);
  const data = isSymmetryGroup(scene, id) ? withoutSymmetry(group.data) : group.data;
  const plain = scene.add({
    kind: 'group',
    layer: group.layer,
    pose: group.pose,
    data,
    parent: group.parent,
    index,
    ...statedFields(group),
    dependsOn: 'children',
    derivePose: scene.registry.derivePose?.[UNION_OF_CHILDREN] ?? unionOfChildren,
  });
  const children = [...scene.childrenOf(id)];
  const unplaced = keepContentsPut(scene, id, () => {
    for (const child of children) scene.move(child, plain);
  });
  // A bake promises every node stays where it drew; the scene's batch reverts what it did so far.
  if (unplaced.length > 0) {
    throw new Error(`bakeSymmetry: "${unplaced[0]}" would sit in a singular frame under the plain group, where it cannot stay where it drew`);
  }
  for (const m of copies) {
    const copyOf = new Map<NodeId, NodeId>();
    for (const child of children) copySubtree(scene, child, m, plain, skipped, copyOf);
    followCopies(scene, copyOf);
    for (const [from, sub] of copyOf) if (scene.get(from)?.locked === true) scene.setLocked(sub, true);
  }
  retarget(scene, id, plain);
  scene.remove(id);
  return { group: plain, skipped: [...new Set(skipped)] };
}

/** Point every node that derives from `from` at `to`, which stands in for it, so removing `from` takes none of them. */
function retarget(scene: Scene<unknown, string, unknown>, from: NodeId, to: NodeId): void {
  const dependents = [...scene.nodes.values()].filter((n) => Array.isArray(n.dependsOn) && n.dependsOn.includes(from));
  for (const n of dependents) scene.setDependsOn(n.id, (n.dependsOn as readonly NodeId[]).map((d) => (d === from ? to : d)));
}

/** A symmetry group's data less its spec, which a plain group has no use for. */
function withoutSymmetry(data: unknown): Record<string, unknown> {
  const { symmetry: _s, ...rest } = (data ?? {}) as Record<string, unknown>;
  return rest;
}

/** Every group at or under `id` that draws copies, a symmetry group or any other: each is baked before the copies
 *  around it are made, so a copy holds real nodes composed through both, never a live copier that would repeat in
 *  directions the outer copy did not turn or mirror. */
function descendantGroups(scene: Scene<unknown, string, unknown>, id: NodeId): NodeId[] {
  const out: NodeId[] = [];
  const walk = (n: NodeId): void => {
    const node = scene.get(n);
    if (node?.kind === 'group' && node.copiesFromPose) out.push(n);
    for (const c of scene.childrenOf(n)) walk(c);
  };
  walk(id);
  return out;
}

/**
 * Add `id` and everything under it, carried through `m`, under `parent`, noting each copy in `copyOf`. Each
 * copy keeps its node's kind, data, stated fields, derivations and copies, so a declared clip, a
 * unit scope and a mark's own children come with it; its pose goes through
 * {@link carryPose}, which carries what the node clips to as well, since a
 * clip is drawn in its node's pose. A node whose pose derives from its
 * children keeps that derivation and is placed by them, or at its carried pose when it has none.
 */
function copySubtree(
  scene: Scene<unknown, string, unknown>, id: NodeId, m: Affine, parent: NodeId, skipped: NodeId[], copyOf: Map<NodeId, NodeId>,
): void {
  const node = scene.get(id);
  if (!node) return;
  const derived = node.dependsOn !== undefined && node.derivePose !== undefined;
  const world = worldPoseOf(scene, id, 'document');
  // A derived pose is placed by what it derives from, and falls back to the carried one when that gives none.
  const carried = isBox(world) ? localPoseUnder(scene, carryPose(world, m), parent) : null;
  if (!derived && carried === null) {
    skipped.push(id);
    return;
  }
  const sub = scene.add({
    kind: node.kind,
    layer: node.layer,
    pose: carried ?? node.pose,
    data: node.data,
    parent,
    // Locked once its children are in, as core's copyOps does.
    ...withoutLock(statedFields(node)),
    ...(node.dependsOn !== undefined ? { dependsOn: node.dependsOn } : {}),
    ...(node.derivePose ? { derivePose: node.derivePose } : {}),
    ...(node.derivePath ? { derivePath: node.derivePath } : {}),
    ...(node.clipFromPose ? { clipFromPose: node.clipFromPose } : {}),
    ...(node.layout ? { layout: node.layout } : {}),
    ...(node.kind === 'group' && node.copiesFromPose ? { copiesFromPose: node.copiesFromPose } : {}),
  });
  copyOf.set(id, sub);
  for (const c of scene.childrenOf(id)) copySubtree(scene, c, m, sub, skipped, copyOf);
}

function withoutLock<T extends { locked?: boolean }>(fields: T): Omit<T, 'locked'> {
  const { locked: _l, ...rest } = fields;
  return rest;
}

/** Point each copy that derives from an id list at the copies made with it, and at the original of any that was not
 *  copied, as core's `copyOps` does. */
function followCopies(scene: Scene<unknown, string, unknown>, copyOf: ReadonlyMap<NodeId, NodeId>): void {
  for (const sub of copyOf.values()) {
    const deps = scene.get(sub)?.dependsOn;
    if (Array.isArray(deps) && deps.some((d) => copyOf.has(d))) scene.setDependsOn(sub, deps.map((d) => copyOf.get(d) ?? d));
  }
}

import { deepEqual } from '@weasel-js/registry';
import type { Affine, Point } from '@weasel-js/geom';
import {
  definesFrame, statedFields, worldPoseOf, type ClipFromPoseFn, type NodeClip, type NodeId, type Scene, type SceneNode,
} from '@weasel-js/core';
import { carryPose, isBox, type BoxPose } from './carry';
import { localPoseUnder } from './frames';

type AnyScene = Scene<unknown, string, unknown>;

/** One copy a bake makes of a symmetry group's contents. */
export interface CopyRun {
  /** The copy's transform, as the group drew it: in the shown world. */
  m: Affine;
  /** How far the shown world sits from the document where the copies go, a scroll's offset, taken back out of each
   *  carried pose so the copy draws where the live one did. */
  shift: Point;
  /** The layer of the group drawing the copy: a node on another parallax plane is not copied. */
  layer: string;
  /** Where every node the bake cannot copy is reported. */
  skipped: NodeId[];
}

/** Whether layers `a` and `b` draw in one plane: neither a parallax plane, or both the same one. A copy carried into
 *  another plane moves with the camera, which no stored pose reproduces. */
function samePlane(scene: AnyScene, a: string, b: string): boolean {
  if (a === b) return true;
  const plane = (l: string) => scene.layers.find((r) => r.id === l)?.parallax;
  return deepEqual(plane(a), plane(b));
}

/** `pose` moved back by `shift`: from where it shows to where it is stored. */
export function unshown<P extends BoxPose>(pose: P, shift: Point): P {
  return shift.x === 0 && shift.y === 0 ? pose : { ...pose, x: pose.x - shift.x, y: pose.y - shift.y };
}

/** How far `ids` show from where they are stored, read off the first of them with a box pose. */
export function shownShift(scene: AnyScene, ids: readonly NodeId[]): Point {
  for (const id of ids) {
    if (!definesFrame(scene.get(id)!)) continue;
    const shown = worldPoseOf(scene, id, 'shown');
    const doc = worldPoseOf(scene, id, 'document');
    if (isBox(shown) && isBox(doc)) return { x: shown.x - doc.x, y: shown.y - doc.y };
  }
  return { x: 0, y: 0 };
}

/** Store each node of `shown` where its pose there showed, `shift` taken back out, so it shows there still. */
export function keepShown(scene: AnyScene, shown: readonly (readonly [NodeId, unknown])[], shift: Point): void {
  for (const [n, pose] of shown) {
    const local = isBox(pose) ? localPoseUnder(scene, unshown(pose, shift), scene.get(n)?.parent ?? null) : null;
    if (local !== null) scene.setPose(n, local);
  }
}

/** What a symmetry group clips its contents with, as a node spec's fields: empty when it clips nothing. */
export function clipFieldsOf(group: SceneNode<unknown, string, unknown>): { clip?: NodeClip; clipFromPose?: ClipFromPoseFn<unknown> } {
  return {
    ...(group.clip !== undefined ? { clip: group.clip } : {}),
    ...(group.clipFromPose ? { clipFromPose: group.clipFromPose } : {}),
  };
}

/**
 * Add a group under `parent` drawn at `world`, a document pose, clipping as `group` does: one instance of a clipped
 * symmetry group's contents, the originals or one copy, clipped on its own as the live copy was. Its pose is stated,
 * never derived from its children, so the clip is not remade from what it holds; it keeps `group`'s `data.path`, which
 * an `outline` clip reads.
 */
export function addInstance(scene: AnyScene, group: SceneNode<unknown, string, unknown>, parent: NodeId, world: unknown): NodeId {
  const path: unknown = (group.data as { path?: unknown } | null | undefined)?.path;
  return scene.add({
    kind: 'group',
    layer: group.layer,
    pose: localPoseUnder(scene, world, parent) ?? world,
    data: path !== undefined ? { path } : {},
    parent,
    ...clipFieldsOf(group),
  });
}

/** Copy each of `ids` and everything under it, carried through `run.m`, under `parent`: each copy that derives from an
 *  id list follows the copies made with it, and a copy of a locked node is locked once its children are in. */
export function copyAll(scene: AnyScene, ids: readonly NodeId[], parent: NodeId, run: CopyRun): void {
  const copyOf = new Map<NodeId, NodeId>();
  for (const id of ids) copySubtree(scene, id, parent, run, copyOf);
  followCopies(scene, copyOf);
  for (const [from, sub] of copyOf) if (scene.get(from)?.locked === true) scene.setLocked(sub, true);
}

/**
 * Add `id` and everything under it, carried through `run.m`, under `parent`, noting each copy in `copyOf`. Each
 * copy keeps its node's kind, data, stated fields and derivations, so a declared clip, a
 * unit scope and a mark's own children come with it; its pose goes through
 * {@link carryPose} from where it shows, which carries what the node clips to as well, since a
 * clip is drawn in its node's pose. A node whose pose derives from its
 * children keeps that derivation and is placed by them, or at its carried pose when it has none.
 */
function copySubtree(scene: AnyScene, id: NodeId, parent: NodeId, run: CopyRun, copyOf: Map<NodeId, NodeId>): void {
  const node = scene.get(id);
  if (!node) return;
  if (!samePlane(scene, node.layer, run.layer)) {
    run.skipped.push(id);
    return;
  }
  const derived = node.dependsOn !== undefined && node.derivePose !== undefined;
  const world = worldPoseOf(scene, id, 'shown');
  // A derived pose is placed by what it derives from, and falls back to the carried one when that gives none.
  const carried = isBox(world) ? localPoseUnder(scene, unshown(carryPose(world, run.m), run.shift), parent) : null;
  if (!derived && carried === null) {
    run.skipped.push(id);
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
  });
  copyOf.set(id, sub);
  for (const c of scene.childrenOf(id)) copySubtree(scene, c, sub, run, copyOf);
}

function withoutLock<T extends { locked?: boolean }>(fields: T): Omit<T, 'locked'> {
  const { locked: _l, ...rest } = fields;
  return rest;
}

/** Point each copy that derives from an id list at the copies made with it, and at the original of any that was not
 *  copied. Core's `copyOps` stores such a copy plain instead, since 2026-12-25; a bake still keeps the link. */
function followCopies(scene: AnyScene, copyOf: ReadonlyMap<NodeId, NodeId>): void {
  for (const sub of copyOf.values()) {
    const deps = scene.get(sub)?.dependsOn;
    if (Array.isArray(deps) && deps.some((d) => copyOf.has(d))) scene.setDependsOn(sub, deps.map((d) => copyOf.get(d) ?? d));
  }
}

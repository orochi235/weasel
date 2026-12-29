/**
 * The container stencils a palette offers, what one becomes when it is drawn,
 * and the edits on one: adding a lane to a pool, and releasing a container's
 * members.
 */
import {
  RIGID_POSE_COMPOSITION, frameInverts, heldInFrame, localizeInScene, sameValue, poseFrame, reachesLocked, scenePoseAdapter, scenePoseFrame, type NodeId, type Op, type PoseComposition, type RectPose,
  type AnyScene, type CanDropIntoDep,
} from '@weasel-js/core';
import { diagramEdgeOf } from '../edgeTrait';
import { diagramLabelOf } from '../labelTrait';
import type { IconSpec } from '@weasel-js/icons';
import type { DiagramSceneData, NodeStyle } from '../dataTypes';
import { diagramThemeOf } from '../theme/resolve';
import { themeWrites, type ThemedNode, type ThemedScene } from '../theme/themeWrites';
import { DIAGRAM_THEME_KEY } from '../theme/types';
import { laneMiddle, MIN_LANE_SIZE, poolHeader, regionAxisOf } from './laneStack';
import { firstLaneTitles, firstLanes, poolHolding, regionSpecs, type ContainerBuildOptions } from './regionSpecs';
import { bodyBox, diagramContainerOf, regionHeaderOf, regionTitleId, type DiagramContainer } from './trait';
import * as ops from '@weasel-js/core/ops';
import { buildTurned, clickedPose } from '../uprightBuild';
import { regionLayoutView } from './regionLayoutView';
import { layoutEditBlocked } from './layoutLocks';

export type { ContainerBuildOptions };

/** What every container stencil carries, whichever its role. */
export interface ContainerStencilFields {
  id: string;
  label: string;
  /** Its tool's presentation `description`: what a palette's tooltip reads. */
  description?: string;
  size: { width: number; height: number };
  /** The glyph a palette draws on its button. */
  icon?: IconSpec;
  /** The title a new one is drawn with. Default `label`, and `'Pool'` for a pool. */
  title?: string;
}

/** A titled box a palette offers. Only a pool has lanes. */
export interface PlainContainerStencil extends ContainerStencilFields {
  role: 'container';
  axis?: never;
  lanes?: never;
}

/** A pool a palette offers. */
export interface PoolStencil extends ContainerStencilFields {
  role: 'pool';
  /** The axis its lanes stack along. Default `'y'`, rows. */
  axis?: 'x' | 'y';
  /** A new one's lanes, by title, in the order they stack. Default two, `Lane 1` and `Lane 2`. */
  lanes?: readonly string[];
}

/** One container a palette offers. */
export type ContainerStencil = PlainContainerStencil | PoolStencil;

export { CONTAINER_STENCILS } from '../stencils/containers';

/** A lane added to a pool that has some, along its stack. */
const NEW_LANE_SIZE = 120;

/** A zero-size box — a click rather than a drag — becomes the stencil's own size centered on it. */
function placedBounds(stencil: ContainerStencil, b: RectPose): RectPose {
  if (b.width > 0 && b.height > 0) return { ...b };
  return clickedPose(b, stencil.size);
}

/** The box a drawn `stencil` takes: `bounds`, or its own size where that is a click, a pool's grown to hold its lanes. */
export function containerBounds(stencil: ContainerStencil, bounds: RectPose): RectPose {
  const at = placedBounds(stencil, bounds);
  return stencil.role === 'pool' ? poolHolding(at, stencil.axis ?? 'y', firstLaneTitles(stencil.lanes).length) : at;
}

/** The style `stencil`'s own box and title are drawn in: a pool's is its lanes' header style, where there is one. */
export const regionStyleOf = (
  stencil: Pick<ContainerStencil, 'role'>, { style, laneStyles }: Pick<ContainerBuildOptions<string>, 'style' | 'laneStyles'>,
): NodeStyle | undefined => (stencil.role === 'pool' && laneStyles ? laneStyles.header : style);

/** The ops that insert `stencil` at `bounds`: the region and its title, and a
 *  pool's first lanes. Applied as one batch, they are one undo entry. */
export function containerBuild<TLayer extends string>(
  stencil: ContainerStencil,
  bounds: RectPose,
  opts: ContainerBuildOptions<TLayer>,
): { id: string; ops: Op[] } {
  const id = opts.newId();
  const axis = stencil.axis ?? 'y';
  const lanes = firstLaneTitles(stencil.lanes);
  const at = containerBounds(stencil, bounds);
  const title = stencil.title ?? (stencil.role === 'pool' ? 'Pool' : stencil.label);
  const style = regionStyleOf(stencil, opts);
  const build = (pose: RectPose) => [
    ...regionSpecs(stencil.role, axis, pose, title, {
      id, layer: opts.layer, parent: opts.parent ?? null, fontFamily: opts.fontFamily, ...(style ? { style } : {}),
    }),
    ...(stencil.role === 'pool' ? firstLanes(id, axis, pose, opts, lanes) : []),
  ];
  const label = `Insert ${stencil.label}`;
  // Built in one frame, upright where the scene composes frames; each lane and title is stored in its container's,
  // which turns them.
  const stored = buildTurned(at, id, opts.composition ?? RIGID_POSE_COMPOSITION, build);
  return { id, ops: stored.map((node) => ops.insert({ node, label })) };
}

/** The axis a pool stacks its lanes along: its layout's, else its header's, else rows. Pass the pool's node; a bare
 *  trait is read by its header alone. */
export const poolAxisOf = (pool: DiagramContainer | { data: unknown; layout?: unknown }): 'x' | 'y' =>
  ('data' in pool ? regionAxisOf(pool) : pool.header === undefined ? undefined : pool.header.side === 'top' ? 'x' : 'y') ?? 'y';

/** The lanes of `poolId`, in the order they stack. */
export function lanesOf(scene: AnyScene, poolId: string): NodeId[] {
  const pool = scene.get(poolId as NodeId);
  const trait = pool === undefined ? null : diagramContainerOf(pool);
  if (pool === undefined || trait?.role !== 'pool') return [];
  const axis = poolAxisOf(pool);
  const mid = (id: NodeId) => laneMiddle(axis, scene.get(id)!.pose as RectPose);
  return scene.childrenOf(pool.id)
    .filter((id) => diagramContainerOf(scene.get(id)!)?.role === 'lane')
    .sort((a, b) => mid(a) - mid(b));
}

const appendEligibility = new WeakMap<AnyScene, { version: number; pools: Map<string, boolean> }>();

/** Whether the pool has a layout and an invertible frame, and can arrange the new lane without touching a lock. */
export function canAddLane(scene: AnyScene, poolId: string, index?: number): boolean {
  if (index !== undefined) return addLaneAllowed(scene, poolId, index);
  const version = scene.getVersion();
  let cached = appendEligibility.get(scene);
  if (cached?.version !== version) appendEligibility.set(scene, cached = { version, pools: new Map() });
  const known = cached.pools.get(poolId);
  if (known !== undefined) return known;
  const allowed = addLaneAllowed(scene, poolId);
  cached.pools.set(poolId, allowed);
  return allowed;
}

function addLaneAllowed(scene: AnyScene, poolId: string, index?: number): boolean {
  let id = `${poolId}/new-lane`;
  while (scene.get(id as NodeId) !== undefined || scene.get(`${id}/title` as NodeId) !== undefined) id += '_';
  return laneAddition(scene, poolId, id, index) !== null;
}

/** The size along its stack that the first lane of `pool` takes: the room past any header there, at least
 *  {@link MIN_LANE_SIZE}. */
export function firstLaneSize(pool: { pose: unknown; data: unknown; layout?: unknown }): number {
  const axis = poolAxisOf(pool);
  const { width, height } = pool.pose as RectPose;
  const body = bodyBox({ x: 0, y: 0, width, height }, regionHeaderOf(pool) ?? poolHeader(axis));
  return Math.max(MIN_LANE_SIZE, axis === 'y' ? body.height : body.width);
}

/**
 * Add a lane to `poolId` before the lane at `index`, or at the end of the
 * stack when `index` is absent or past the last lane, as one history entry.
 * The pool grows to hold it; one with no lanes keeps its size, the lane filling it, unless it is shorter than the least
 * a lane can be. Returns the new lane's id, or null, changing
 * nothing, when the pool has no layout, its frame is singular, the layout refuses the lane, or the add would
 * move or restyle a locked node. Throws a `RangeError` for a negative or fractional `index`.
 */
export function addLane(scene: AnyScene, poolId: string, index?: number, style?: NodeStyle): string | null {
  const pool = scene.get(poolId as NodeId);
  if (pool === undefined || diagramContainerOf(pool)?.role !== 'pool') return null;
  if (index !== undefined && !(Number.isInteger(index) && index >= 0)) {
    throw new RangeError(`addLane: index ${index} is not a lane's place; pass a whole number from 0, or none for the end`);
  }
  if (scene.layoutOf(pool.id) === null || scene.isLocked(pool.id) || !frameInverts(scenePoseAdapter(scene), poolId, scene.composition)) return null;
  const id = scene.mintId() as string;
  const plan = laneAddition(scene, poolId, id, index, style);
  if (plan === null) return null;
  scene.batch('Add lane', () => {
    for (const spec of plan.specs) scene.add(spec as never);
    writeLaneStyles(scene, plan.styles);
  });
  return id;
}

function laneAddition(scene: AnyScene, poolId: string, id: string, index?: number, style?: NodeStyle) {
  const pool = scene.get(poolId as NodeId);
  if (pool === undefined || diagramContainerOf(pool)?.role !== 'pool' || scene.layoutOf(pool.id) == null || scene.isLocked(pool.id)) return null;
  if (index !== undefined && (!Number.isInteger(index) || index < 0)) return null;
  if (!frameInverts(scenePoseAdapter(scene), poolId, scene.composition)) return null;
  const axis = poolAxisOf(pool);
  const lanes = lanesOf(scene, poolId);
  // Laid out in the pool's own box, where a layout sees it.
  const frame = poseFrame(scenePoseAdapter(scene), scene.composition);
  const view = regionLayoutView(frame.world(pool.id) as RectPose, scene.composition as PoseComposition<RectPose>);
  if (view === null) return null;
  const inBox = (id: NodeId) => view.toStrategy(frame.world(id) as RectPose);
  const at = Math.min(index ?? lanes.length, lanes.length);
  const next = lanes[at];
  const previous = lanes[at - 1];
  const body = bodyBox(view.bounds, regionHeaderOf(pool) ?? poolHeader(axis));
  const first = lanes.length === 0;
  const size = first ? firstLaneSize(pool) : NEW_LANE_SIZE;
  const previousPose = previous === undefined ? undefined : inBox(previous);
  const nextPose = next === undefined ? undefined : inBox(next);
  const before = previousPose === undefined ? undefined : laneMiddle(axis, previousPose);
  const after = nextPose === undefined ? undefined : laneMiddle(axis, nextPose);
  const stackStart = axis === 'x' ? view.bounds.x : view.bounds.y;
  const middle = before === undefined ? (after ?? stackStart) - size / 2
    : after === undefined ? before + size / 2 : before / 2 + after / 2;
  const start = first ? body[axis] : middle - size / 2;
  const pose: RectPose = axis === 'y'
    ? { x: body.x, y: start, width: body.width, height: size }
    : { x: start, y: body.y, width: size, height: body.height };
  const titleId = regionTitleId(scene, poolId);
  const title = titleId === undefined ? undefined : scene.get(titleId)?.data as DiagramSceneData | undefined;
  const fontFamily = title?.style?.fontFamily ?? diagramThemeOf(scene).font.family;
  const specs = localizeInScene(scene, regionSpecs('lane', axis, pose, newLaneTitle(scene, lanes), {
    id, layer: pool.layer, parent: poolId, fontFamily, ...(style ? { style } : {}),
  }).map((spec) => ({ ...spec, pose: view.toWorld(spec.pose) })));
  const childIndex = next === undefined ? undefined : scene.childrenOf(pool.id).indexOf(next);
  const inserts = specs.map((spec) => spec.id === id && childIndex !== undefined ? { ...spec, index: childIndex } : spec);
  if (layoutEditBlocked(scene, { inserts: inserts as never })) return null;
  const shifted = lanes.slice(at);
  const order = [...lanes];
  order.splice(at, 0, id as NodeId);
  const added = inserts.map((spec) => ({ ...spec, parent: spec.parent ?? null }));
  const styles = laneSlotWrites(scene, pool.id, order, style === undefined ? [id, ...shifted] : shifted, added);
  return styles === null ? null : { specs: inserts, styles };
}

function laneSlotWrites(
  scene: AnyScene, pool: NodeId, order: readonly NodeId[], changed: readonly string[], added: readonly ThemedNode[] = [],
): ReadonlyMap<string, unknown> | null {
  if (changed.length === 0 || scene.doc.get(DIAGRAM_THEME_KEY) === undefined) return new Map();
  const newNodes = new Map(added.map((node) => [node.id, node]));
  const projected: ThemedScene = {
    get: (id) => newNodes.get(id) ?? scene.get(id),
    childrenOf: (id) => scene.childrenOf(id),
    laneOrderOf: (id) => id === pool ? order : undefined,
    renderOrderNodes: () => [...scene.renderOrderNodes(), ...added],
  };
  const writes = themeWrites(projected, diagramThemeOf(scene), new Set(changed));
  return [...writes.keys()].some((id) => !newNodes.has(id) && scene.isLocked(id as NodeId)) ? null : writes;
}

function writeLaneStyles(scene: AnyScene, writes: ReadonlyMap<string, unknown>): void {
  for (const [id, data] of writes) scene.update(id as NodeId, { data });
}

/** `Lane n` for the first `n` past the pool's lane count that none of `lanes` is titled. */
function newLaneTitle(scene: AnyScene, lanes: readonly NodeId[]): string {
  const taken = new Set(lanes.map((id) => {
    const title = regionTitleId(scene, id);
    return title === undefined ? undefined : (scene.get(title)?.data as { text?: unknown } | undefined)?.text;
  }));
  let n = lanes.length + 1;
  while (taken.has(`Lane ${n}`)) n++;
  return `Lane ${n}`;
}

/** The node a release lands members beside: `id`, or the pool around a lane. */
function releasedFrom(scene: AnyScene, id: NodeId): NodeId {
  const node = scene.get(id)!;
  const around = node.parent === null ? undefined : scene.get(node.parent);
  const lane = diagramContainerOf(node)?.role === 'lane';
  return lane && around !== undefined && diagramContainerOf(around)?.role === 'pool' ? around.id : id;
}

/** Whether `canDropInto` lets `members` land in `parent` while `leaving`, when given, leave it. Edges and labels are drawn from what they are attached to
 *  and never asked about; the top level takes anything. */
function landsIn(
  scene: AnyScene, parent: NodeId | null, members: readonly NodeId[], canDropInto: CanDropIntoDep | undefined, leaving?: readonly string[],
): boolean {
  if (canDropInto === undefined || parent === null) return true;
  const moving = members.filter((m) => {
    const node = scene.get(m)!;
    return diagramEdgeOf(node) === null && diagramLabelOf(node) === null;
  });
  return moving.length === 0 || canDropInto(parent as string, moving, leaving) === true;
}

/** What releasing container `id` writes: each member, moved to `parent` at `index` on, with the poses of nodes stored in the frame that leaves rebased.
 *  Null when there is nothing to release: `id` is no container, the release would write a locked node, a
 *  member would land in a singular frame and could not keep its place, or `canDropInto` refuses the members
 *  where they would land. */
function releasePlan(scene: AnyScene, id: string, canDropInto?: CanDropIntoDep) {
  const node = scene.get(id as NodeId);
  const trait = node === undefined ? null : diagramContainerOf(node);
  if (node === undefined || trait === null) return null;
  const membersOf = (c: NodeId) => {
    const title = regionTitleId(scene, c);
    return scene.childrenOf(c).filter((m) => m !== title);
  };
  const isLane = (m: NodeId) => diagramContainerOf(scene.get(m)!)?.role === 'lane';
  const members = trait.role === 'pool' ? membersOf(node.id).flatMap((m) => (isLane(m) ? membersOf(m) : [m])) : membersOf(node.id);
  const beside = releasedFrom(scene, node.id);
  let styles: ReadonlyMap<string, unknown> | null = new Map();
  if (beside !== node.id) {
    const lanes = lanesOf(scene, beside);
    const at = lanes.indexOf(node.id);
    styles = laneSlotWrites(scene, beside, lanes.filter((id) => id !== node.id), lanes.slice(at + 1));
    if (styles === null) return null;
  }
  const parent = scene.get(beside)!.parent;
  if (parent !== null && members.length > 0 && scene.isLocked(parent)) return null;
  // A lane's pool stays, so only a region released beside itself leaves its parent.
  if (!landsIn(scene, parent, members, canDropInto, beside === node.id ? [node.id] : undefined)) return null;
  // A lane's members go just past the pool, which stays and would draw over them; a container's take its place.
  const index = (parent === null ? scene.roots : scene.childrenOf(parent)).indexOf(beside) + (beside === node.id ? 0 : 1);
  // Read where each draws before the first move: it is stored in a frame that is about to go.
  const frame = scenePoseFrame(scene);
  const adapter = scenePoseAdapter(scene);
  const rebased = new Map<NodeId, unknown>();
  for (const member of members) {
    const held = adapter.definesFrame?.(member) === false ? heldInFrame(scene, member) : [];
    for (const id of [member, ...held]) {
      const local = frame.localUnder(parent, frame.world(id));
      if (local === null) return null;
      rebased.set(id, local);
    }
  }
  const removes = scene.removalClosure([node.id], { keep: members });
  if (removes.some((id) => scene.isLocked(id)) || reachesLocked(scene, members)) return null;
  const moves = members.map((m, offset) => ({ id: m, parent, index: index + offset }));
  if (layoutEditBlocked(scene, { removes, moves, poses: rebased })) return null;
  return { id: node.id, members, parent, index, rebased, styles };
}

/** Whether {@link releaseMembers} would change anything for `id`. */
export function canReleaseMembers(scene: AnyScene, id: string, canDropInto?: CanDropIntoDep): boolean {
  return releasePlan(scene, id, canDropInto) !== null;
}

/**
 * Remove container `id` and keep its members, which take its place in its
 * parent, as one history entry. A pool's members are its lanes' members and
 * anything else it holds, and a lane's go past its pool. Connectors on what is removed go with it.
 * Nothing changes when that parent's frame is singular, where the members
 * could not keep their places, when the release would write a locked node, or
 * when the destination layout or `canDropInto` (the scene's `canDropInto` dep) refuses the members.
 */
export function releaseMembers(scene: AnyScene, id: string, canDropInto?: CanDropIntoDep): void {
  const plan = releasePlan(scene, id, canDropInto);
  if (plan === null) return;
  const { members, parent, index, rebased } = plan;
  scene.batch('Release members', () => {
    members.forEach((m, k) => scene.move(m, parent, index + k));
    for (const [id, pose] of rebased) {
      if (!sameValue(scene.get(id)!.pose, pose)) scene.setPose(id, pose);
    }
    scene.remove(plan.id);
    writeLaneStyles(scene, plan.styles);
  });
}

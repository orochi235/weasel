/**
 * The container stencils a palette offers, what one becomes when it is drawn,
 * and the edits on one: adding a lane to a pool, and releasing a container's
 * members.
 */
import {
  RIGID_POSE_COMPOSITION, composesFrames, frameInverts, localizeInScene, poseFrame, reachesLocked, scenePoseAdapter, scenePoseFrame, type NodeId, type Op, type RectPose,
  type AnyScene, type CanDropIntoDep,
} from '@weasel-js/core';
import { diagramEdgeOf } from '../edgeTrait';
import { diagramLabelOf } from '../labelTrait';
import type { IconSpec } from '@weasel-js/icons';
import type { NodeStyle } from '../dataTypes';
import { diagramThemeOf } from '../theme/resolve';
import { themeWrites, type ThemedScene } from '../theme/themeWrites';
import { DIAGRAM_THEME_KEY } from '../theme/types';
import { laneMiddle, MIN_LANE_SIZE, poolHeader, regionAxisOf, stackedLanes } from './laneStack';
import { firstLaneTitles, firstLanes, poolHolding, regionSpecs, type ContainerBuildOptions } from './regionSpecs';
import { bodyBox, diagramContainerOf, regionHeaderOf, titleIdOf, type DiagramContainer } from './trait';
import { EPS } from '@weasel-js/geom';
import * as ops from '@weasel-js/core/ops';
import { buildTurned, clickedPose } from '../uprightBuild';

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
      id, layer: opts.layer, parent: opts.parent ?? null, ...(style ? { style } : {}),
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

/** Pool `pool`'s own box, where its layout lays its lanes out: the box in world, the box at the origin, and where a
 *  node sits in it. As the document holds them, unscrolled, which is what the layout reads and an add writes. Upright
 *  where poses do not compose. */
function poolBox(scene: AnyScene, pool: { id: NodeId; pose: unknown }) {
  const frame = poseFrame(scenePoseAdapter(scene), scene.composition);
  const world = frame.world(pool.id) as RectPose;
  const box = composesFrames(scene.composition) ? world : { x: world.x, y: world.y, width: world.width, height: world.height };
  const { width, height } = pool.pose as RectPose;
  const local: RectPose = { x: 0, y: 0, width, height };
  const inBox = (id: NodeId) => RIGID_POSE_COMPOSITION.decompose(box, frame.world(id) as RectPose);
  return { box, local, inBox };
}

/** Whether restacking pool `poolId` would write a locked node: the pool, its title, a lane of `kept` (which lead the
 *  stack) not already where the stack puts it, or a lane of `moved` or anything one of those holds. */
export function restackLocked(scene: AnyScene, poolId: NodeId, kept: readonly NodeId[], moved: readonly NodeId[]): boolean {
  const pool = scene.get(poolId);
  const trait = pool === undefined ? null : diagramContainerOf(pool);
  if (pool === undefined || trait === null) return false;
  if ([poolId, titleIdOf(poolId)].some((id) => scene.isLocked(id as NodeId))) return true;
  const axis = poolAxisOf(pool);
  const { box, local, inBox } = poolBox(scene, pool);
  const at = kept.map(inBox);
  // A lane's place in the pool is read back through its world pose, so it carries rounding as large as the pool's.
  const scale = Math.max(1, Math.abs(box.x) + box.width, Math.abs(box.y) + box.height);
  const near = (a: number, b: number) => Math.abs(a - b) <= EPS * scale;
  // Sized as the pool's layout writes them, at least MIN_LANE_SIZE.
  const sizes = kept.map((id, k) => ({ id: id as string, size: Math.max(MIN_LANE_SIZE, (axis === 'y' ? at[k]?.height : at[k]?.width) ?? 0) }));
  const stacked = stackedLanes(axis, local, regionHeaderOf(pool) ?? poolHeader(axis), sizes);
  const shifted = kept.filter((id, k) => {
    const p = at[k];
    const to = stacked.get(id)!;
    return p == null || !near(p.x, to.x) || !near(p.y, to.y) || !near(p.width, to.width) || !near(p.height, to.height);
  });
  return reachesLocked(scene as never, [...shifted, ...moved]);
}

/** Whether {@link addLane} at `index` would add one: `poolId` is a pool, its frame is not singular, so a lane can be
 *  placed in it, and the add would write no locked node. */
export function canAddLane(scene: AnyScene, poolId: string, index?: number): boolean {
  const pool = scene.get(poolId as NodeId);
  if (pool === undefined || diagramContainerOf(pool)?.role !== 'pool') return false;
  if (!frameInverts(scenePoseAdapter(scene), poolId, scene.composition)) return false;
  const lanes = lanesOf(scene, poolId);
  const at = index === undefined ? lanes.length : Math.min(index, lanes.length);
  return !restackLocked(scene, pool.id, lanes.slice(0, at), lanes.slice(at));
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
 * nothing, when `poolId` is not a pool, its frame is singular, so no lane could be placed in it, or the add would
 * move or restyle a locked node. Throws a `RangeError` for a negative or fractional `index`.
 */
export function addLane(scene: AnyScene, poolId: string, index?: number, style?: NodeStyle): string | null {
  const pool = scene.get(poolId as NodeId);
  if (pool === undefined || diagramContainerOf(pool)?.role !== 'pool') return null;
  if (index !== undefined && !(Number.isInteger(index) && index >= 0)) {
    throw new RangeError(`addLane: index ${index} is not a lane's place; pass a whole number from 0, or none for the end`);
  }
  if (!canAddLane(scene, poolId, index)) return null;
  const axis = poolAxisOf(pool);
  const lanes = lanesOf(scene, poolId);
  // Laid out in the pool's own box, where a layout sees it.
  const { box, local: b, inBox } = poolBox(scene, pool);
  const at = index === undefined || index >= lanes.length ? null : inBox(lanes[index]!);
  const boundary = at !== null ? (axis === 'y' ? at.y : at.x) : axis === 'y' ? b.y + b.height : b.x + b.width;
  const body = bodyBox(b, regionHeaderOf(pool) ?? poolHeader(axis));
  const first = lanes.length === 0;
  const size = first ? firstLaneSize(pool) : NEW_LANE_SIZE;
  // A first lane fills the body; another is centered on the boundary it goes in at, as the stack orders lanes by
  // where they sit.
  const start = first ? body[axis] : boundary - size / 2;
  const pose: RectPose = axis === 'y'
    ? { x: body.x, y: start, width: body.width, height: size }
    : { x: start, y: body.y, width: size, height: body.height };
  const id = scene.mintId() as string;
  const specs = localizeInScene(scene, regionSpecs('lane', axis, pose, newLaneTitle(scene, lanes), {
    id, layer: pool.layer, parent: poolId, ...(style ? { style } : {}),
  }).map((spec) => ({ ...spec, pose: RIGID_POSE_COMPOSITION.compose(box, spec.pose) })));
  scene.batch('Add lane', () => {
    for (const spec of specs) scene.add(spec as never);
    // A themed scene colors the lanes as a theme change would, by their places in the stack: those after the new
    // one, which it moved along one, and the new one unless it was given a style.
    if (scene.doc.get(DIAGRAM_THEME_KEY) !== undefined) {
      const moved = index === undefined ? [] : lanes.slice(index);
      const writes = themeWrites(scene as unknown as ThemedScene, diagramThemeOf(scene), new Set(style === undefined ? [id, ...moved] : moved));
      for (const [at, data] of writes) scene.update(at as never, { data } as never);
    }
  });
  return id;
}

/** `Lane n` for the first `n` past the pool's lane count that none of `lanes` is titled. */
function newLaneTitle(scene: AnyScene, lanes: readonly NodeId[]): string {
  const taken = new Set(lanes.map((id) => (scene.get(titleIdOf(id) as NodeId)?.data as { text?: unknown } | undefined)?.text));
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

/** What releasing container `id` writes: each member, moved to `parent` at `index` on, stored at its `locals`.
 *  Null when there is nothing to release: `id` is no container, the release would write a locked node, a
 *  member would land in a singular frame and could not keep its place, or `canDropInto` refuses the members
 *  where they would land. */
function releasePlan(scene: AnyScene, id: string, canDropInto?: CanDropIntoDep) {
  const node = scene.get(id as NodeId);
  const trait = node === undefined ? null : diagramContainerOf(node);
  if (node === undefined || trait === null || reachesLocked(scene as never, [node.id])) return null;
  const membersOf = (c: NodeId) => scene.childrenOf(c).filter((m) => m !== titleIdOf(c as string));
  const isLane = (m: NodeId) => diagramContainerOf(scene.get(m)!)?.role === 'lane';
  const members = trait.role === 'pool' ? membersOf(node.id).flatMap((m) => (isLane(m) ? membersOf(m) : [m])) : membersOf(node.id);
  const beside = releasedFrom(scene, node.id);
  // A lane's pool restacks the lanes left: it, its title, and each lane it moves are written too.
  if (beside !== node.id) {
    const lanes = lanesOf(scene, beside);
    const at = lanes.indexOf(node.id);
    if (restackLocked(scene, beside, lanes.slice(0, at), lanes.slice(at + 1))) return null;
  }
  const parent = scene.get(beside)!.parent;
  // A lane's pool stays, so only a region released beside itself leaves its parent.
  if (!landsIn(scene, parent, members, canDropInto, beside === node.id ? [node.id] : undefined)) return null;
  // A lane's members go just past the pool, which stays and would draw over them; a container's take its place.
  const index = (parent === null ? scene.roots : scene.childrenOf(parent)).indexOf(beside) + (beside === node.id ? 0 : 1);
  // Read where each draws before the first move: it is stored in a frame that is about to go.
  const frame = scenePoseFrame(scene);
  const locals = members.map((m) => frame.localUnder(parent, frame.world(m)));
  if (locals.some((p) => p === null)) return null;
  return { id: node.id, members, parent, index, locals };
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
 * when `canDropInto` (the scene's `canDropInto` dep) refuses the members that parent.
 */
export function releaseMembers(scene: AnyScene, id: string, canDropInto?: CanDropIntoDep): void {
  const plan = releasePlan(scene, id, canDropInto);
  if (plan === null) return;
  const { members, parent, index, locals } = plan;
  scene.batch('Release members', () => {
    members.forEach((m, k) => {
      scene.move(m, parent, index + k);
      scene.setPose(m, locals[k]);
    });
    scene.remove(plan.id);
  });
}

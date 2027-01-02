/**
 * What `DiagramView` installs for `onEditContainer`: the container actions
 * with every commit swapped for a report, and the header double-click.
 */
import { isDiagramBody } from './bodyNode';
import type { Contribution, RectPose, SurfaceContribution, AnyScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { worldWith } from './worldWith';
import { createDiagramContainersContribution, laneResizeFrame, type LaneResize } from './containers/containerActions';
import { createEditContainerTitleAction, editContainerTitleBinding } from './containers/containerTitle';
import { poolLanesOf } from './containers/laneBoundaryLayer';
import { firstLaneSize } from './containers/containerStencils';
import { diagramContainerOf, keepsLaidOutSize } from './containers/trait';
import { DEFAULT_LANE_SIZE } from './dataTypes';
import { laneList, type ContainerEdit } from './regionSync';
import type { NodeMove } from './sceneSync';

/** Where region edits and the moves they bring about are reported. */
export interface RegionReports {
  onEditContainer?: ((edit: ContainerEdit) => void) | undefined;
  onMove?: ((moves: readonly NodeMove[], routes: readonly never[]) => void) | undefined;
}

/**
 * A lane resize as reports: the pool's lanes with the one resized, and, for
 * what the lanes after it carry, a node's move or a boxed region's box.
 */
export function laneResizeReports(scene: AnyScene, resize: LaneResize): { lanes: ContainerEdit; moves: NodeMove[]; boxes: ContainerEdit[] } | null {
  const pool = poolLanesOf(scene, resize.poolId);
  const index = pool?.lanes.findIndex((l) => l.id === resize.laneId) ?? -1;
  if (pool === null || index < 0) return null;
  const lanes = laneList(scene, pool.id).map((l) => (l.id === resize.laneId ? { ...l, size: resize.size } : l));
  // Reported in world: what a later lane carries moves with it, written or not.
  const after = worldWith(scene, laneResizeFrame(scene, pool, index, resize.size));
  const before = worldWith(scene);
  const carried = pool.lanes.slice(index + 1).flatMap((lane) => descendantsOf(scene, lane.id)).filter((id) => {
    const [to, was] = [after(id) as RectPose, before(id) as RectPose];
    return to.x !== was.x || to.y !== was.y;
  });
  return { lanes: { kind: 'lanes', pool: pool.id, lanes }, ...standingReports(scene, carried, after) };
}

/** Each of `ids` where `at` stands it, in world: a body as a node move, a region with a box of its own as a box edit.
 *  A lane is its pool's to report, and a fitted container's box is its members'. */
function standingReports(scene: AnyScene, ids: readonly string[], at: (id: string) => unknown): { moves: NodeMove[]; boxes: ContainerEdit[] } {
  const moves: NodeMove[] = [];
  const boxes: ContainerEdit[] = [];
  for (const id of ids) {
    const node = scene.get(id as NodeId);
    if (node === undefined) continue;
    const { x, y, width, height } = at(id) as RectPose;
    const region = diagramContainerOf(node);
    if (region !== null) {
      if (region.role !== 'lane' && region.fitted !== true) boxes.push({ kind: 'box', id, box: { x, y, width, height } });
    } else if (isDiagramBody(node)) moves.push({ id, x, y });
  }
  return { moves, boxes };
}

/** Where everything region `id` holds stands, which releasing it keeps: a member layout placed has no place of its
 *  own in the data, and would be placed afresh once the region is gone. */
export const releaseReports = (scene: AnyScene, id: string): { moves: NodeMove[]; boxes: ContainerEdit[] } =>
  standingReports(scene, descendantsOf(scene, id), worldWith(scene));

/** The contributions that report region edits through `reports`: the lanes', which carries their layer, and the title's. */
export function regionEditing(
  scene: AnyScene,
  selected: () => readonly string[],
  reports: { readonly current: RegionReports },
): SurfaceContribution[] {
  const edit = (e: ContainerEdit) => reports.current.onEditContainer?.(e);
  const containers = createDiagramContainersContribution({
    scene,
    selected,
    commitResize: (resize) => {
      const out = laneResizeReports(scene, resize);
      if (out === null) return;
      edit(out.lanes);
      for (const box of out.boxes) edit(box);
      if (out.moves.length > 0) reports.current.onMove?.(out.moves, []);
    },
    commitAddLane: (poolId) => {
      const held = laneList(scene, poolId);
      const lanes = [...held, { id: scene.mintId() as string, size: held.length === 0 ? firstSize(scene, poolId) : DEFAULT_LANE_SIZE }];
      edit({ kind: 'lanes', pool: poolId, lanes });
    },
    commitRelease: (id) => {
      const { moves, boxes } = releaseReports(scene, id);
      if (moves.length > 0) reports.current.onMove?.(moves, []);
      for (const box of boxes) edit(box);
      edit({ kind: 'release', id });
    },
  });
  const title: Contribution = {
    id: 'weasel-diagram-container-title',
    eligibility: { always: true },
    actions: [createEditContainerTitleAction((id) => edit({ kind: 'title', id }))],
    bindings: [editContainerTitleBinding()],
  };
  return [containers, title];
}

/** The size a first lane is reported at: what fills a pool somebody sized, else the default. */
function firstSize(scene: AnyScene, poolId: string): number {
  const pool = scene.get(poolId as NodeId)!;
  return keepsLaidOutSize(diagramContainerOf(pool)!, pool.pose as RectPose) ? DEFAULT_LANE_SIZE : firstLaneSize(pool);
}

/** Every node under `id`, each after its parent. */
function descendantsOf(scene: AnyScene, id: string): string[] {
  const out: string[] = [];
  for (const c of scene.childrenOf(id as NodeId)) out.push(c as string, ...descendantsOf(scene, c as string));
  return out;
}

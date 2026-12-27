/**
 * The container actions: dragging the boundary after a lane resizes it, the
 * add-lane button adds one at the end of the stack, and Release members
 * removes a container and keeps what it holds. The two lane gestures take a
 * swappable commit; the default writes the scene.
 */
import {
  ActionDisabledReason,
  defineAction,
  carriedDescendants,
  composesFrames,
  RIGID_POSE_COMPOSITION,
  sceneCarrySource,
  poseFrame,
  scenePoseAdapter,
  type PoseComposition,
  type Action,
  type CanDropIntoDep,
  type SurfaceContribution,
  type InvocationCtx,
  type NodeId,
  type OngoingHandle,
  type RectPose,
} from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { boxFrameOf, transformPoint } from '@weasel-js/geom';
import { createClaimPressAction, claimPressBindings } from '../connect';
import type { NodeStyle } from '../dataTypes';
import { DIAGRAM_THEME_KEY } from '../theme/types';
import { addLane, canAddLane, canReleaseMembers, lanesOf, releaseMembers } from './containerStencils';
import { laneBodyStyle } from './regionSpecs';
import {
  LANE_AFFORDANCE_KIND, LANE_LAYER_ID, createLaneLayer, laneGrowth, laneResizeLocked, laneScratchOf, poolLanesOf, resizableLane, type LaneLayerOptions,
  type PoolLanes,
} from './laneBoundaryLayer';
import { MIN_LANE_SIZE } from './laneStack';
import { titleInFrame } from './titlePose';
import { diagramContainerOf, regionHeaderOf, titleIdOf } from './trait';
import type { AnyScene } from '@weasel-js/core';
import type {} from '../actionParamSchema';

/** The action that drags a lane's boundary. */
export const RESIZE_LANE_ACTION_ID = 'diagram.resizeLane';
/** The action the add-lane button runs. */
export const ADD_LANE_ACTION_ID = 'diagram.addLane';
/** The command that removes the selected containers and keeps their members. */
export const RELEASE_MEMBERS_ACTION_ID = 'diagram.releaseMembers';
const GRAB_LANE_ACTION_ID = 'diagram.grabLane';

/** A lane resized: its new size along its pool's stack. */
export interface LaneResize {
  poolId: string;
  laneId: string;
  size: number;
}

/** The default commit: every pose {@link laneResizeFrame} previews, as one history entry labeled "Resize lane". The
 *  pool's layout stacks lanes by where they sit, so the later ones are written where they go rather than left for
 *  it to find. A size below {@link MIN_LANE_SIZE} is raised to it, a resize that would write a locked node writes
 *  nothing, and a size that is not a finite number throws a `RangeError`. */
export function commitLaneResizeToScene(resize: LaneResize, ctx: InvocationCtx): void {
  const scene = ctx.deps.scene as AnyScene | undefined;
  if (scene !== undefined) writeLaneResize(scene, resize);
}

function writeLaneResize(scene: AnyScene, resize: LaneResize): void {
  if (!Number.isFinite(resize.size)) throw new RangeError(`commitLaneResizeToScene: size ${resize.size} is not a finite number`);
  const pool = poolLanesOf(scene, resize.poolId);
  const index = pool?.lanes.findIndex((l) => l.id === resize.laneId) ?? -1;
  if (pool === null || index < 0 || laneResizeLocked(scene, pool, index)) return;
  const frame = laneResizeFrame(scene, pool, index, Math.max(MIN_LANE_SIZE, resize.size));
  scene.batch('Resize lane', () => {
    for (const [id, pose] of frame) scene.setPose(id as NodeId, pose);
  });
}

/** `r` grown along `axis` by `by`, its start corner kept where it draws in the frame it is stored in. */
function grownFrom(r: RectPose, axis: 'x' | 'y', by: number): RectPose {
  const grown = axis === 'y' ? { ...r, height: r.height + by } : { ...r, width: r.width + by };
  const [ax, ay] = transformPoint(boxFrameOf(r)!, 0, 0);
  const [bx, by2] = transformPoint(boxFrameOf(grown)!, 0, 0);
  return { ...grown, x: grown.x + ax - bx, y: grown.y + ay - by2 };
}

/** Where everything stands with the lane at `index` of `pool` resized to `size`, as stored: the lane, its title,
 *  the pool and its title, and every later lane with what it holds. The pool's start edge stays where it draws. */
export function laneResizeFrame(scene: AnyScene, pool: PoolLanes, index: number, size: number): Map<string, RectPose> {
  const { axis } = pool;
  const pc = scene.composition as PoseComposition<RectPose>;
  // As the document holds it: mid-drag the scene shows the last preview, which this frame replaces.
  const frame = poseFrame(scenePoseAdapter(scene as never), pc);
  const along = (r: RectPose) => (axis === 'y' ? r.height : r.width);
  const shift = (r: RectPose, by: number): RectPose => (axis === 'y' ? { ...r, y: r.y + by } : { ...r, x: r.x + by });
  // The box a region lays its children out in. A layout sees a region upright where poses do not compose.
  const boxOf = (w: RectPose): RectPose => (composesFrames(pc) ? w : { x: w.x, y: w.y, width: w.width, height: w.height });
  const worldOf = (id: string, stored: RectPose): RectPose => {
    const parent = frame.parentWorld(id as NodeId) as RectPose | null;
    return parent === null ? stored : pc.compose(parent, stored);
  };
  const storedUnder = (id: string, w: RectPose, world: RectPose): RectPose | null =>
    pc.decompose(frame.childFrame(id as NodeId, w) as RectPose, world);
  const lane = pool.lanes[index]!;
  const d = size - along(lane.pose);
  const out = new Map<string, RectPose>();
  const placeTitle = (id: string, stored: RectPose, w: RectPose) => {
    const node = scene.get(id as NodeId);
    if (node === undefined || scene.get(titleIdOf(id) as NodeId) === undefined) return;
    const title = storedUnder(id, w, RIGID_POSE_COMPOSITION.compose(boxOf(w), titleInFrame(stored, regionHeaderOf(node))));
    if (title !== null) out.set(titleIdOf(id), title);
  };
  const poolStored = grownFrom(pool.pose, axis, d);
  const poolWorld = worldOf(pool.id, poolStored);
  const box = boxOf(frame.world(pool.id as NodeId) as RectPose);
  const nextBox = boxOf(poolWorld);
  // A lane moved in its pool's own axes, and stored back in the frame it is stored in.
  const moveLane = (id: string, edit: (inPool: RectPose) => RectPose): RectPose | null => {
    const inPool = RIGID_POSE_COMPOSITION.decompose(box, frame.world(id as NodeId) as RectPose);
    if (inPool === null) return null;
    const world = RIGID_POSE_COMPOSITION.compose(nextBox, edit(inPool));
    return storedUnder(pool.id, poolWorld, world);
  };
  const laneStored = moveLane(lane.id, (r) => grownFrom(r, axis, d));
  if (laneStored === null) return out;
  out.set(lane.id, laneStored);
  placeTitle(lane.id, laneStored, worldOf(lane.id, laneStored));
  out.set(pool.id, poolStored);
  placeTitle(pool.id, poolStored, poolWorld);
  const [ox, oy] = transformPoint(boxFrameOf(box)!, 0, 0);
  const [sx, sy] = transformPoint(boxFrameOf(box)!, axis === 'x' ? d : 0, axis === 'y' ? d : 0);
  for (const later of pool.lanes.slice(index + 1)) {
    const at = moveLane(later.id, (r) => shift(r, d));
    if (at === null) continue;
    out.set(later.id, at);
    const carried = carriedDescendants(sceneCarrySource(scene), later.id as NodeId, (p) => {
      const r = p as RectPose;
      return { ...r, x: r.x + sx - ox, y: r.y + sy - oy };
    });
    for (const [id, p] of carried) out.set(id, p as RectPose);
  }
  return out;
}

/** Options for the container actions. */
export interface LaneActionOptions extends LaneLayerOptions {
  /** The scene the lane layer draws, the actions check and preview against, and the default commits write. */
  scene: AnyScene;
  /** The selected ids, which Release members reads. */
  selected?: () => readonly string[];
  /** Defaults to writing what {@link commitLaneResizeToScene} writes, to `scene`. */
  commitResize?: (resize: LaneResize, ctx: InvocationCtx) => void;
  /** Defaults to `addLane` on `scene`, at the end of the stack. */
  commitAddLane?: (poolId: string, ctx: InvocationCtx) => void;
  /** The lane bodies the default add-lane commit styles a new lane by, in turn by its place, in a scene with no
   *  diagram theme; pass `containerBuild`'s `laneStyles`. Absent, a new lane takes `diagramScene`'s node style. */
  laneStyles?: { readonly bodies: readonly NodeStyle[] };
  /** Runs for each selected region in place of `releaseMembers`, all in one history entry; a lane whose pool is
   *  also selected, or a region an earlier call left with nothing to release, is passed over. */
  commitRelease?: (id: string) => void;
}

/** The `diagram.resizeLane` action: an ongoing drag moving one lane's far boundary. */
export function createLaneResizeAction(opts: LaneActionOptions): Action {
  const commit = opts.commitResize ?? ((resize: LaneResize) => writeLaneResize(opts.scene, resize));
  return {
    id: RESIZE_LANE_ACTION_ID,
    label: 'Resize lane',
    group: 'diagram',
    requires: ['scene'],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const { scene } = opts;
        const pressed = laneScratchOf(ctx.drag?.affordance);
        if (pressed?.laneId === undefined) return {};
        const { poolId, laneId } = pressed;
        const found = resizableLane(scene, poolId, laneId);
        if (found === null) return {};
        const { axis } = found.pool;
        const lane = found.pool.lanes[found.index]!;
        const start = axis === 'y' ? lane.pose.height : lane.pose.width;
        const press: Vec2 = ctx.drag?.start ?? ctx.world;
        const sizeAt = (at: Vec2) => Math.max(MIN_LANE_SIZE, start + laneGrowth(axis, lane, press, at));
        let size = start;
        let open = true;
        let last: { version: number; size: number; frame: Map<string, RectPose> | null } | null = null;
        // Resolved again whenever the scene changes: an edit during the drag may lock, hide, or delete what it writes.
        const preview = (): Map<string, RectPose> | null => {
          if (!open || size === start) return null;
          const version = scene.getVersion();
          if (last?.version !== version || last.size !== size) {
            const now = resizableLane(scene, poolId, laneId);
            last = { version, size, frame: now === null ? null : laneResizeFrame(scene, now.pool, now.index, size) };
          }
          return last.frame;
        };
        return {
          kind: 'diagram-resize-lane',
          onMove(moveCtx: InvocationCtx): void {
            size = sizeAt(moveCtx.world);
          },
          previewIds: () => {
            const frame = preview();
            return frame === null ? null : [...frame.keys()];
          },
          previewPose: (id) => preview()?.get(id) ?? null,
          onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            open = false;
            if (reason === 'cancel') return;
            const to = sizeAt(endCtx.world);
            if (to === start || resizableLane(scene, poolId, laneId) === null) return;
            commit({ poolId, laneId, size: to }, { ...endCtx, deps: ctx.deps });
          },
        };
      },
    },
    enabled: () => true as const,
  };
}

const NO_MODIFIERS = { alt: false, shift: false, meta: false, ctrl: false };

/** The `diagram.addLane` action: the add-lane button's click. A click on a lane
 *  boundary is not its own, nor one where no lane can be added (a locked node
 *  it would write, a pool whose frame is singular), and it passes those on. */
export function createAddLaneAction(opts: LaneActionOptions): Action {
  const commit = opts.commitAddLane ?? ((poolId: string) => {
    const { scene } = opts;
    const themed = scene.doc.get(DIAGRAM_THEME_KEY) !== undefined;
    const style = themed ? undefined : laneBodyStyle(opts.laneStyles?.bodies ?? [], lanesOf(scene, poolId).length);
    addLane(scene, poolId, undefined, style);
  });
  return defineAction({
    id: ADD_LANE_ACTION_ID,
    label: 'Add lane',
    group: 'diagram',
    requires: ['scene'],
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        const pressed = laneScratchOf(params?.affordance);
        const world = params?.world;
        if (pressed === null || pressed.laneId !== undefined || !world || !canAddLane(opts.scene, pressed.poolId)) return 'pass';
        commit(pressed.poolId, { world, modifiers: NO_MODIFIERS, deps } as InvocationCtx);
        return undefined;
      },
    },
    enabled: () => true as const,
  });
}

/** The selected containers, pools, and lanes, that a release would change, less a lane whose pool is among them:
 *  the pool's release takes its lanes. */
function selectedContainers(opts: LaneActionOptions, canDropInto: CanDropIntoDep | undefined): string[] {
  const { scene } = opts;
  const ids = (opts.selected?.() ?? []).filter((id) => canReleaseMembers(scene, id, canDropInto));
  const picked = new Set(ids);
  return ids.filter((id) => {
    const node = scene.get(id as NodeId)!;
    return !(node.parent !== null && picked.has(node.parent) && diagramContainerOf(node)?.role === 'lane');
  });
}

/** The `diagram.releaseMembers` command: removes each selected container and
 *  keeps what it holds, in one history entry. A container whose members the
 *  `canDropInto` dep refuses where they would land is not released. */
export function createReleaseMembersAction(opts: LaneActionOptions): Action {
  return {
    id: RELEASE_MEMBERS_ACTION_ID,
    label: 'Release members',
    group: 'diagram',
    requires: ['scene', 'canDropInto'],
    invoker: {
      timing: 'immediate',
      run(deps) {
        const { canDropInto } = deps;
        const ids = selectedContainers(opts, canDropInto);
        if (ids.length === 0) return;
        const commit = opts.commitRelease ?? ((id: string) => releaseMembers(opts.scene, id, canDropInto));
        opts.scene.batch('Release members', () => {
          for (const id of ids) if (canReleaseMembers(opts.scene, id, canDropInto)) commit(id);
        });
      },
    },
    enabled: (deps) => (selectedContainers(opts, deps?.canDropInto).length > 0 ? true : ActionDisabledReason.NotApplicable),
  };
}

/**
 * Container editing, as one entry to pass as `ambient`: the lane layer, the
 * lane boundary drag, the add-lane click, and the `diagram.releaseMembers`
 * command.
 */
export function createDiagramContainersContribution(opts: LaneActionOptions): SurfaceContribution {
  const target = `affordance:${LANE_AFFORDANCE_KIND}` as const;
  return {
    id: 'weasel-diagram-containers',
    eligibility: { claimed: [LANE_LAYER_ID] },
    layers: [createLaneLayer(opts.scene, opts)],
    actions: [
      createLaneResizeAction(opts), createAddLaneAction(opts), createReleaseMembersAction(opts), createClaimPressAction(GRAB_LANE_ACTION_ID),
    ],
    bindings: [
      { spec: { kind: 'drag', target }, actionId: RESIZE_LANE_ACTION_ID, opts: { id: 'weasel-diagram-containers.drag' } },
      { spec: { kind: 'click', target }, actionId: ADD_LANE_ACTION_ID, opts: { id: 'weasel-diagram-containers.click' } },
      ...claimPressBindings(GRAB_LANE_ACTION_ID, LANE_AFFORDANCE_KIND).filter((b) => b.spec.kind !== 'click'),
    ],
  };
}

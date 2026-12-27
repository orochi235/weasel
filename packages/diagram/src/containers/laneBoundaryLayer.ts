/**
 * The lane affordances on every pool: the boundary after each lane, which a
 * drag moves to resize that lane, and the add-lane button past the end of the
 * stack. Built the way the edge-end handles are: regions with a `null`
 * `targetId`, composed into a layer whose id is the kind a press reports.
 */
import { handleLookIn } from '../chromeColors';
import {
  composeAffordanceLayer,
  ellipsePath,
  paintsLayer,
  PathBuilder,
  polylineFromPoints,
  rotatedRectCorners,
  targetTransformOf,
  viewToTransform,
  worldPoses,
  worldToLocal,
  type Affordance,
  type AffordanceRegion,
  type CustomRegionPaint,
  type ChromeState,
  type CommandFill,
  type CommandStroke,
  type NodeId,
  type RectPose,
  type RenderLayer,
  type AnyScene,
} from '@weasel-js/core';
import { resizeCursorAlong } from '@weasel-js/editing';
import { canAddLane, lanesOf, poolAxisOf, restackLocked } from './containerStencils';
import { diagramContainerOf, titleIdOf } from './trait';
import { payloadOf } from '../payload';

/** The layer id the lane affordances are composed into. */
export const LANE_LAYER_ID = 'diagram-lanes';
/** The affordance kind a press on a lane affordance reports. */
export const LANE_AFFORDANCE_KIND = `layer:${LANE_LAYER_ID}` as const;

/** What a press on a lane affordance hands the action: the boundary after
 *  `laneId`, or, with no lane, the add-lane button. */
export interface LaneScratch {
  targetId: string;
  poolId: string;
  laneId?: string;
}

/** Read a lane press's scratch back off the hit an action was handed. */
export function laneScratchOf(hit: unknown): LaneScratch | null {
  const payload = payloadOf(hit) as LaneScratch | undefined;
  return payload !== undefined && typeof payload.poolId === 'string' ? payload : null;
}

/** A pool as the affordances see it: its box, the axis it stacks along, and its lanes in order.
 *  `pose` is as stored, `at` where it draws, scrolled and mid-gesture included. */
export interface PoolLanes {
  id: string;
  axis: 'x' | 'y';
  pose: RectPose;
  at: RectPose;
  lanes: { id: string; pose: RectPose; at: RectPose }[];
}

/** Pool `id` as the affordances see it, whether or not it is drawn or locked; null for no pool. */
export function poolLanesOf(scene: AnyScene, id: string, world = worldPoses(scene)): PoolLanes | null {
  const node = scene.get(id as NodeId);
  const trait = node === undefined ? null : diagramContainerOf(node);
  if (node === undefined || trait?.role !== 'pool') return null;
  return {
    id: node.id,
    axis: poolAxisOf(node),
    pose: node.pose as RectPose,
    at: world(node.id) as RectPose,
    lanes: lanesOf(scene, node.id).map((l) => ({ id: l, pose: scene.get(l)!.pose as RectPose, at: world(l) as RectPose })),
  };
}

/** Every pool in `scene` that is not locked, drawn or not: a lane draws on its own layer, whatever its pool's. */
function unlockedPools(scene: AnyScene): PoolLanes[] {
  const out: PoolLanes[] = [];
  const world = worldPoses(scene);
  for (const node of scene.renderOrderNodes()) {
    if (scene.isLocked(node.id)) continue;
    const pool = poolLanesOf(scene, node.id, world);
    if (pool !== null) out.push(pool);
  }
  return out;
}

/** Every pool in `scene` that is drawn and not locked. */
export const poolsOf = (scene: AnyScene): PoolLanes[] => unlockedPools(scene).filter((pool) => !scene.isHidden(pool.id as NodeId));

/** Whether resizing the lane at `index` of `pool` would write a locked node: the lane or its title, or anything the
 *  pool's restack after it writes (see `restackLocked`): the pool, its title, a lane before it not already where the
 *  stack puts it, and a lane after it or anything that holds, which moves with it. The boundary is offered, and the
 *  resize runs, only where this is false. */
export function laneResizeLocked(scene: AnyScene, pool: PoolLanes, index: number): boolean {
  const lane = pool.lanes[index]!.id;
  if ([lane, titleIdOf(lane)].some((id) => scene.isLocked(id as NodeId))) return true;
  const ids = pool.lanes.map((l) => l.id as NodeId);
  return restackLocked(scene, pool.id as NodeId, ids.slice(0, index), ids.slice(index + 1));
}

/** Whether the boundary after the lane at `index` of `pool` is offered, and its resize runs: the lane is drawn, in a
 *  frame a drag can be measured in, and the resize would write no locked node. */
export function laneResizable(scene: AnyScene, pool: PoolLanes, index: number): boolean {
  const lane = pool.lanes[index]!;
  return !scene.isHidden(lane.id as NodeId) && worldToLocal(targetTransformOf(lane.at), 0, 0) !== null && !laneResizeLocked(scene, pool, index);
}

/** Lane `laneId` of pool `poolId` as the scene stands, where its boundary can be dragged: the pool is not locked,
 *  and {@link laneResizable}. Null otherwise, as when either has left the scene. */
export function resizableLane(scene: AnyScene, poolId: string, laneId: string): { pool: PoolLanes; index: number } | null {
  const pool = poolLanesOf(scene, poolId);
  if (pool === null || scene.isLocked(pool.id as NodeId)) return null;
  const index = pool.lanes.findIndex((l) => l.id === laneId);
  return index >= 0 && laneResizable(scene, pool, index) ? { pool, index } : null;
}

/** How far the pointer going from `from` to `to`, in world, grows `lane` along `axis`, in its stored units: measured in
 *  the lane's own axes, so going along a skewed boundary grows nothing. 0 where its frame is singular. */
export function laneGrowth(axis: 'x' | 'y', lane: { pose: RectPose; at: RectPose }, from: Point, to: Point): number {
  const frame = targetTransformOf(lane.at);
  const a = worldToLocal(frame, from.x, from.y), b = worldToLocal(frame, to.x, to.y);
  if (a === null || b === null) return 0;
  const along = (r: RectPose) => (axis === 'y' ? r.height : r.width);
  const drawn = along(lane.at);
  return (b[axis] - a[axis]) * (drawn > 0 ? along(lane.pose) / drawn : 1);
}

/** Options for {@link createLaneLayer}. */
export interface LaneLayerOptions {
  /** Screen-pixel reach of a boundary either side of it. Default 4. */
  hitRadiusPx?: number;
  /** Screen-pixel diameter of the add-lane button. Default 14; 0 hides it. */
  addSizePx?: number;
  fill?: CommandFill;
  stroke?: CommandStroke;
}

/** How far past the end of the stack the add-lane button sits, in screen pixels. */
const ADD_STANDOFF_PX = 14;

type Point = { x: number; y: number };

/** A region's two edges across a stack along `axis`, as `at` draws them — turned and transformed with it: where
 *  the stack enters it and where it leaves, each as its two ends. */
export function stackEdges(axis: 'x' | 'y', at: RectPose): { start: [Point, Point]; end: [Point, Point] } {
  const [tl, tr, br, bl] = rotatedRectCorners({ ...at, rotation: at.rotation ?? 0 }) as [Point, Point, Point, Point];
  return axis === 'y' ? { start: [tl, tr], end: [bl, br] } : { start: [tl, bl], end: [tr, br] };
}

const midOf = ([a, b]: [Point, Point]): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** The unit direction a region at `at` stacks in along `axis` where it is drawn. */
function stackDirection(axis: 'x' | 'y', at: RectPose): Point {
  const { start, end } = stackEdges(axis, at);
  const a = midOf(start), b = midOf(end);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  return length === 0 ? { x: axis === 'x' ? 1 : 0, y: axis === 'y' ? 1 : 0 } : { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
}

/** The far edge of a lane: the boundary between it and the next. */
function boundaryOf(axis: 'x' | 'y', lane: RectPose) {
  const [a, b] = stackEdges(axis, lane).end;
  return new PathBuilder().moveTo(a.x, a.y).lineTo(b.x, b.y).build();
}

/** The add-lane button: a ring with a plus, drawn in screen pixels. */
function addPaint(sizePx: number, fill: CommandFill, stroke: CommandStroke): CustomRegionPaint {
  return {
    kind: 'custom',
    draw: ({ world, view }) => {
      const t = viewToTransform(view);
      const cx = t.panX + world.x * t.zoom.x;
      const cy = t.panY + world.y * t.zoom.y;
      const r = sizePx / 2;
      const arm = r * 0.55;
      return [
        { kind: 'path', path: ellipsePath({ x: cx - r, y: cy - r, width: sizePx, height: sizePx }), fill, stroke },
        { kind: 'path', path: polylineFromPoints([{ x: cx - arm, y: cy }, { x: cx + arm, y: cy }]), stroke },
        { kind: 'path', path: polylineFromPoints([{ x: cx, y: cy - arm }, { x: cx, y: cy + arm }]), stroke },
      ];
    },
  };
}

/** The affordance: a boundary region after each lane of each pool, and an add-lane button per pool. */
export function createLaneAffordance(scene: AnyScene, opts: LaneLayerOptions = {}): Affordance {
  const { hitRadiusPx = 4, addSizePx = 14 } = opts;
  return {
    id: LANE_LAYER_ID,
    regions(state: ChromeState): readonly AffordanceRegion[] {
      const { fill, stroke } = handleLookIn(state, opts);
      const out: AffordanceRegion[] = [];
      const painted = (id: string) => paintsLayer(state, scene.get(id as NodeId)!.layer);
      for (const pool of unlockedPools(scene)) {
        for (const [index, lane] of pool.lanes.entries()) {
          if (!painted(lane.id) || !laneResizable(scene, pool, index)) continue;
          out.push({
            id: `${lane.id}:boundary`,
            targetId: null,
            shape: { kind: 'outline', path: boundaryOf(pool.axis, lane.at), hitRadiusPx },
            cursor: resizeCursorAlong(stackDirection(pool.axis, lane.at)),
            strength: 'exclusive',
            claimedKinds: ['pointer'],
            bind: () => ({ initialScratch: { targetId: pool.id, poolId: pool.id, laneId: lane.id } satisfies LaneScratch }),
          });
        }
        if (addSizePx <= 0 || !painted(pool.id) || scene.isHidden(pool.id as NodeId) || !canAddLane(scene, pool.id)) continue;
        const end = { ...midOf(stackEdges(pool.axis, pool.at).end), normal: stackDirection(pool.axis, pool.at) };
        out.push({
          id: `${pool.id}:add-lane`,
          targetId: null,
          shape: { kind: 'point', x: end.x, y: end.y, hitRadiusPx: addSizePx / 2 + 2, standoff: { px: ADD_STANDOFF_PX, normal: end.normal } },
          paint: addPaint(addSizePx, fill, stroke),
          cursor: 'pointer',
          strength: 'exclusive',
          claimedKinds: ['pointer'],
          bind: () => ({ initialScratch: { targetId: pool.id, poolId: pool.id } satisfies LaneScratch }),
        });
      }
      return out;
    },
  };
}

/** The composed layer, for `CanvasExtensionApi.registerLayer`. */
export function createLaneLayer(scene: AnyScene, opts: LaneLayerOptions = {}): RenderLayer<unknown> {
  return composeAffordanceLayer(LANE_LAYER_ID, 'Diagram lanes', [createLaneAffordance(scene, opts)]) as unknown as RenderLayer<unknown>;
}

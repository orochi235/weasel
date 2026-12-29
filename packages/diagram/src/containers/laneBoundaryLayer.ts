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
  shownClipsAbove,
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
import { lerp, meanScale, pathContainsPoint, pathCrossings, type Path } from '@weasel-js/geom';
import { resizeCursorAlong } from '@weasel-js/editing';
import { canAddLane, lanesOf, poolAxisOf } from './containerStencils';
import { diagramContainerOf } from './trait';
import { payloadOf } from '../payload';
import { laneResizeEdit } from './laneResizeFrame';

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
function unlockedPools(scene: AnyScene, world = worldPoses(scene)): PoolLanes[] {
  const out: PoolLanes[] = [];
  for (const node of scene.renderOrderNodes()) {
    if (scene.isLocked(node.id)) continue;
    const pool = poolLanesOf(scene, node.id, world);
    if (pool !== null) out.push(pool);
  }
  return out;
}

/** Every pool in `scene` that is drawn and not locked. */
export const poolsOf = (scene: AnyScene): PoolLanes[] => unlockedPools(scene).filter((pool) => !scene.isHidden(pool.id as NodeId));

const resizeEligibility = new WeakMap<AnyScene, { version: number; lanes: Map<string, boolean> }>();

/** Whether moving the boundary would write a locked pose in the resize or its layout pass. */
export function laneResizeLocked(scene: AnyScene, pool: PoolLanes, index: number): boolean {
  const lane = pool.lanes[index]!;
  const version = scene.getVersion();
  let cached = resizeEligibility.get(scene);
  if (cached?.version !== version) resizeEligibility.set(scene, cached = { version, lanes: new Map() });
  const known = cached.lanes.get(lane.id);
  if (known !== undefined) return known;
  const along = pool.axis === 'x' ? lane.pose.width : lane.pose.height;
  const blocked = laneResizeEdit(scene, pool, index, along + 1) === null;
  cached.lanes.set(lane.id, blocked);
  return blocked;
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

function insideClips(clips: readonly Path[], point: Point): boolean {
  return clips.every((clip) => pathContainsPoint(clip, point.x, point.y));
}

/** The stretches of the lane's far edge left by every ancestor clip. */
function boundaryOf(axis: 'x' | 'y', lane: RectPose, clips: readonly Path[]) {
  const [a, b] = stackEdges(axis, lane).end;
  const line = new PathBuilder().moveTo(a.x, a.y).lineTo(b.x, b.y).build();
  if (clips.length === 0) return line;
  const stops = [0, ...pathCrossings([line, ...clips], { of: 0, self: false }).map(({ a, b }) => a.path === 0 ? a.t : b.t), 1];
  stops.sort((a, b) => a - b);
  const at = (t: number) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
  const visible = new PathBuilder();
  let hasVisible = false;
  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1]!, to = stops[i]!;
    if (to <= from || !insideClips(clips, at((from + to) / 2))) continue;
    const start = at(from), end = at(to);
    visible.moveTo(start.x, start.y).lineTo(end.x, end.y);
    hasVisible = true;
  }
  return hasVisible ? visible.build() : null;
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

/** The add button's anchor when the scene offers it. */
export function addLaneAnchor(
  scene: AnyScene, poolId: string, addSizePx = 14,
  world = worldPoses(scene), clipsAbove = shownClipsAbove(scene, world),
) {
  const id = poolId as NodeId;
  if (addSizePx <= 0 || scene.isHidden(id) || !canAddLane(scene, poolId)) return null;
  const pool = scene.get(id)!;
  const axis = poolAxisOf(pool);
  const at = world(id) as RectPose;
  const end = midOf(stackEdges(axis, at).end);
  return insideClips(clipsAbove(id), end) ? { ...end, normal: stackDirection(axis, at) } : null;
}

/** The affordance: a boundary region after each lane of each pool, and an add-lane button per pool. */
export function createLaneAffordance(scene: AnyScene, opts: LaneLayerOptions = {}): Affordance {
  const { hitRadiusPx = 4, addSizePx = 14 } = opts;
  const regions = (state: ChromeState, scale?: number, point?: Point): readonly AffordanceRegion[] => {
    const { fill, stroke } = handleLookIn(state, opts);
    const out: AffordanceRegion[] = [];
    const painted = (id: string) => paintsLayer(state, scene.get(id as NodeId)!.layer);
    const world = worldPoses(scene);
    const clipsAbove = shownClipsAbove(scene, world, scale);
    for (const pool of unlockedPools(scene, world)) {
      for (const [index, lane] of pool.lanes.entries()) {
        if (!painted(lane.id) || !laneResizable(scene, pool, index)) continue;
        const clips = clipsAbove(lane.id as NodeId);
        if (point !== undefined && !insideClips(clips, point)) continue;
        const path = boundaryOf(pool.axis, lane.at, clips);
        if (path === null) continue;
        out.push({
          id: `${lane.id}:boundary`,
          targetId: null,
          shape: { kind: 'outline', path, hitRadiusPx },
          cursor: resizeCursorAlong(stackDirection(pool.axis, lane.at)),
          strength: 'exclusive',
          claimedKinds: ['pointer'],
          bind: () => ({ initialScratch: { targetId: pool.id, poolId: pool.id, laneId: lane.id } satisfies LaneScratch }),
        });
      }
      if (!painted(pool.id)) continue;
      const end = addLaneAnchor(scene, pool.id, addSizePx, world, clipsAbove);
      if (end === null) continue;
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
  };
  return {
    id: LANE_LAYER_ID,
    regions: (state, view) => regions(state, meanScale(view.scale)),
    regionsAt: (state, x, y, view) => regions(state, meanScale(view.scale), { x, y }),
  };
}

/** The composed layer, for `CanvasExtensionApi.registerLayer`. */
export function createLaneLayer(scene: AnyScene, opts: LaneLayerOptions = {}): RenderLayer<unknown> {
  return composeAffordanceLayer(LANE_LAYER_ID, 'Diagram lanes', [createLaneAffordance(scene, opts)]) as unknown as RenderLayer<unknown>;
}

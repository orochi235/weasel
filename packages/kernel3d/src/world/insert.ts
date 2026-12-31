/** The `insert` dep over a 3D world: a drag becomes a footprint on the ground. */

import type { InsertDep, InsertEnds, InsertExtras, CommitSelection } from '@weasel-js/core/engine';
import { createCommitSelectionOps, defaultCommitAdapter, insertLayerOf } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/routing';
import { scale as scaleBy, sub, type Vec3 } from '@weasel-js/geom/3d';
import { unitUpFor } from '../orbit/camera';
import { fromAimPoint, groundAxes, groundHit, toAimPoint } from './ground';
import type { Pose3 } from '../projection/pose3';
import type { Viewport3d } from '../projection/project';
import { landing3dOf } from '../snap/landing';
import type { Scene3d, World3d } from './world';
import type { Rect } from '@weasel-js/geom';
import * as coreOps from '@weasel-js/core/ops';

interface LandingProjection {
  vp: Viewport3d;
  up: Vec3;
}

/** The ground-plane rectangle a drag swept out, in world units. */
export interface Footprint {
  /** Center of the swept rectangle, on the ground plane. */
  center: Vec3;
  /** Extent along the ground's two directions (`groundAxes(up).dirs`): the two axes `up` is not, turned onto the
   *  ground when `up` leans off its axis. */
  width: number;
  depth: number;
}

/** The ground points a footprint spans, and its center when the drag names
 *  one. A drag's two ends are cast rather than its box's corners: in
 *  perspective the other two corners land outside the rectangle the ends make,
 *  and would carry the footprint past a corner the drag snapped to. */
function footprintPoints(
  bounds: Rect,
  ends: InsertEnds | undefined,
  cast: (p: { x: number; y: number }) => Vec3 | null,
): { points: Vec3[]; center: Vec3 | null } {
  const none = { points: [], center: null };
  if (ends) {
    // An end a snap placed is where the snap put it, not where its screen point casts back to.
    const start = landing3dOf(ends.landings?.start)?.to ?? cast(ends.start);
    const end = landing3dOf(ends.landings?.end)?.to ?? cast(ends.end);
    if (!start || !end) return none;
    return ends.fromCenter ? { points: [end, sub(scaleBy(start, 2), end)], center: start } : { points: [start, end], center: null };
  }
  const corners = [
    { x: bounds.x, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y },
    { x: bounds.x, y: bounds.y + bounds.height },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
  ];
  const hits: Vec3[] = [];
  for (const corner of corners) {
    const hit = cast(corner);
    if (!hit) return none;
    hits.push(hit);
  }
  return { points: hits, center: null };
}

/** The node a `createInsert3dDep` `node` factory makes: what it holds and where it sits, in world terms. */
export interface InsertNode3d<TData, TLayer extends string> {
  data: TData;
  pose: Pose3;
  /** Default the layer of `parent`, or with none, the one a top-level insert goes on (`insertLayerOf`). */
  layer?: TLayer;
  /** The container it goes in. Default the top of the tree. `pose` is stored as given, so under a composition
   *  that carries children it is the pose in that container's frame. */
  parent?: NodeId | null;
}

/** Options for `createInsert3dDep`: where it casts from, as a world or as its parts, and what it makes there: a node
 *  for the dep to commit, or a `mint` that commits one itself. */
export type InsertOptions<TData = unknown, TLayer extends string = string> = {
  /** The view whose camera a drag is cast through, for a `<CanvasView deps>` of its own. Default the surface's. */
  viewId?: string | null;
  /** Smallest footprint a click-sized drag produces. Default 0.25. */
  minExtent?: number;
} & (
  | {
    /** The world the other deps were built from: its viewport, the up its snap and camera turn about, and the
     *  scene the node goes into. */
    world: Pick<World3d<TData, TLayer>, 'viewport' | 'up' | 'scene'>;
    /**
     * The node a footprint makes, or `null` to decline. The dep gives it an id and commits it to `world.scene`
     * as one undo step, with the selection change the insert asks for, as `<SceneCanvas insertNodeFactories>`
     * does in 2D.
     */
    node(footprint: Footprint, extras: InsertExtras): InsertNode3d<TData, TLayer> | null;
    /** Where the insert's selection change lands, and undo puts it back. Default the scene's own selection, which
     *  `<SceneCanvas>` uses unless it is handed a `selection`. */
    selection?: InsertSelection;
    mint?: never;
  }
  | {
    /** The world the other deps were built from: its viewport, and the up its snap and camera turn about. */
    world: Pick<World3d<TData, TLayer>, 'viewport' | 'up'> & { scene?: Scene3d<TData, TLayer> };
    /** Makes the node and commits it. Given `select`, it commits that selection change with the node, in the
     *  same batch when it applies ops (`createCommitSelectionOps`). `node` does all of this for you. */
    mint: (footprint: Footprint, extras: InsertExtras, select?: CommitSelection) => NodeId | null;
    node?: never;
    selection?: never;
  }
);

type MintFn = Exclude<InsertOptions['mint'], undefined>;

/** A selection a `node` insert commits its change to, as the `selection` dep reads and writes one. */
export interface InsertSelection {
  get(): readonly NodeId[];
  set(ids: readonly NodeId[]): void;
}

type Built = { id: NodeId; ops: ReturnType<typeof coreOps.insert>[] };

/** `node`'s answer as the ops that insert it into `scene` (`build`), and committed there as one entry with
 *  `select`'s change, on `selection` or else the scene's own (`mint`). */
function nodeMinter<TData, TLayer extends string>(
  scene: Scene3d<TData, TLayer> | undefined,
  node: (footprint: Footprint, extras: InsertExtras) => InsertNode3d<TData, TLayer> | null,
  selection: InsertSelection | undefined,
): { mint: MintFn; build(footprint: Footprint, extras: InsertExtras): Built | null } {
  if (!scene) throw new Error('createInsert3dDep: a `node` factory needs `world.scene`, the scene its node goes into.');
  const build = (footprint: Footprint, extras: InsertExtras): Built | null => {
    const made = node(footprint, extras);
    if (!made) return null;
    const id = scene.mintId();
    const parent = made.parent ?? null;
    const layer = made.layer ?? (parent !== null ? scene.get(parent)?.layer : undefined) ?? insertLayerOf(scene);
    const inserted = { id, kind: 'mark' as const, layer, parent, data: made.data, pose: made.pose };
    return { id, ops: [coreOps.insert({ node: inserted, label: `Insert ${extras.kind}` })] };
  };
  return {
    build,
    mint(footprint, extras, select) {
      const built = build(footprint, extras);
      if (!built) return null;
      const label = `Insert ${extras.kind}`;
      const ops = [...built.ops, ...createCommitSelectionOps(select, built.id, label)];
      const adapter = defaultCommitAdapter(scene as never, selection && {
        getSelection: () => [...selection.get()],
        setSelection: (ids) => selection.set(ids),
      });
      return scene.applyBatch(ops, label, adapter) ? built.id : null;
    },
  };
}

/**
 * A drag becomes a footprint on the ground plane: its ends, or without them
 * its box's four corners, are cast onto the plane and the hit points give the
 * extent. One that misses the plane, past the horizon, declines the insert. What node that implies is the consumer's answer — the kernel does
 * not know what it is inserting. The depth the 2D contract cannot express
 * comes from the plane, not from the caller.
 */
export function createInsert3dDep<TData = unknown, TLayer extends string = string>(opts: InsertOptions<TData, TLayer>): InsertDep {
  const minExtent = opts.minExtent ?? 0.25;
  // Each option is called as a method of the object it came on, so one that reads `this` keeps it.
  const made = opts.node ? nodeMinter(opts.world?.scene, opts.node.bind(opts), opts.selection) : null;
  const mint: MintFn = made ? made.mint : opts.mint!.bind(opts);

  const footprintOf = (
    bounds: Rect, ends: InsertEnds | undefined,
  ): Footprint | null => {
    const replay = ends?.replayLanding;
    const projection = replay?.kind === 'pinned' ? replay.value as LandingProjection : {
      up: unitUpFor(opts.world.up),
      vp: opts.world.viewport(opts.viewId),
    };
    if (replay?.kind === 'record') replay.record(structuredClone(projection));
    const { up, vp } = projection;
    const axes = groundAxes(up);
    const { points: hits, center: given } = footprintPoints(bounds, ends, (p) => groundHit(vp, p, up));
    if (hits.length === 0) return null;

    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const h of hits) {
      const { x, y } = toAimPoint(h, axes);
      minU = Math.min(minU, x); maxU = Math.max(maxU, x);
      minV = Math.min(minV, y); maxV = Math.max(maxV, y);
    }

    const mid = given ? toAimPoint(given, axes) : { x: (minU + maxU) / 2, y: (minV + maxV) / 2 };
    const center = fromAimPoint({ x: mid.x, y: mid.y }, axes);
    return { center, width: Math.max(minExtent, maxU - minU), depth: Math.max(minExtent, maxV - minV) };
  };

  return {
    commit(bounds, extras, ends, select) {
      const footprint = footprintOf(bounds, ends);
      return footprint && mint(footprint, extras, select);
    },
    ...(made && {
      build(bounds, extras, ends) {
        const footprint = footprintOf(bounds, ends);
        return footprint && made.build(footprint, extras);
      },
    }),
  };
}

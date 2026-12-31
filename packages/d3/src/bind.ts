import { asNodeId, insertLayerOf } from '@weasel-js/core';
import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { captureJoinPoses } from './joinPoses';
import { snapshotPendingRemovals } from './pendingRemovals';
import { createSelection } from './selection';
import type {
  D3BindOptions,
  D3Binding,
  D3Selection,
} from './types';

/** What a binding's builder calls hold at `join()`: how each datum becomes a pose and a payload. */
interface JoinMappers<TData, TPose, TPayload> {
  pose: ((d: TData, i: number) => TPose) | null;
  payload: ((d: TData, i: number) => TPayload) | null;
  enterFrom: ((d: TData, i: number) => TPose) | null;
}

/** What a join writes, every mapper asked once: each entering datum's pose and payload, and
 *  each updating one's, where the binding maps them. In the order of the diff's lists. */
interface JoinValues<TPose, TPayload> {
  enter: Array<{ pose: TPose; payload: TPayload; from: TPose }>;
  /** Present only for the mappers the binding has. */
  update: Array<{ pose?: [TPose]; payload?: [TPayload] }>;
}

/** A join's diff: each datum's node id, which data enter and update (by index), and which nodes exit. */
interface JoinDiff {
  keys: NodeId[];
  enter: number[];
  update: number[];
  exit: NodeId[];
}

/**
 * Bind a data array to a scene. Returns a builder; configure with `.pose()` /
 * `.payload()` / `.enterFrom()`, then call `.join()` to emit the diff.
 *
 * Diff semantics (by `options.key`):
 * - data has key not in scene → ENTER (scene.add)
 * - data has key on the binding's layer → UPDATE (scene.setPose with `.pose()`, scene.update with
 *   `.payload()`); a key held by a node off that layer throws
 * - scene has leaf on the target layer with key not in data → EXIT (scene.remove,
 *   or handed to the `.exit()` callback, which decides when they go)
 *
 * All mutations dispatch through `scene.batch('d3Bind.join', ...)` so one join
 * is one undo entry.
 */
export function d3Bind<
  TData,
  TLayer extends string,
  TPose,
  TPayload = Record<string, unknown>,
>(
  scene: Scene<TPayload, TLayer, TPose>,
  data: readonly TData[],
  options: D3BindOptions<TData, NoInfer<TPose>>,
): D3Binding<TData, TPose, TPayload> {
  const mappers: JoinMappers<TData, TPose, TPayload> = { pose: null, payload: null, enterFrom: null };
  let exitFn: ((exit: D3Selection<TPayload, TPose>) => void) | null = null;

  const binding: D3Binding<TData, TPose, TPayload> = {
    pose(fn) {
      mappers.pose = fn;
      return binding;
    },
    payload(fn) {
      mappers.payload = fn;
      return binding as unknown as D3Binding<TData, TPose, TPayload, true>;
    },
    enterFrom(fn) {
      mappers.enterFrom = fn;
      return binding;
    },
    exit(fn) {
      exitFn = fn;
      return binding;
    },
    join() {
      const layer = options.layer ?? insertLayerOf(scene);
      if (layer === undefined) throw new Error('d3Bind: scene has no layers; pass `layer` in options');

      // A hole in a sparse array is no datum: every index from here on counts the data present.
      const present = data.filter(() => true);
      const diff = diffJoin(scene, present, options.key, layer);
      const values = joinValues(present, diff, mappers);

      // Captured BEFORE the batch mutates them so `.transition()` can
      // interpolate from prior → new.
      const priorPoses = priorPosesOf(scene, diff, values);
      const touched = [...diff.keys, ...diff.exit];
      const { incarnations, cancelRemovals, poses } = applyJoin(scene, diff, layer, values, exitFn === null, () => {
        const incarnations = new Map(touched.map((id) => [id, scene.incarnation(id)]));
        const cancelRemovals = snapshotPendingRemovals(scene, touched);
        return { incarnations, cancelRemovals, ...captureJoinPoses(scene, touched, priorPoses) };
      });
      cancelRemovals();
      if (exitFn) exitFn(exitSelection(scene, diff.exit, incarnations, options));

      return createSelection<TData, TPose>(
        scene,
        diff.keys,
        present,
        poses,
        options.animator,
        options.poseDescriptor,
        incarnations,
      );
    },
  };

  return binding;
}

/** Split `data` against the marks on `layer` into enter, update and exit. Throws on a duplicate or held key. */
function diffJoin<TData>(
  scene: Scene<unknown, string, unknown>,
  data: readonly TData[],
  key: (d: TData, i: number) => string,
  layer: string,
): JoinDiff {
  const keys = keysOf(data, key);
  const keySet = new Set(keys);
  const enter: number[] = [];
  const update: number[] = [];
  const exit: NodeId[] = [];

  data.forEach((_, i) => {
    const existing = scene.get(keys[i]);
    if (existing && existing.kind === 'mark' && existing.layer === layer) {
      update.push(i);
    } else {
      enter.push(i);
    }
  });
  refuseHeldKeys(scene, enter.map((i) => keys[i]), layer);
  for (const node of scene.nodesOnLayer(layer)) {
    if (node.kind === 'mark' && !keySet.has(node.id)) exit.push(node.id);
  }
  return { keys, enter, update, exit };
}

/** Ask each mapper once per datum it maps. Throws, having changed nothing, on a datum with no
 *  pose (an updating one only where the binding maps poses) or on a mapper that throws. */
function joinValues<TData, TPose, TPayload>(
  data: readonly TData[],
  diff: JoinDiff,
  mappers: JoinMappers<TData, TPose, TPayload>,
): JoinValues<TPose, TPayload> {
  const { pose: poseFn, payload: payloadFn, enterFrom } = mappers;
  const enter = diff.enter.map((i) => {
    const pose = poseFn ? poseFn(data[i], i) : undefined;
    if (pose === undefined) {
      throw new Error('d3Bind.join: enter node has no pose. Call `.pose(fn)` before `.join()`.');
    }
    // An entering node transitions from `enterFrom`, or snaps in at its own pose.
    const from = enterFrom ? enterFrom(data[i], i) : pose;
    return { pose, from, payload: payloadFn ? payloadFn(data[i], i) : ({} as TPayload) };
  });
  const update = diff.update.map((i) => {
    const pose = poseFn ? poseFn(data[i], i) : undefined;
    if (poseFn && pose === undefined) {
      throw new Error(`d3Bind.join: the pose mapper answered undefined for datum ${i}; update node has no pose`);
    }
    return {
      pose: poseFn ? [pose] as [TPose] : undefined,
      payload: payloadFn ? [payloadFn(data[i], i)] as [TPayload] : undefined,
    };
  });
  return { enter, update };
}

/** The pose each bound node transitions from: an updating node's current pose, an entering one's `enterFrom` or declared pose. */
function priorPosesOf<TPose, TPayload>(
  scene: Scene<unknown, string, TPose>,
  diff: JoinDiff,
  values: JoinValues<TPose, TPayload>,
): Map<NodeId, TPose> {
  const priorPoses = new Map<NodeId, TPose>();
  for (const i of diff.update) {
    const id = diff.keys[i];
    const node = scene.get(id);
    if (node) priorPoses.set(id, node.pose);
  }
  diff.enter.forEach((i, k) => {
    priorPoses.set(diff.keys[i], values.enter[k].from);
  });
  return priorPoses;
}

/** Add the entering marks, write the updating ones, and remove the exiting ones when `removeExits`, in one batch. */
function applyJoin<TLayer extends string, TPose, TPayload, TRecord extends { rollback: () => void }>(
  scene: Scene<TPayload, TLayer, TPose>,
  diff: JoinDiff,
  layer: TLayer,
  values: JoinValues<TPose, TPayload>,
  removeExits: boolean,
  capture: () => TRecord,
): TRecord {
  let record: TRecord | undefined;
  try {
    return scene.batch('d3Bind.join', () => {
      diff.enter.forEach((i, k) => {
        const { pose, payload } = values.enter[k];
        scene.add({ id: diff.keys[i], kind: 'mark', layer, pose, data: payload });
      });
      diff.update.forEach((i, k) => {
        const id = diff.keys[i];
        const { pose, payload } = values.update[k];
        if (pose) scene.setPose(id, pose[0]);
        if (payload) scene.update(id, { data: payload[0] });
      });
      if (removeExits) {
        for (const id of diff.exit) scene.remove(id);
      }
      record = capture();
      return record;
    });
  } catch (err) {
    record?.rollback();
    throw err;
  }
}

/** The exiting marks as a selection over their scene payloads, posed where they stand. */
function exitSelection<TPayload, TPose>(
  scene: Scene<TPayload, string, TPose>,
  exitIds: readonly NodeId[],
  incarnations: ReadonlyMap<NodeId, number | undefined>,
  options: Pick<D3BindOptions<unknown, TPose>, 'animator' | 'poseDescriptor'>,
): D3Selection<TPayload, TPose> {
  const surviving: NodeId[] = [];
  const exitData: TPayload[] = [];
  for (const id of exitIds) {
    const node = scene.get(id);
    if (!node || scene.incarnation(id) !== incarnations.get(id)) continue;
    surviving.push(id);
    exitData.push(node.data as TPayload);
  }
  return createSelection<TPayload, TPose>(
    scene,
    surviving,
    exitData,
    new Map(),
    options.animator,
    options.poseDescriptor,
    incarnations,
  );
}

/** Throws on an entering key the scene already gives a node, which is not one of the binding's marks. */
function refuseHeldKeys(scene: Scene<unknown, string, unknown>, ids: readonly NodeId[], layer: string): void {
  for (const id of ids) {
    const held = scene.get(id);
    if (!held) continue;
    throw new Error(
      `d3Bind.join: key "${id}" is held by a ${held.kind} on layer "${held.layer}", not a mark on "${layer}"; a bound key must be free or one of the binding's own marks`,
    );
  }
}

/** Each datum's node id; throws on two data sharing one. */
function keysOf<TData>(data: readonly TData[], key: (d: TData, i: number) => string): NodeId[] {
  const firstAt = new Map<NodeId, number>();
  return data.map((d, i) => {
    const id = asNodeId(key(d, i));
    const first = firstAt.get(id);
    if (first !== undefined) {
      throw new Error(`d3Bind.join: key "${id}" is given to data ${first} and ${i}; each datum needs a key of its own`);
    }
    firstAt.set(id, i);
    return id;
  });
}

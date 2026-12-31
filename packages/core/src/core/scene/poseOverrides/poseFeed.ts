import { createEmitter } from '@weasel-js/registry';
import { effectivePose } from '../posing/effectivePose';
import { samePoseValue, snapshotPose } from '../poseWrites/poseSnapshot';
import type { Node, Scene } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** A node and the pose a renderer should draw it at. `node.pose` beside it is
 *  still the committed pose, so a host has both without a second channel. */
export interface FeedNode<TData, TLayer extends string, TPose> {
  node: Node<TData, TLayer, TPose>;
  pose: TPose;
}

/** What changed since the last `read()`. A node whose effective pose moved, by
 *  value or reference, whose stored pose, data, or layer reference moved, or that was replaced
 *  under its id is `changed`; `reset` means every node is in `added`. */
export interface FeedDelta<TData, TLayer extends string, TPose> {
  added: readonly FeedNode<TData, TLayer, TPose>[];
  removed: readonly NodeId[];
  changed: readonly FeedNode<TData, TLayer, TPose>[];
  /** Discard the object map and rebuild. */
  reset: boolean;
}

/** A pull-based change feed over a scene. `subscribe` says something moved;
 *  `read` says what, relative to the previous read. */
export interface PoseFeed<TData, TLayer extends string, TPose> {
  subscribe(fn: () => void): () => void;
  read(): FeedDelta<TData, TLayer, TPose>;
}

const EMPTY = Object.freeze([]) as readonly never[];

/** What a renderer cares about in a node, as last reported. The node object is
 *  mutated in place, so it is these — not the node — that move. */
interface Snapshot<TData, TLayer extends string, TPose> {
  /** The node object itself: one removed and added again under its id, with another kind, is a new one. */
  node: Node<TData, TLayer, TPose>;
  pose: TPose;
  /** `pose` by value: an override mutates its pose in place and keeps the reference. */
  poseValue: TPose;
  storedPose: TPose;
  data: TData;
  layer: TLayer;
}

function snapshotOf<TData, TLayer extends string, TPose>(node: Node<TData, TLayer, TPose>, pose: TPose): Snapshot<TData, TLayer, TPose> {
  return { node, pose, poseValue: snapshotPose(pose), storedPose: node.pose, data: node.data, layer: node.layer };
}

function moved<TData, TLayer extends string, TPose>(
  before: Snapshot<TData, TLayer, TPose>,
  node: Node<TData, TLayer, TPose>,
  pose: TPose,
): boolean {
  return before.node !== node || before.pose !== pose || !samePoseValue(before.poseValue, pose)
    || before.storedPose !== node.pose || before.data !== node.data || before.layer !== node.layer;
}

/** A {@link PoseFeed} over `scene`, reporting effective poses (committed pose
 *  under any override). The first `read()` is a reset listing every node. */
export function createPoseFeed<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
): PoseFeed<TData, TLayer, TPose> {
  let seen: Map<NodeId, Snapshot<TData, TLayer, TPose>> | null = null;
  /** The scene's change token as of `seen`. */
  let token: number | null = null;

  const listeners = createEmitter();
  const notify = listeners.emit;
  let unwire: (() => void) | null = null;

  const walk = (): {
    added: FeedNode<TData, TLayer, TPose>[];
    removed: NodeId[];
    changed: FeedNode<TData, TLayer, TPose>[];
  } => {
    const prev = seen!;
    const added: FeedNode<TData, TLayer, TPose>[] = [];
    const changed: FeedNode<TData, TLayer, TPose>[] = [];
    const removed: NodeId[] = [];
    const next = new Map<NodeId, Snapshot<TData, TLayer, TPose>>();

    for (const [id, node] of scene.nodes) {
      const pose = effectivePose(scene, node);
      next.set(id, snapshotOf(node, pose));
      const before = prev.get(id);
      if (before === undefined) added.push({ node, pose });
      else if (moved(before, node, pose)) changed.push({ node, pose });
    }
    for (const id of prev.keys()) if (!next.has(id)) removed.push(id);

    seen = next;
    return { added, removed, changed };
  };

  const resetTo = (): FeedDelta<TData, TLayer, TPose> => {
    // An empty `seen` makes the walk report every node as added, and fills the
    // snapshot map in the same pass.
    seen = new Map();
    token = scene.changesSince().token;
    return { ...walk(), removed: EMPTY, changed: EMPTY, reset: true };
  };

  /** The nodes the scene's feed names, each compared with what was last reported. */
  const touched = (ids: ReadonlySet<NodeId>): FeedDelta<TData, TLayer, TPose> => {
    const added: FeedNode<TData, TLayer, TPose>[] = [];
    const changed: FeedNode<TData, TLayer, TPose>[] = [];
    const removed: NodeId[] = [];
    for (const id of ids) {
      const node = scene.get(id);
      const before = seen!.get(id);
      if (node === undefined) {
        if (before !== undefined) {
          seen!.delete(id);
          removed.push(id);
        }
        continue;
      }
      const pose = effectivePose(scene, node);
      seen!.set(id, snapshotOf(node, pose));
      if (before === undefined) added.push({ node, pose });
      else if (moved(before, node, pose)) changed.push({ node, pose });
    }
    return { added, removed, changed, reset: false };
  };

  return {
    subscribe(fn) {
      const off = listeners.subscribe(fn);
      if (unwire === null) {
        const offScene = scene.subscribe(notify);
        const offOverrides = scene.overrides.subscribe(notify);
        unwire = () => {
          offScene();
          offOverrides();
        };
      }
      return () => {
        off();
        if (listeners.size === 0 && unwire !== null) {
          unwire();
          unwire = null;
        }
      };
    },
    read() {
      if (seen === null || token === null) return resetTo();
      const since = scene.changesSince(token);
      token = since.token;
      if (since.ids === 'unknown') return { ...walk(), reset: false };
      if (since.ids.size === 0) return { added: EMPTY, removed: EMPTY, changed: EMPTY, reset: false };
      return touched(since.ids);
    },
  };
}

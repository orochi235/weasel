/**
 * The scene's lock guard: what a lock refuses, what the selection may hold,
 * and how a caller that is restoring an already-legal state gets past it.
 */
import { isNodeHidden, isNodeLocked, reachableIds } from '../nodeState/nodeGates';
import { documentScene } from './editingSession';
import type { Node, NodeId } from '../types';

/** What the guard reads of a scene's state. */
export interface LockGuardState<TData, TLayer extends string, TPose> {
  nodes: Map<NodeId, Node<TData, TLayer, TPose>>;
  layers: { id: string; visible: boolean; locked: boolean }[];
  layerIndex: Map<TLayer, number>;
}

const guards = new WeakMap<object, Pick<LockGuard<string>, 'isLifted'>>();

/** Make `guard` the one {@link guardLifted} asks for `scene`. */
export function registerLockGuard(scene: object, guard: Pick<LockGuard<string>, 'isLifted'>): void {
  guards.set(scene, guard);
}

/** Whether `scene` is taking writes to what a lock holds right now, as inside `scene.unlocked`. */
export function guardLifted(scene: object): boolean {
  return guards.get(documentScene(scene))?.isLifted() ?? false;
}

export interface LockGuard<TLayer extends string> {
  /** See `Scene.isLocked`. */
  isLocked(id: NodeId): boolean;
  /** See `Scene.isHidden`. */
  isHidden(id: NodeId): boolean;
  /** Throw when `id` is locked and the guard is not lifted. */
  refuse(id: NodeId, verb: string): void;
  /** Throw when `layer` is locked and the guard is not lifted. */
  refuseLayer(layer: TLayer, verb: string): void;
  /** `ids` less any naming no node, the locked and hidden ones, and pages and
   *  the page run: the scene's selection never holds any of them, whoever writes it. */
  reachable(ids: readonly NodeId[]): readonly NodeId[];
  /** Tell the guard `node` was just written. Until some node carries
   *  `locked`, and no layer is locked, nothing is locked and a check need
   *  not climb. Every write that can set the flag calls this. */
  noteWritten(node: { readonly locked?: boolean }): void;
  /** Run `fn` with the guard lifted: `unlocked()`, `removeLayer`, and every
   *  replay — undo, redo, a journal stepping, a rollback — which restores a
   *  state that was legal when it was recorded. */
  lifted<T>(fn: () => T): T;
  /** Whether a `lifted` is running. */
  isLifted(): boolean;
  /** Call out to scene subscribers with the ordinary lock checks in effect. */
  enforced<T>(around: (fn: () => T) => T, fn: () => T): T;
}

export function createLockGuard<TData, TLayer extends string, TPose>(
  state: LockGuardState<TData, TLayer, TPose>,
): LockGuard<TLayer> {
  let bypass = 0;
  /** Whether any node has carried `locked` since the scene was made. It is
   *  never cleared, so it can only err toward climbing. */
  let nodeLockSeen = false;

  const source = { get layers() { return state.layers; }, get: (id: NodeId) => state.nodes.get(id) };
  const isLocked = (id: NodeId): boolean =>
    (nodeLockSeen || state.layers.some((l) => l.locked)) && isNodeLocked(source, id);

  return {
    isLocked,
    isHidden: (id) => isNodeHidden(source, id),
    refuse(id, verb) {
      if (bypass > 0 || !isLocked(id)) return;
      throw new Error(`Scene: cannot ${verb} "${id}" — it, a group holding it, or its layer is locked. Unlock it, or make the edit inside scene.unlocked(() => …)`);
    },
    refuseLayer(layer, verb) {
      if (bypass > 0 || !state.layers[state.layerIndex.get(layer) ?? -1]?.locked) return;
      throw new Error(`Scene: cannot ${verb} layer "${layer}" — it is locked. Unlock it with setLayerLocked, or make the edit inside scene.unlocked(() => …)`);
    },
    reachable: (ids) => reachableIds(source, ids),
    noteWritten(node) {
      if (node.locked === true) nodeLockSeen = true;
    },
    lifted(fn) {
      bypass++;
      try {
        return fn();
      } finally {
        bypass--;
      }
    },
    isLifted: () => bypass > 0,
    enforced(around, fn) {
      const previous = bypass;
      if (previous === 0) return around(fn);
      bypass = 0;
      try {
        return around(fn);
      } finally {
        bypass = previous;
      }
    },
  };
}

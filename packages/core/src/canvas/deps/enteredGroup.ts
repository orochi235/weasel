/**
 * The entered group: the group a press resolves inside of. Session state beside
 * the selection, not scene data, so it is never saved and never undone.
 *
 * It remembers the entered group and the groups above it. `get()` answers the
 * innermost of those still in the scene, so deleting the group lands on its
 * parent, and an undo that brings it back lands on it again.
 */
import { useEffect } from 'react';
import { createEmitter, createPart } from '@weasel-js/registry';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import type { AnyScene } from 'core/scene/anyScene';

/** The group a press resolves inside of, held beside the selection; `<SceneCanvas enteredGroup>` takes one. */
export interface EnteredGroupApi {
  get(): NodeId | null;
  enter(id: NodeId): void;
  /** Moves to the nearest group above the current one, or to none. */
  leave(): void;
  /** Leaves every entered group at once. */
  leaveAll(): void;
  subscribe(fn: () => void): () => void;
}

/** Whether a node is entered as a group is: a group, or a node that consumes its children. */
export function isEnterable(node: { kind?: string; consumesChildren?: boolean } | undefined): boolean {
  return node?.kind === 'group' || node?.consumesChildren === true;
}

/** Whether `id` is reachable while `group` is entered: inside it, and not the group itself, and
 *  not consumed by a node inside it (`SceneNode.consumesChildren`). With nothing entered every node
 *  no node consumes is. Picking, region selects and select-all all ask this. */
export function reachableInGroup(
  scene: Pick<AnyScene, 'ancestorsOf' | 'get'>,
  group: NodeId | null,
  id: string,
): boolean {
  for (const above of scene.ancestorsOf(id as NodeId)) {
    if (above === group) return true;
    if (scene.get(above)?.consumesChildren === true) return false;
  }
  return group === null;
}

const abandonedWatches = new FinalizationRegistry<() => void>((unsubscribe) => unsubscribe());

const hearWeakly = (ref: WeakRef<() => void>) => () => ref.deref()?.();

function watchWeakly(subscribe: AnyScene['subscribe'], listener: () => void): () => void {
  const ref = new WeakRef(listener);
  const unsubscribe = subscribe(hearWeakly(ref));
  const token = {};
  abandonedWatches.register(listener, unsubscribe, token);
  return () => {
    abandonedWatches.unregister(token);
    unsubscribe();
  };
}

/** A new entered-group store over `scene`, with nothing entered, apart from the one `useEnteredGroup` shares. */
export function createEnteredGroup(scene: Pick<AnyScene, 'get' | 'ancestorsOf' | 'subscribe'>): EnteredGroupApi {
  let chain: NodeId[] = [];
  let announced: NodeId | null = null;
  const listeners = createEmitter();

  const isGroup = (id: NodeId) => isEnterable(scene.get(id));
  const get = (): NodeId | null => chain.find(isGroup) ?? null;
  const groupsFrom = (id: NodeId): NodeId[] => [id, ...scene.ancestorsOf(id)].filter(isGroup);

  const announce = () => {
    announced = get();
    listeners.emit();
  };

  // The groups above the innermost live one are read again on every scene change, since a move
  // reparents them; the ones below it left the scene and stay for an undo that brings them back.
  const refresh = () => {
    const at = chain.findIndex(isGroup);
    if (at >= 0) chain = [...chain.slice(0, at), ...groupsFrom(chain[at]!)];
  };

  let stopScene: (() => void) | null = null;
  const onScene = () => {
    refresh();
    if (get() !== announced) announce();
  };
  let watched: 'weak' | 'strong' | null = null;
  const syncWatch = () => {
    const wanted = listeners.size > 0 ? 'strong' : chain.length > 0 ? 'weak' : null;
    if (wanted === watched) return;
    stopScene?.();
    watched = wanted;
    stopScene = wanted === 'strong' ? scene.subscribe(onScene)
      : wanted === 'weak' ? watchWeakly((listener) => scene.subscribe(listener), onScene) : null;
  };
  const setChain = (next: NodeId[]) => {
    chain = next;
    syncWatch();
    announce();
  };

  return {
    get,
    enter(id) {
      if (!isGroup(id)) return;
      setChain(groupsFrom(id));
    },
    leave() {
      const here = get();
      if (here === null) return;
      setChain(groupsFrom(here).slice(1));
    },
    leaveAll() {
      if (chain.length === 0) return;
      setChain([]);
    },
    subscribe(fn) {
      if (listeners.size === 0) announced = get();
      const off = listeners.subscribe(fn);
      syncWatch();
      return () => {
        off();
        syncWatch();
      };
    },
  };
}

/** `scene`'s entered group: one store per scene, shared by every caller and by a `<SceneCanvas>`
 *  over it that is given no `enteredGroup`. `createEnteredGroup` makes a separate one. */
export const useEnteredGroup: (scene: Pick<AnyScene, 'get' | 'ancestorsOf' | 'subscribe'>) => EnteredGroupApi =
  createPart(createEnteredGroup);

export function useEnteredGroupApiSource(dep: EnteredGroupApi): void {
  useDepSource('enteredGroup', () => dep);
  // What is drawn or pasted while a group is entered lands in it, unless a source
  // registered under this one, such as a symmetry group, names a container.
  useDepSource('insertInto', (below) => ({ get: () => below()?.get() ?? dep.get() }));
  const registry = useDepRegistry();
  useEffect(() => dep.subscribe(() => registry.changed?.()), [dep, registry]);
}

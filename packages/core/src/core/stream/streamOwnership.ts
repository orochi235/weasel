import type { Scene } from '../scene/types';
import type { NodeId } from '@weasel-js/routing';
import { untrackedWithCommit } from '../scene/layout/untrackedCommit';
import { slotIndex } from '../scene/hierarchy/treeOrder';
import { dependenciesOf, type StreamCellPlan, type StreamPayload, type StreamPlacement } from './streamCellPlan';

type SpecOf<TData, TLayer extends string, TPose> = Parameters<Scene<TData, TLayer, TPose>['add']>[0] & StreamPlacement;

function placeInSourceOrder<S extends StreamPlacement>(
  plan: StreamCellPlan<S>, siblingsOf: (parent: NodeId | null) => readonly NodeId[],
): (spec: S) => S {
  if (plan.sourceOrder.every((spec, i) => plan.addOrder.at(i) === spec)) return (spec) => spec;
  const targets = new Map<NodeId | null, NodeId[]>();
  for (const spec of plan.sourceOrder) {
    const parent = spec.parent ?? null;
    let siblings = targets.get(parent);
    if (siblings === undefined) {
      siblings = [...siblingsOf(parent)];
      targets.set(parent, siblings);
    }
    siblings.splice(slotIndex(spec.index ?? Infinity, siblings.length), 0, spec.id);
  }
  return (spec) => {
    const parent = spec.parent ?? null;
    const target = targets.get(parent)!;
    const current = siblingsOf(parent);
    for (let i = target.indexOf(spec.id) + 1; i < target.length; i++) {
      const index = current.indexOf(target.at(i)!);
      if (index !== -1) return { ...spec, index };
    }
    return { ...spec, index: current.length };
  };
}

export function createStreamOwnership<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>) {
  const streamed = new Set<NodeId>();
  const adopted = new Set<NodeId>();
  const holders = new Map<NodeId, readonly NodeId[]>();
  const owner = new Map<NodeId, Set<NodeId>>();
  const forget = (id: NodeId): void => {
    streamed.delete(id);
    holders.delete(id);
    owner.get(id)?.delete(id);
    owner.delete(id);
  };
  const adopt = (id: NodeId): boolean => {
    if (!streamed.has(id)) return false;
    const up = holders.get(id);
    forget(id);
    adopted.add(id);
    if (up) for (const holder of up) adopt(holder);
    return true;
  };

  return {
    count: () => streamed.size,
    adopt,
    fresh: (id: NodeId) => !adopted.has(id) && scene.get(id) === undefined,
    land(plan: StreamCellPlan<SpecOf<TData, TLayer, TPose>>): void {
      const added = new Set(plan.addOrder);
      untrackedWithCommit(scene, () => scene.unlocked(() => {
        const place = placeInSourceOrder(plan, (parent) => parent === null ? scene.roots : scene.childrenOf(parent));
        for (const spec of plan.addOrder) scene.add(place(spec));
      }), () => {
        for (const cell of plan.cells) {
          for (const spec of cell.specs) {
            if (adopted.has(spec.id) || (!streamed.has(spec.id) && !added.has(spec))) continue;
            owner.get(spec.id)?.delete(spec.id);
            cell.ids.add(spec.id);
            streamed.add(spec.id);
            owner.set(spec.id, cell.ids);
            const up = dependenciesOf(spec);
            if (up.length > 0) holders.set(spec.id, up);
            else holders.delete(spec.id);
          }
          cell.specs = [];
        }
      });
    },
    release({ ids }: StreamPayload<SpecOf<TData, TLayer, TPose>>): void {
      const live: NodeId[] = [];
      for (const id of ids) if (owner.get(id) === ids && scene.get(id) !== undefined) live.push(id);
      const kept = new Set<NodeId>();
      for (const id of live) {
        const taken = scene.removalClosure([id]);
        if (taken.some((n) => !streamed.has(n))) {
          adopt(id);
          kept.add(id);
          continue;
        }
        const heir = taken.map((n) => owner.get(n)).find((cell) => cell !== undefined && cell !== ids);
        if (heir) {
          ids.delete(id);
          heir.add(id);
          owner.set(id, heir);
          kept.add(id);
        }
      }
      for (const id of ids) if (owner.get(id) === ids) forget(id);
      const drop = live.filter((id) => !kept.has(id));
      if (drop.length > 0) scene.untracked(() => scene.unlocked(() => scene.removeMany(drop)));
    },
  };
}

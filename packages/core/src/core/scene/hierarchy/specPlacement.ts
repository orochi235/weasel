import type { AddNodeSpec, Scene } from '../types';
import type { NodeId } from '@weasel-js/routing';

interface Placement<L> {
  parent: NodeId | null;
  layer: L;
  specParent: NodeId | null;
  specLayer: L;
  named: boolean;
  fixedLayer: boolean;
}

export function planSpecPlacement<D, L extends string, P>(
  scene: Scene<D, L, P>,
  prev: ReadonlyMap<NodeId, AddNodeSpec<D, L, P>>,
  next: ReadonlyMap<NodeId, AddNodeSpec<D, L, P>>,
  gone: readonly NodeId[],
): Map<NodeId, Placement<L>> {
  const plan = new Map<NodeId, Placement<L>>();
  for (const node of scene.renderOrderNodes()) {
    plan.set(node.id, {
      parent: node.parent, layer: node.layer, specParent: node.parent, specLayer: node.layer, named: false, fixedLayer: false,
    });
  }
  const doomed = gone.length ? new Set(scene.removalClosure(gone, { keep: [...next.keys()] })) : undefined;
  for (const [id, spec] of next) {
    const live = plan.get(id);
    const before = prev.get(id);
    const specParent = spec.parent ?? null;
    const fixedLayer = !live || !before || before.layer !== spec.layer;
    const fixedParent = !live || !before || (before.parent ?? null) !== specParent
      || (live.parent !== null && doomed?.has(live.parent));
    plan.set(id, {
      parent: fixedParent ? specParent : live.parent,
      layer: fixedLayer ? spec.layer : live.layer,
      specParent, specLayer: spec.layer, named: true, fixedLayer,
    });
  }
  const ranks = new Map(scene.layers.map(({ id }, index) => [id, index]));
  const rank = (layer: L): number => ranks.get(layer) ?? -1;
  // Each retry gives up a live value. The spec tree supplies the acyclic, layer-valid fallback.
  while (resolvePlacementConflicts(plan, rank)) {
    // A changed edge can expose another conflict farther up the tree.
  }
  for (const at of plan.values()) {
    for (let parent = at.parent; parent !== null;) {
      const above = plan.get(parent);
      if (!above) break;
      if (rank(above.layer) > rank(at.layer)) at.layer = above.layer;
      parent = above.parent;
    }
  }
  return plan;
}

function resolvePlacementConflicts<L>(plan: ReadonlyMap<NodeId, Placement<L>>, rank: (layer: L) => number): boolean {
  for (const [id, at] of plan) {
    if (!at.named) continue;
    const chain = new Map<NodeId, Placement<L>>();
    for (let parent = at.parent; parent !== null;) {
      const above = plan.get(parent);
      if (!above) break;
      if (parent === id || chain.has(parent)) {
        for (const member of chain.values()) {
          if (member.named && member.parent !== member.specParent) {
            member.parent = member.specParent;
            return true;
          }
        }
        if (at.parent !== at.specParent) {
          at.parent = at.specParent;
          return true;
        }
        throw new Error('reconcileSpecs: spec parent cycle');
      }
      chain.set(parent, above);
      if (at.fixedLayer && rank(above.layer) > rank(at.layer)) {
        if (above.named && rank(above.specLayer) < rank(above.layer)) {
          above.layer = above.specLayer;
          return true;
        }
        for (const member of [at, ...chain.values()]) {
          if (member.named && member.parent !== member.specParent) {
            member.parent = member.specParent;
            return true;
          }
        }
        throw new Error('reconcileSpecs: spec layer below its parent');
      }
      parent = above.parent;
    }
  }
  return false;
}

/** Detach changed edges before adding any, then apply each planned layer without carrying the subtree. */
export function prepareSpecPlacement<D, L extends string, P>(
  scene: Scene<D, L, P>, plan: ReadonlyMap<NodeId, Placement<L>>,
): void {
  for (const [id, target] of plan) {
    const node = scene.get(id);
    if (node && node.parent !== null && node.parent !== target.parent) scene.move(id, null);
  }
  for (const [id, target] of plan) {
    const node = scene.get(id);
    if (node && node.layer !== target.layer) {
      scene.recordOp({ kind: 'kit:setLayer', payload: { id, from: node.layer, to: target.layer } });
    }
  }
}

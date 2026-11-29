import { hidesSubtree } from 'core/scene/nodeGates';
import { adapterDerivedPathOf } from './adapterDerivedPath';
import type { AdapterPickGates, PickCandidate, PickSource } from './pickWalk';

/** The adapter surface the walk can reach without a `Scene`. */
export interface PickAdapter<TPose> {
  /** Composed world pose, when the adapter has a composition strategy.
   *  Falls back to `getPose`, which is the same value under the
   *  absolute-pose model. */
  getWorldPose?(id: string): TPose;
  getPose(id: string): TPose;
  getNode(id: string): unknown;
  getChildren(parentId: string | null): readonly string[];
  /** The scene layers, when the adapter has them: a node on one `visible: false` is not painted, so not picked. */
  getLayers?(): readonly { id: string; visible: boolean }[];
}

/**
 * A source over a bare `SelectAdapter`, for consumers with no `Scene`.
 *
 * The adapter's tree is walked depth-first, parents before children — the
 * same back-to-front order `renderOrderNodes` produces for a single layer.
 *
 * A hidden subtree and the children a node consumes are not walked, and a node
 * is locked when it or a node above it says so, as `buildSceneTree` paints and
 * `nodeGates` locks. `gates` come from whichever view is picking; without its `layerIsPainted`,
 * a layer the adapter's `getLayers` reports hidden is not picked.
 */
export function adapterPickSource<TPose>(
  adapter: PickAdapter<TPose>,
  gates: AdapterPickGates = {},
): PickSource<TPose> {
  // Rebuilt per walk: the tree may have changed between queries, and a walk
  // is the only thing that reads it.
  let parents = new Map<string, PickCandidate<TPose>>();
  let locked = new Set<string>();
  let hiddenLayers = new Set<string>();

  // The adapter composes if it has a strategy; `getPose` alone is the node's
  // own pose, which is not where a framed child is drawn.
  const worldPose = (id: string): TPose =>
    (typeof adapter.getWorldPose === 'function' ? adapter.getWorldPose(id) : adapter.getPose(id));

  const derived = adapterDerivedPathOf(adapter);
  /** `id` as a candidate, or null for an id the adapter has no node for, which painting skips with its subtree. */
  const nodeOf = (id: string): PickCandidate<TPose> | null => {
    const raw = adapter.getNode(id) as Partial<PickCandidate<TPose>> | null | undefined;
    return raw == null ? null : { ...raw, id, pose: worldPose(id) } as PickCandidate<TPose>;
  };

  return {
    order() {
      const out: PickCandidate<TPose>[] = [];
      const next = new Map<string, PickCandidate<TPose>>();
      const nextLocked = new Set<string>();
      const visit = (parentId: string | null, parent: PickCandidate<TPose> | null, lockedAbove: boolean): void => {
        for (const childId of adapter.getChildren(parentId)) {
          const node = nodeOf(childId) as (PickCandidate<TPose> & { hidden?: boolean; locked?: boolean; consumesChildren?: boolean }) | null;
          if (node === null || hidesSubtree(node)) continue;
          if (parent) next.set(childId, parent);
          const isLocked = lockedAbove || node.locked === true;
          if (isLocked) nextLocked.add(childId);
          out.push(node);
          if (node.consumesChildren !== true) visit(childId, node, isLocked);
        }
      };
      visit(null, null, false);
      parents = next;
      locked = nextLocked;
      hiddenLayers = new Set(adapter.getLayers?.().filter((l) => !l.visible).map((l) => l.id));
      return out;
    },
    ...(gates.alphaOf ? { alphaOf: gates.alphaOf } : {}),
    ...(gates.layerIsPainted ? { layerIsPainted: gates.layerIsPainted }
      : adapter.getLayers ? { layerIsPainted: (layer: string) => !hiddenLayers.has(layer) } : {}),
    ...(gates.planeOf ? { planeOf: gates.planeOf } : {}),
    poseOf: (node) => worldPose(node.id),
    isLocked: (node) => locked.has(node.id),
    derivedPathOf: (node: PickCandidate<TPose>) => derived(node.id),
    parentsOf(node) {
      const chain: PickCandidate<TPose>[] = [];
      let cur = parents.get(node.id);
      const seen = new Set<string>();
      while (cur && !seen.has(cur.id)) {
        seen.add(cur.id);
        chain.push(cur);
        cur = parents.get(cur.id);
      }
      return chain;
    },
  };
}

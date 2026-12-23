import { createPart } from '@weasel-js/registry';
import { DRAWS_CHILDREN, DRAWS_NOTHING, drawnParts } from 'core/scene/drawnParts';
import { isPageStructure } from 'core/scene/nodeGates';
import { definesFrame } from 'core/scene/effectivePose';
import { adapterDerivedPathOf } from './adapterDerivedPath';
import { composedReads, type ComposingAdapter } from './adapterWorldPose';
import type { AdapterPickGates, PickCandidate, PickSource } from './pickWalk';

/** The adapter surface the walk can reach without a `Scene`. */
export interface PickAdapter<TPose> extends ComposingAdapter<TPose> {
  /** Composed world pose, when the adapter has a composition strategy.
   *  Without it, a `composePose` is folded down the tree as the paint walk folds it. */
  getWorldPose?(id: string): TPose;
  /** The scene layers, when the adapter has them, in paint order: a node on one not `visible`
   *  is not painted, so not picked, and one on a `locked` layer is out of reach. */
  getLayers?(): readonly { id: string; visible: boolean; locked?: boolean }[];
}

/** The flags the gates read, off the adapter's own node so its accessors run on it. */
interface GateFlags { hidden?: boolean; locked?: boolean; consumesChildren?: boolean; layer?: string; page?: unknown; pageRun?: unknown }

/** Each adapter's candidates, one per node object, so a node's memoized shape outlives a walk. */
const candidatesOf = createPart((_adapter: object) => new WeakMap<object, PickCandidate<unknown>>());
/** Each composing adapter's reads for deriving, shared so its derived-path memo is too. */
const readsOf = createPart((adapter: PickAdapter<unknown>) =>
  composedReads(adapter, (id) => adapter.getPose(id)));

/**
 * A source over a bare `SelectAdapter`, for consumers with no `Scene`.
 *
 * The adapter's tree is walked depth-first, parents before children, one layer after
 * another in `getLayers` order — the back-to-front order `renderOrderNodes` produces.
 *
 * What draws nothing is not walked (`drawnParts`), and a node
 * is locked when it, a node above it, or its layer says so, as `buildSceneTree` paints and
 * `nodeGates` locks. `gates` come from whichever view is picking; its `layerIsPainted` is
 * asked after the adapter's own `visible`, never instead of it.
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
  let walkedPoses = new Map<string, TPose>();

  const answersWorld = typeof adapter.getWorldPose === 'function';
  const compose = answersWorld ? undefined : adapter.composePose?.bind(adapter);
  const reads = compose === undefined ? adapter : readsOf(adapter as PickAdapter<unknown>) as PickAdapter<TPose>;
  const worldPose = (id: string): TPose =>
    walkedPoses.get(id) ?? (reads.getWorldPose ? reads.getWorldPose(id) : adapter.getPose(id));
  const derived = adapterDerivedPathOf(reads);
  const candidates = candidatesOf(adapter) as WeakMap<object, PickCandidate<TPose>>;

  /** `raw` as a candidate at `pose`: the same object every walk while `raw` is, its reads falling through to `raw`. */
  const candidateOf = (raw: object, id: string, pose: TPose): PickCandidate<TPose> => {
    const found = candidates.get(raw);
    if (found === undefined) {
      const made = Object.create(raw, { id: { value: id, writable: true, enumerable: true }, pose: { value: pose, writable: true, enumerable: true } });
      candidates.set(raw, made);
      return made;
    }
    found.id = id;
    found.pose = pose;
    return found;
  };

  return {
    order() {
      const layers = adapter.getLayers?.() ?? [];
      hiddenLayers = new Set(layers.filter((l) => !l.visible).map((l) => l.id));
      const lockedLayers = new Set(layers.filter((l) => l.locked === true).map((l) => l.id));
      const rank = new Map(layers.map((l, i) => [l.id, i]));
      const byLayer: PickCandidate<TPose>[][] = layers.map(() => []);
      const elsewhere: PickCandidate<TPose>[] = [];
      const next = new Map<string, PickCandidate<TPose>>();
      const nextLocked = new Set<string>();
      const poses = new Map<string, TPose>();
      const seen = new Set<string>();
      const visit = (parentId: string | null, parent: PickCandidate<TPose> | null, frame: TPose | null, lockedAbove: boolean): void => {
        for (const childId of adapter.getChildren(parentId)) {
          // A cycle mid-reparent paints each node once, so the walk takes each once.
          if (seen.has(childId)) continue;
          const raw = adapter.getNode(childId) as (object & GateFlags) | null | undefined;
          const parts = raw == null ? DRAWS_NOTHING : drawnParts(raw, raw.layer === undefined || !hiddenLayers.has(raw.layer));
          if (raw == null || parts === DRAWS_NOTHING) continue;
          seen.add(childId);
          const local = adapter.getPose(childId);
          const pose = answersWorld ? adapter.getWorldPose!(childId)
            : compose && frame !== null ? compose(frame, local) : local;
          poses.set(childId, pose);
          const node = candidateOf(raw, childId, pose);
          if (parent) next.set(childId, parent);
          const isLocked = lockedAbove || raw.locked === true
            || (raw.layer !== undefined && lockedLayers.has(raw.layer) && !isPageStructure(raw));
          if (isLocked) nextLocked.add(childId);
          const at = raw.layer === undefined ? undefined : rank.get(raw.layer);
          (at === undefined ? elsewhere : byLayer[at]).push(node);
          if ((parts & DRAWS_CHILDREN) === 0) continue;
          const childFrame = !compose ? null
            : definesFrame(raw as never) ? (adapter.childFrame ? adapter.childFrame(childId, pose) : pose) : frame;
          visit(childId, node, childFrame, isLocked);
        }
      };
      visit(null, null, null, false);
      parents = next;
      locked = nextLocked;
      walkedPoses = poses;
      return [...byLayer.flat(), ...elsewhere];
    },
    ...(gates.alphaOf ? { alphaOf: gates.alphaOf } : {}),
    ...(adapter.getLayers || gates.layerIsPainted
      ? { layerIsPainted: (layer: string) => !hiddenLayers.has(layer) && (gates.layerIsPainted?.(layer) ?? true) }
      : {}),
    ...(gates.layerRanks ? { layerRanks: gates.layerRanks } : {}),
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

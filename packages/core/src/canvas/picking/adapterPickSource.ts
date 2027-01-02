import { composeInFrame, type WorldFrame } from 'core/scene/posing/composeFrame';
import { createPart } from '@weasel-js/registry';
import { DRAWS_CHILDREN, DRAWS_NOTHING, drawnParts } from 'core/scene/nodeFields/drawnParts';
import { isPageStructure } from 'core/scene/nodeState/nodeGates';
import { definesFrame } from 'core/scene/posing/effectivePose';
import { derivedFramePose } from '../nodeDraw/derivedPath';
import { adapterDerivedPathOf } from '../nodeDraw/adapterDerivedPath';
import { composedReads, type ComposingAdapter } from '../bounds/adapterWorldPose';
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
interface GateFlags { scrollWithParent?: boolean; hidden?: boolean; locked?: boolean; consumesChildren?: boolean; layer?: string; page?: unknown; pageRun?: unknown }

/** Each adapter's candidates, one per node object and ID, so a node's memoized shape outlives a walk. */
const candidatesOf = createPart((_adapter: object) => new WeakMap<object, Map<string, PickCandidate<unknown>>>());
/** Each composing adapter's reads for deriving, shared so its derived-path memo is too. */
const readsOf = createPart((adapter: PickAdapter<unknown>) =>
  composedReads(adapter, (id) => adapter.getPose(id)));

function candidateOf<TPose>(
  candidates: WeakMap<object, Map<string, PickCandidate<TPose>>>, raw: object, id: string, pose: TPose,
): PickCandidate<TPose> {
  let byId = candidates.get(raw);
  if (byId === undefined) {
    byId = new Map();
    candidates.set(raw, byId);
  }
  const found = byId.get(id);
  if (found !== undefined) {
    found.pose = pose;
    return found;
  }
  const methods = new WeakMap<object, unknown>();
  const made = new Proxy({ id, pose }, {
    get(target, key) {
      if (key === 'id') return target.id;
      if (key === 'pose') return target.pose;
      const value = Reflect.get(raw, key, raw);
      if (typeof value !== 'function') return value;
      let bound = methods.get(value);
      if (bound === undefined) {
        bound = value.bind(raw);
        methods.set(value, bound);
      }
      return bound;
    },
    has(target, key) {
      return Reflect.has(target, key) || Reflect.has(raw, key);
    },
  });
  byId.set(id, made);
  return made;
}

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
  let visibleLayers: Set<string> | undefined;
  const isVisible = (layer: string) => visibleLayers?.has(layer) ?? true;
  let walkedPoses = new Map<string, TPose>();

  const answersWorld = typeof adapter.getWorldPose === 'function';
  const compose = answersWorld ? undefined : adapter.composePose?.bind(adapter);
  const scrolled = compose ? adapter.childFrame?.bind(adapter) : undefined;
  const reads = compose === undefined ? adapter : readsOf(adapter as PickAdapter<unknown>) as PickAdapter<TPose>;
  const worldPose = (id: string): TPose => {
    const pose = walkedPoses.get(id);
    if (pose !== undefined || walkedPoses.has(id)) return pose as TPose;
    return reads.getWorldPose ? reads.getWorldPose(id) : adapter.getPose(id);
  };
  const derived = adapterDerivedPathOf(reads);
  const candidates = candidatesOf(adapter) as WeakMap<object, Map<string, PickCandidate<TPose>>>;
  return {
    order() {
      const listed = adapter.getLayers?.();
      visibleLayers = listed && new Set(listed.filter((l) => l.visible).map((l) => l.id));
      const layers = listed ?? [];
      const lockedLayers = new Set(layers.filter((l) => l.locked === true).map((l) => l.id));
      const rank = new Map(layers.map((l, i) => [l.id, i]));
      const byLayer: PickCandidate<TPose>[][] = layers.map(() => []);
      const elsewhere: PickCandidate<TPose>[] = [];
      const next = new Map<string, PickCandidate<TPose>>();
      const nextLocked = new Set<string>();
      const poses = new Map<string, TPose>();
      const seen = new Set<string>();
      interface Siblings {
        children: readonly string[];
        at: number;
        parent: PickCandidate<TPose> | null;
        frame: WorldFrame<TPose> | null;
        lockedAbove: boolean;
      }
      const stack: Siblings[] = [{ children: adapter.getChildren(null), at: 0, parent: null, frame: null, lockedAbove: false }];
      while (stack.length > 0) {
        const siblings = stack.at(-1)!;
        if (siblings.at === siblings.children.length) {
          stack.pop();
          continue;
        }
        const childId = siblings.children[siblings.at++]!;
        const { parent, frame, lockedAbove } = siblings;
        // A cycle mid-reparent paints each node once, so the walk takes each once.
        if (seen.has(childId)) continue;
        const raw = adapter.getNode(childId) as (object & GateFlags) | null | undefined;
        const parts = raw == null ? DRAWS_NOTHING : drawnParts(raw, raw.layer === undefined || isVisible(raw.layer));
        if (raw == null || parts === DRAWS_NOTHING) continue;
        seen.add(childId);
        const local = adapter.getPose(childId);
        const pose = answersWorld ? adapter.getWorldPose!(childId)
          : compose && frame !== null
            ? composeInFrame(compose, raw.scrollWithParent === false ? undefined : scrolled, frame.id, frame.world, childId, local)
            : local;
        poses.set(childId, pose);
        const node = candidateOf(candidates, raw, childId, pose);
        if (parent) next.set(childId, parent);
        const isLocked = lockedAbove || raw.locked === true
          || (raw.layer !== undefined && lockedLayers.has(raw.layer) && !isPageStructure(raw));
        if (isLocked) nextLocked.add(childId);
        const at = raw.layer === undefined ? undefined : rank.get(raw.layer);
        (at === undefined ? elsewhere : byLayer[at]).push(node);
        if ((parts & DRAWS_CHILDREN) === 0) continue;
        const framed = compose && definesFrame(raw as never);
        const childFrame = framed ? { id: childId, world: pose } : frame;
        const children = adapter.getChildren(childId);
        if (children.length > 0) stack.push({ children, at: 0, parent: node, frame: childFrame, lockedAbove: isLocked });
      }
      parents = next;
      locked = nextLocked;
      walkedPoses = poses;
      return [...byLayer.flat(), ...elsewhere];
    },
    ...(gates.alphaOf ? { alphaOf: gates.alphaOf } : {}),
    ...(adapter.getLayers || gates.layerIsPainted
      ? { layerIsPainted: (layer: string) => isVisible(layer) && (gates.layerIsPainted?.(layer) ?? true) }
      : {}),
    ...(gates.layerRanks ? { layerRanks: gates.layerRanks } : {}),
    ...(gates.planeOf ? { planeOf: gates.planeOf } : {}),
    poseOf(node) {
      const painted = worldPose(node.id);
      return adapter.composePose !== undefined && (node as { dependsOn?: unknown }).dependsOn !== undefined
        && derived(node.id) !== null ? derivedFramePose(painted, adapter.getPose(node.id)) : painted;
    },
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

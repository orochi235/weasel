/**
 * What a replay does with an op whose node or layer is not where its entry left it.
 *
 * An untracked edit changes the tree without the history stack hearing of it,
 * so an entry can name a node or layer that edit removed, or add one it already put
 * back. Replaying such an op is skipped rather than refused: a refusal leaves
 * the entry on top of its stack, and every entry beneath it out of reach. The
 * inverse of a skipped op is skipped too, so undo then redo changes nothing:
 * each op's `OpMemory` holds that.
 *
 * Another scene's op that does not fit throws instead: the two have diverged, and whoever sent it has to hear so.
 */
import { DECLARED_FIELD_KINDS } from '../nodeFields/declaredFieldSetters';
import type { DependentsIndex } from '../derived/dependents';
import type { RemoveSnapshot } from '../ops/kitOps';
import { isPageStructure } from '../nodeState/nodeGates';
import { tiltOf } from '../layers/uprightPages';
import { NODE_FLAG_KINDS } from '../nodeState/nodeFlags';
import type { NodeLineage } from '../hierarchy/nodeLineage';
import type { OpMemory } from './opMemory';
import { anotherNode, createRemovalChecks, createTreeChecks, unknownNode, type Misfit, type TreeState } from '../hierarchy/treeChecks';
import type { NodeId } from '@weasel-js/routing';

/** Ops that edit one node, named by `id`, and nothing else. */
const NODE_KINDS: ReadonlySet<string> = new Set([
  'kit:setData', 'kit:setDependsOn', 'kit:setLayout', ...DECLARED_FIELD_KINDS, ...NODE_FLAG_KINDS,
]);

/** A scene edit named a node the scene does not hold, or one it already does. */
export class SceneMembershipError extends Error {
  override name = 'SceneMembershipError';
}

export interface StaleReplay {
  /** Run a step that replays this scene's recorded ops: one that does not fit is skipped. */
  during<T>(step: () => T): T;
  /** Run a step that replays another scene's ops: one that does not fit throws. */
  fromPeer<T>(step: () => T): T;
  /** Whether replaying the op `memory` is of is skipped: it does not fit the scene, as when a node it names is gone, or
   *  it inverts one that was skipped. Always false outside `during`, and in `fromPeer` throws where it would skip. */
  skips(memory: OpMemory, forward: boolean, logSkip: (op: OpMemory) => void): boolean;
}

export function createStaleReplay<TData, TLayer extends string, TPose>(
  state: TreeState<TData, TLayer, TPose>,
  dependents: Pick<DependentsIndex, 'dependentsOf'>,
  lineage: Pick<NodeLineage, 'differs'>,
): StaleReplay {
  let replaying: 'own' | 'peer' | null = null;
  const { nodes } = state;
  const checks = createTreeChecks(state, dependents);
  const { missingNode, heldNode, missingLayer, heldLayer, notUserLayer, misplaced } = checks;
  const { cannotReturn, cannotTake } = createRemovalChecks(state, lineage, checks);

  /** Why the op does not fit the scene as it stands, or null when it does. */
  function misfit({ kind, payload, made, taken: noted }: OpMemory, forward: boolean): Misfit | null {
    switch (kind) {
      case 'kit:add': {
        const p = payload as { id: NodeId; parent: NodeId | null; layer: TLayer; dependedBy?: readonly NodeId[] };
        if (forward) return heldNode(p.id) ?? missingLayer(p.layer) ?? misplaced(p.id, p.layer, p.parent);
        const live = nodes.get(p.id);
        if (live === undefined) return unknownNode(p.id);
        if (lineage.differs(made, live)) return anotherNode(p.id);
        // The ones in `dependedBy` named the node before it was there.
        return checks.strandsChild(p.id) ?? checks.strandsDependent(p.id, (d) => p.dependedBy?.includes(d) === true);
      }
      case 'kit:remove': {
        const p = payload as RemoveSnapshot<TData, TLayer, TPose>;
        return forward ? cannotTake(p, noted) : cannotReturn(p);
      }
      case 'kit:move': {
        const p = payload as { id: NodeId; fromParent: NodeId | null; toParent: NodeId | null };
        const node = nodes.get(p.id);
        if (node === undefined) return unknownNode(p.id);
        const source = forward ? p.fromParent : p.toParent;
        if ((replaying === 'peer' || p.fromParent === p.toParent) && node.parent !== source) {
          const parent = source === null ? 'the root' : `"${source}"`;
          const why = p.fromParent === p.toParent
            ? `was reordered under ${parent} and is no longer there`
            : `is no longer under ${parent}`;
          return { why: `node "${p.id}" ${why}` };
        }
        return misplaced(p.id, node.layer, forward ? p.toParent : p.fromParent);
      }
      case 'kit:setPose':
      case 'kit:setPage':
      case 'kit:setPageRun': {
        const { id, from, to } = payload as { id: NodeId; from: unknown; to: unknown };
        const node = nodes.get(id);
        if (node === undefined) return unknownNode(id);
        const value = forward ? to : from;
        const page = kind === 'kit:setPage' ? value : node.page;
        const pageRun = kind === 'kit:setPageRun' ? value : node.pageRun;
        const pose = kind === 'kit:setPose' ? value : node.pose;
        const tilt = isPageStructure({ page, pageRun }) ? tiltOf(pose) : null;
        return tilt === null ? null : { why: `"${id}" is page structure, which is upright; its pose cannot carry ${tilt}` };
      }
      case 'kit:setLayer': {
        const p = payload as { id: NodeId; from: TLayer; to: TLayer };
        const node = nodes.get(p.id);
        const layer = forward ? p.to : p.from;
        if (node === undefined) return unknownNode(p.id);
        return missingLayer(layer) ?? misplaced(p.id, layer, node.parent) ?? checks.sinksChild(p.id, layer);
      }
      case 'kit:setLayerVisible':
      case 'kit:setLayerLocked':
      case 'kit:setLayerParallax':
        return missingLayer((payload as { layer: TLayer }).layer);
      case 'kit:renameLayer':
        return notUserLayer((payload as { layer: TLayer }).layer, 'rename');
      case 'kit:moveLayer': {
        const p = payload as { layer: TLayer; from: number; to: number };
        return missingLayer(p.layer) ?? checks.reorderSinks(p.layer, forward ? p.to : p.from);
      }
      case 'kit:addLayer':
      case 'kit:removeLayer': {
        const { id } = (payload as { record: { id: TLayer } }).record;
        const adds = (kind === 'kit:addLayer') === forward;
        return adds ? heldLayer(id) : notUserLayer(id, 'remove') ?? checks.occupied(id) ?? (state.layers.length === 1 ? { why: 'cannot remove the last layer' } : null);
      }
      default:
        return NODE_KINDS.has(kind) ? missingNode((payload as { id: NodeId }).id) : null;
    }
  }

  function skips(memory: OpMemory, forward: boolean, logSkip: (op: OpMemory) => void): boolean {
    if (replaying === null) return false;
    if (replaying === 'peer') {
      const unfit = misfit(memory, forward);
      if (unfit === null) return false;
      const message = `Scene: cannot replay ${forward ? '' : 'the undo of '}"${memory.kind}": ${unfit.why}`;
      throw unfit.membership ? new SceneMembershipError(message) : new Error(message);
    }
    if (memory.skipped === !forward) {
      logSkip(memory);
      memory.skipped = undefined;
      return true;
    }
    if (misfit(memory, forward) === null) return false;
    logSkip(memory);
    memory.skipped = forward;
    return true;
  }

  const as = (mode: 'own' | 'peer') => <T>(step: () => T): T => {
    const outer = replaying;
    replaying = mode;
    try {
      return step();
    } finally {
      replaying = outer;
    }
  };

  return { during: as('own'), fromPeer: as('peer'), skips };
}

import { pageMembershipFault } from '../layers/pageMembership';
/**
 * What a replay does with an op whose node or layer is not where its entry left it.
 *
 * An untracked edit changes the tree without the history stack hearing of it,
 * so an entry can name a node or layer that edit removed or replaced under the same id, or add one it already put
 * back. Replaying such an op is skipped rather than refused: a refusal leaves
 * the entry on top of its stack, and every entry beneath it out of reach. The
 * inverse of a skipped op is skipped too, so undo then redo changes nothing:
 * each op's `OpMemory` holds that.
 *
 * Another scene's op that does not fit throws instead: the two have diverged, and whoever sent it has to hear so.
 */
import type { DependentsIndex } from '../derived/dependents';
import type { RemoveSnapshot } from '../ops/kitOps';
import { isPageStructure } from '../nodeState/nodeGates';
import { pagePoseFault } from '../layers/uprightPages';
import type { NodeLineage } from '../hierarchy/nodeLineage';
import type { OpMemory } from './opMemory';
import { subjectOf } from './opRoles';
import { anotherLayer, anotherNode, createRemovalChecks, createTreeChecks, unknownNode, type Misfit, type TreeChecks, type TreeState } from '../hierarchy/treeChecks';
import type { NodeId } from '../types';

/** A scene edit named a node the scene does not hold, or one it already does. */
export class SceneMembershipError extends Error {
  override name = 'SceneMembershipError';
}

export interface StaleReplay {
  /** Run a step that replays this scene's recorded ops: one that does not fit is skipped. */
  during<T>(step: () => T): T;
  /** Run a step that replays another scene's ops: one that does not fit throws. */
  fromPeer<T>(step: () => T): T;
  /** Whether replaying the op `memory` is of is skipped: it does not fit the scene, as when the node it is of is gone
   *  or another holds its id, or it inverts one that was skipped. Always false outside `during`, and in `fromPeer` throws where it would skip. */
  skips(memory: OpMemory, forward: boolean, logSkip: (op: OpMemory) => void): boolean;
}

/** Why the resulting page pose would violate the page structure contract. */
function pagePoseMisfit(
  node: { readonly id: NodeId; readonly page?: unknown; readonly pageRun?: unknown; readonly pose: unknown }, kind?: string, value?: unknown,
): Misfit | null {
  const page = kind === 'kit:setPage' ? value : node.page;
  const pageRun = kind === 'kit:setPageRun' ? value : node.pageRun;
  const pose = kind === 'kit:setPose' ? value : node.pose;
  const fault = isPageStructure({ page, pageRun }) ? pagePoseFault(pose) : null;
  return fault === null ? null : { why: `"${node.id}" is page structure, which ${fault}` };
}

function createNodeReplayChecks<TData, TLayer extends string, TPose>(
  state: TreeState<TData, TLayer, TPose>, checks: TreeChecks<TLayer>, lineage: Pick<NodeLineage, 'differs'>,
) {
  const { nodes } = state;
  const { heldNode, missingLayer, misplaced } = checks;
  const pageMisfit = (id: NodeId, parent: NodeId | null, fields: Parameters<typeof pageMembershipFault>[3]): Misfit | null => {
    const why = pageMembershipFault(nodes, id, parent, fields);
    return why === null ? null : { why };
  };
  const { cannotReturn, cannotTake } = createRemovalChecks(state, lineage, checks);

  /** Why an op that edits a node does not fit, or null when it does. */
  function nodeEditMisfit({ kind, payload, on }: OpMemory, forward: boolean, fromPeer: boolean): Misfit | null {
    const { id } = payload as { id: NodeId };
    const node = nodes.get(id);
    if (node === undefined) return unknownNode(id);
    if (on !== node && lineage.differs(on, node)) return anotherNode(id);
    switch (kind) {
      case 'kit:move': {
        const { fromParent, toParent } = payload as { fromParent: NodeId | null; toParent: NodeId | null };
        const source = forward ? fromParent : toParent;
        if ((fromPeer || fromParent === toParent) && node.parent !== source) {
          const parent = source === null ? 'the root' : `"${source}"`;
          const why = fromParent === toParent
            ? `was reordered under ${parent} and is no longer there`
            : `is no longer under ${parent}`;
          return { why: `node "${id}" ${why}` };
        }
        const destination = forward ? toParent : fromParent;
        return misplaced(id, node.layer, destination) ?? pageMisfit(id, destination, node);
      }
      case 'kit:setPose':
      case 'kit:setPage':
      case 'kit:setPageRun': {
        const { from, to } = payload as { from: unknown; to: unknown };
        const value = forward ? to : from;
        return pagePoseMisfit(node, kind, value) ?? (
          kind === 'kit:setPage' ? pageMisfit(id, node.parent, { page: value })
            : kind === 'kit:setPageRun' ? pageMisfit(id, node.parent, { pageRun: value }) : null
        );
      }
      case 'kit:setLayer': {
        const { from, to } = payload as { from: TLayer; to: TLayer };
        const layer = forward ? to : from;
        return missingLayer(layer) ?? misplaced(id, layer, node.parent) ?? checks.sinksChild(id, layer);
      }
      default:
        return null;
    }
  }

  /** Why an op that puts a node in, or takes it out, does not fit, or null when it does. */
  function membershipMisfit({ role, payload, on, taken }: OpMemory, forward: boolean): Misfit | null {
    if (role.does === 'remove') {
      const p = payload as RemoveSnapshot<TData, TLayer, TPose>;
      if (forward) return cannotTake(p, taken);
      const blocked = cannotReturn(p);
      if (blocked !== null) return blocked;
      for (const returning of p.nodes) {
        const misfit = pagePoseMisfit(returning) ?? pageMisfit(returning.id, returning.parent, returning);
        if (misfit !== null) return misfit;
      }
      return null;
    }
    const p = payload as { id: NodeId; parent: NodeId | null; layer: TLayer; pose: unknown; dependedBy?: readonly NodeId[]; page?: unknown; pageRun?: unknown };
    if (forward) {
      return heldNode(p.id) ?? missingLayer(p.layer) ?? misplaced(p.id, p.layer, p.parent)
        ?? pagePoseMisfit(p) ?? pageMisfit(p.id, p.parent, p);
    }
    const live = nodes.get(p.id);
    if (live === undefined) return unknownNode(p.id);
    if (lineage.differs(on, live)) return anotherNode(p.id);
    // The ones in `dependedBy` named the node before it was there.
    return checks.strandsChild(p.id) ?? checks.strandsDependent(p.id, (d) => p.dependedBy?.includes(d) === true);
  }

  return { nodeEditMisfit, membershipMisfit };
}

export function createStaleReplay<TData, TLayer extends string, TPose>(
  state: TreeState<TData, TLayer, TPose>,
  dependents: Pick<DependentsIndex, 'dependentsOf'>,
  { lineage, layerLineage }: { lineage: Pick<NodeLineage, 'differs'>; layerLineage: Pick<NodeLineage, 'differs' | 'live'> },
): StaleReplay {
  let replaying: 'own' | 'peer' | null = null;
  const checks = createTreeChecks(state, dependents);
  const { missingLayer, heldLayer, notUserLayer } = checks;
  const { nodeEditMisfit, membershipMisfit } = createNodeReplayChecks(state, checks, lineage);
  /** Why a layer op does not fit, or null when it does. */
  function layerMisfit({ kind, role, payload, on, taken }: OpMemory, forward: boolean): Misfit | null {
    const id = subjectOf(role, payload) as TLayer;
    if (role.does !== 'edit' && forward === (role.does === 'add')) return heldLayer(id);
    const live = layerLineage.live(id);
    if (live === undefined) return missingLayer(id);
    if (layerLineage.differs(role.does === 'remove' ? taken?.[0] : on, live)) return anotherLayer(id);
    if (kind === 'kit:renameLayer') return notUserLayer(id, 'rename');
    if (kind === 'kit:moveLayer') {
      const { from, to } = payload as { from: number; to: number };
      return checks.reorderSinks(id, forward ? to : from);
    }
    if (role.does === 'edit') return null;
    return notUserLayer(id, 'remove') ?? checks.occupied(id)
      ?? (state.layers.length === 1 ? { why: 'cannot remove the last layer' } : null);
  }

  /** Why the op does not fit the scene as it stands, or null when it does. */
  function misfit(memory: OpMemory, forward: boolean): Misfit | null {
    const { role } = memory;
    if (role.of === 'node') return role.does === 'edit' ? nodeEditMisfit(memory, forward, replaying === 'peer') : membershipMisfit(memory, forward);
    return role.of === 'layer' ? layerMisfit(memory, forward) : null;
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

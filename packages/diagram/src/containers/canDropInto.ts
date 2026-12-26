import { rectContainsPointHalfOpen, type Rect } from '@weasel-js/geom';
import { diagramEdgeOf } from '../edgeTrait';
import { diagramLabelOf } from '../labelTrait';
import { DIAGRAM_TRAIT_KEY } from '../trait';
import { childVerdict, definesFrame, targetTransformOf, worldToLocal, type CanDropIntoDep, type ChildReader, type DropVerdict } from '@weasel-js/core';
import { poolAxisOf } from './containerStencils';
import { regionAxisOf } from './laneStack';
import { bodyBox, diagramContainerOf, regionHeaderOf, type ContainerRole } from './trait';

/** Whether the nodes `ids` may move into the container or lane `container`, while `leaving`, when given, leave it in the
 *  same edit. */
export type CanReparent = (ids: readonly string[], container: string, leaving?: readonly string[]) => DropVerdict;

/**
 * The `canDropInto` dep for a diagram scene. A container or a lane takes
 * shapes and other containers, a pool takes only lanes stacking along its
 * axis (so no insert lands in one), and a lane goes nowhere but a pool. A stencil body, an edge, or a label takes nothing, and
 * edges and labels are never dropped in: they stay where they are, drawn from
 * what they are attached to. A plain group — a group carrying no diagram
 * trait — takes anything but a lane, and nothing else takes anything. A node may always stay in the parent it is
 * already in. `canReparent` is asked about a move the rules allow
 * into a container the nodes are not already in, and has the last word; an insert asks it with no `ids`.
 */
export function diagramCanDropInto(
  scene: { get(id: never): { id: string; kind: 'mark' | 'group'; data: unknown; parent?: string | null } | undefined },
  canReparent?: CanReparent,
): (parent: string, ids: readonly string[], leaving?: readonly string[]) => DropVerdict {
  const nodeOf = (id: string) => scene.get(id as never);
  const roleOf = (id: string) => {
    const node = nodeOf(id);
    return node === undefined ? null : diagramContainerOf(node)?.role ?? null;
  };
  const attached = (id: string) => {
    const node = nodeOf(id);
    return node !== undefined && (diagramEdgeOf(node) !== null || diagramLabelOf(node) !== null);
  };
  const allowed = (parent: string, ids: readonly string[]): boolean => {
    const node = nodeOf(parent);
    if (node === undefined || ids.some(attached)) return false;
    const role = roleOf(parent);
    if (role === 'pool') {
      // A lane is built for its pool's axis, header and layout both, so it moves only into a pool stacking the same way.
      const axis = poolAxisOf(node);
      return ids.length > 0 && ids.every((id) => roleOf(id) === 'lane' && (regionAxisOf(nodeOf(id)!) ?? axis) === axis);
    }
    if (ids.some((id) => roleOf(id) === 'lane')) return false;
    if (role !== null) return ids.every((id) => roleOf(id) !== 'pool');
    return node.kind === 'group' && !hasDiagramTrait(node);
  };
  return (parent, ids, leaving) => {
    // A drag within the parent the nodes already sit in is no reparent, whatever that parent would take in.
    if (ids.length > 0 && ids.every((id) => nodeOf(id)?.parent === parent)) return nodeOf(parent) !== undefined && !ids.some(attached);
    if (!allowed(parent, ids)) return false;
    if (canReparent === undefined) return true;
    // Children leaving `parent` in the same edit, as in a swap, are passed on, so a capacity can count them out.
    return leaving === undefined ? canReparent(ids, parent) : canReparent(ids, parent, leaving);
  };
}

function hasDiagramTrait(node: { data: unknown }): boolean {
  const data = node.data;
  return data !== null && typeof data === 'object' && (data as Record<string, unknown>)[DIAGRAM_TRAIT_KEY] != null;
}

/** What {@link diagramDropParentAt} walks. */
export interface DropParentScene {
  readonly roots: readonly string[];
  childrenOf(id: never): readonly string[];
  get(id: never): { id: string; kind: 'mark' | 'group'; data: unknown; pose: unknown; dependsOn?: unknown; derivePose?: unknown; layout?: unknown } | undefined;
  /** Whether a node takes no edits; a locked region takes no insert. Absent, nothing is locked. */
  isLocked?(id: never): boolean;
  /** Whether a node is out of sight; an insert never lands in a hidden region. Absent, nothing is hidden. */
  isHidden?(id: never): boolean;
  /** How a child's stored pose joins its parent's. Absent, poses are world poses. */
  readonly composition?: { compose(parent: never, child: never): unknown };
}

/**
 * The innermost container or lane whose body holds `point`, that would admit
 * a new node of `role` (`null` for a shape): where an insert at `point` goes.
 * A region admits it as core's insert asks (`childVerdict`): not when locked
 * or hidden, and as `canDropInto` says, {@link diagramCanDropInto} when absent. Null for the top level —
 * always so for a pool.
 */
export function diagramDropParentAt(
  scene: DropParentScene,
  point: { x: number; y: number },
  role: ContainerRole | null,
  canDropInto?: CanDropIntoDep,
): string | null {
  if (role === 'pool' || role === 'lane') return null;
  let best: string | null = null;
  const verdict = canDropInto ?? diagramCanDropInto(scene as never);
  const compose = scene.composition?.compose;
  const walk = (ids: readonly string[], frame: Rect | null): void => {
    for (const id of ids) {
      const node = scene.get(id as never);
      if (node === undefined) continue;
      const pose = node.pose as Rect;
      const world = frame === null || compose === undefined ? pose : compose(frame as never, pose as never) as Rect;
      const trait = diagramContainerOf(node);
      // A region's members may be drawn past its body, so a point outside it is still looked for in them. A hidden
      // region takes nothing (`childVerdict`), but what it holds may be on a layer still drawn.
      if (trait !== null) {
        const p = worldToLocal(targetTransformOf(world), point.x, point.y);
        const holds = p !== null && rectContainsPointHalfOpen(bodyBox(world, regionHeaderOf(node)), p.x, p.y);
        const takes = trait.role === 'container' || trait.role === 'lane';
        if (holds && takes && childVerdict(scene as unknown as ChildReader, id as never, [], verdict) === true) best = id;
      }
      // An envelope is no frame: its children are stored in the one above it.
      walk(scene.childrenOf(id as never), definesFrame(node) ? world : frame);
    }
  };
  walk(scene.roots, null);
  return best;
}

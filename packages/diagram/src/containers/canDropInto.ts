import { pathContainsPoint, rectContainsPointHalfOpen, type Rect } from '@weasel-js/geom';
import { diagramEdgeOf } from '../edgeTrait';
import { diagramLabelOf } from '../labelTrait';
import { DIAGRAM_TRAIT_KEY } from '../trait';
import {
  childVerdict, scenePoseFrame, shownClipsAbove, targetTransformOf, worldToLocal, refusalOf, type AnyScene, type ArrivingNode, type CanDropIntoDep, type DropVerdict, type Scene,
} from '@weasel-js/core';
import { poolAxisOf } from './containerStencils';
import { regionAxisOf } from './laneStack';
import { bodyBox, diagramContainerOf, regionHeaderOf, type ContainerRole } from './trait';

/** Whether the nodes `ids` may move into the container or lane `container`, while `leaving`, when given, leave it in the
 *  same edit, and `arriving`, when given, join it without being in the scene yet, as a stencil dropped there does. */
export type CanReparent = (
  ids: readonly string[], container: string, leaving?: readonly string[], arriving?: readonly ArrivingNode[],
) => DropVerdict;

/**
 * The `canDropInto` dep for a diagram scene. A container or a lane takes
 * shapes and other containers, a pool takes only lanes stacking along its
 * axis (so no insert lands in one), and a lane goes nowhere but a pool. A stencil body, an edge, or a label takes nothing, and
 * edges and labels are never dropped in: they stay where they are, drawn from
 * what they are attached to. A plain group — a group carrying no diagram
 * trait — takes anything but a lane, and nothing else takes anything. A node may always stay in the parent it is
 * already in. `canReparent` is asked about a move the rules allow
 * into a container the nodes are not already in, and has the last word; an insert, a copy, or a paste asks it with no `ids` and what it adds as `arriving`.
 */
export function diagramCanDropInto(
  scene: { get(id: never): { id: string; kind: 'mark' | 'group'; data: unknown; parent?: string | null } | undefined },
  canReparent?: CanReparent,
): CanDropIntoDep {
  const nodeOf = (id: string) => scene.get(id as never);
  const attachedNode = (node: ArrivingNode | undefined) =>
    node?.data !== undefined && (diagramEdgeOf(node as { data: unknown }) !== null || diagramLabelOf(node as { data: unknown }) !== null);
  const attached = (id: string) => attachedNode(nodeOf(id));
  const roleIn = (node: ArrivingNode | undefined) => (node?.data === undefined ? null : diagramContainerOf(node as { data: unknown })?.role ?? null);
  const allowed = (parent: string, ids: readonly string[], arriving: readonly ArrivingNode[]): boolean => {
    const node = nodeOf(parent);
    const joining = [...ids.map(nodeOf), ...arriving];
    if (node === undefined || joining.some(attachedNode)) return false;
    const role = roleIn(node);
    if (role === 'pool') {
      // A lane is built for its pool's axis, header and layout both, so it moves only into a pool stacking the same way.
      const axis = poolAxisOf(node);
      return joining.length > 0 && joining.every((n) => roleIn(n) === 'lane' && (regionAxisOf(n as { data: unknown }) ?? axis) === axis);
    }
    if (joining.some((n) => roleIn(n) === 'lane')) return false;
    if (role !== null) return joining.every((n) => roleIn(n) !== 'pool');
    return node.kind === 'group' && !hasDiagramTrait(node);
  };
  return (parent, ids, leaving, arriving) => {
    // A drag within the parent the nodes already sit in is no reparent, whatever that parent would take in.
    if (ids.length > 0 && !arriving?.length && ids.every((id) => nodeOf(id)?.parent === parent)) return nodeOf(parent) !== undefined && !ids.some(attached);
    if (!allowed(parent, ids, arriving ?? [])) return false;
    if (canReparent === undefined) return true;
    // Children leaving `parent` in the same edit, as in a swap, are passed on, so a capacity can count them out.
    if (arriving !== undefined) return canReparent(ids, parent, leaving ?? [], arriving);
    return leaving === undefined ? canReparent(ids, parent) : canReparent(ids, parent, leaving);
  };
}

function hasDiagramTrait(node: { data: unknown }): boolean {
  const data = node.data;
  return data !== null && typeof data === 'object' && (data as Record<string, unknown>)[DIAGRAM_TRAIT_KEY] != null;
}

/** Where a new node dropped at a point goes: the container or lane it joins, `null` for the top level. With `refuse`,
 *  `container` turned it away for that reason, and it goes nowhere. */
export interface DiagramDrop {
  container: string | null;
  refuse?: string;
}

/**
 * The container or lane painted on top at `point`, of those whose body holds it and that would admit a new node of
 * `role` (`null` for a shape): where an insert at `point` goes. Each is looked for where it is drawn, scrolled with
 * its container's content and, where its pose is derived, at the derived one; a member lies over the region it is in
 * on the same layer, and may overhang its body. A region admits it as core's insert asks (`childVerdict`): not when
 * locked or hidden, and as `canDropInto` says, {@link diagramCanDropInto} when absent. One answering `false` is passed
 * over for the region around it, and one refusing with a reason is the answer, with that reason. The top level is the
 * answer for a pool, always. `arriving` is what `canDropInto` is told of the node.
 */
export function diagramDropAt<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  point: { x: number; y: number },
  role: ContainerRole | null,
  canDropInto?: CanDropIntoDep,
  arriving: ArrivingNode = {},
): DiagramDrop {
  if (role === 'pool' || role === 'lane') return { container: null };
  const drawn = scene as unknown as AnyScene;
  const verdict = canDropInto ?? diagramCanDropInto(drawn);
  const frame = scenePoseFrame(drawn);
  const clipsAbove = shownClipsAbove(drawn, (id) => frame.world(id));
  let best: DiagramDrop = { container: null };
  for (const node of drawn.renderOrderNodes()) {
    const taker = diagramContainerOf(node)?.role;
    if (taker !== 'container' && taker !== 'lane') continue;
    const world = frame.world(node.id) as Rect;
    const p = worldToLocal(targetTransformOf(world), point.x, point.y);
    if (p === null || !rectContainsPointHalfOpen(bodyBox(world, regionHeaderOf(node)), p.x, p.y)) continue;
    if (!clipsAbove(node.id).every((clip) => pathContainsPoint(clip, point.x, point.y))) continue;
    const answer = childVerdict(drawn, node.id, [], verdict, undefined, [arriving]);
    const refuse = refusalOf(answer);
    if (refuse !== null) best = { container: node.id, refuse };
    else if (answer === true) best = { container: node.id };
  }
  return best;
}

/** The container or lane {@link diagramDropAt} puts a new node in: null for the top level, and where one refuses it. */
export function diagramDropParentAt<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  point: { x: number; y: number },
  role: ContainerRole | null,
  canDropInto?: CanDropIntoDep,
): string | null {
  const drop = diagramDropAt(scene, point, role, canDropInto);
  return drop.refuse === undefined ? drop.container : null;
}

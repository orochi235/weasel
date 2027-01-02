/**
 * Which members a reorderable cluster or container holds, and what moves with
 * each. Plain reads of the scene; `clusterReorder.ts` builds a reorder's slots
 * from them.
 */
import type { FramedRect as Bounds } from '@weasel-js/geom';
import { diagramContainerOf, findRegionTitle } from './containers/trait';
import { diagramEdgeOf } from './edgeTrait';
import { diagramAnchorOf, diagramClusterOf } from './clusterBox';
import { diagramLabelOf } from './labelTrait';

/** The scene reads a reorder makes. */
export interface ReorderScene {
  get(id: string): { id: string; data: unknown; dependsOn?: unknown; parent?: string | null } | undefined;
  renderOrderNodes(): Iterable<{ id: string; data: unknown; dependsOn?: unknown }>;
  /** A container's children, which a reorder carries with it. Absent, every node is a leaf. */
  childrenOf?(id: string): readonly string[];
}

/** A cluster or container whose members are carried along one axis, and the member a press picked up. */
export interface ReorderTarget {
  /** The cluster's or the container's id. */
  parent: string;
  axis: 'x' | 'y';
  member: string;
  /** The cluster's members, in the order they stand along the axis. */
  members: readonly string[];
}

const depsOf = (node: { dependsOn?: unknown } | undefined): string[] =>
  Array.isArray(node?.dependsOn) ? (node.dependsOn as string[]) : [];

/** The cluster box directly holding each node or cluster. A wire label a box takes in is not one of its members. */
function holders(scene: ReorderScene): Map<string, string> {
  const out = new Map<string, string>();
  for (const node of scene.renderOrderNodes()) {
    if (diagramClusterOf(node) === null) continue;
    for (const dep of depsOf(node)) {
      const member = scene.get(dep);
      if (member !== undefined && diagramLabelOf(member) === null) out.set(dep, node.id);
    }
  }
  return out;
}

/** The members of `holder`, the way {@link holderOf} counts them: a cluster's, or a container's children but its title. */
export function membersOf(scene: ReorderScene, holder: string): string[] {
  const node = scene.get(holder);
  const children = scene.childrenOf?.(holder) ?? [];
  const title = findRegionTitle(holder, children, (id) => id, (id) => scene.get(id)?.data);
  const ids = node !== undefined && diagramClusterOf(node) !== null
    ? depsOf(node)
    : children.filter((id) => id !== title);
  return ids.filter((id) => {
    const member = scene.get(id);
    return member !== undefined && diagramLabelOf(member) === null && diagramEdgeOf(member) === null;
  });
}

/** The cluster box directly holding `id`, else the container it is a child of. */
function holderOf(scene: ReorderScene, held: ReadonlyMap<string, string>, id: string): string | undefined {
  const cluster = held.get(id);
  if (cluster !== undefined) return cluster;
  const parent = scene.get(id)?.parent;
  const node = parent == null ? undefined : scene.get(parent);
  return node !== undefined && diagramContainerOf(node)?.role === 'container' ? node.id : undefined;
}

const axisOf = (node: { data: unknown }): 'x' | 'y' | undefined =>
  diagramClusterOf(node)?.reorder ?? diagramContainerOf(node)?.reorder;

/**
 * The reorderable cluster or container a press on `id` carries a member of: the
 * nearest one above `id` with `reorder` set, and its member on the way up —
 * `id` itself, or the cluster or container holding it. A container's title
 * stands for the container. `null` when none above
 * it reorders, and when the climb comes back round to a box it has passed.
 */
export function reorderTargetOf(
  scene: ReorderScene,
  id: string,
  boxOf: (id: string, holder: string) => Bounds | null,
): ReorderTarget | null {
  const held = holders(scene);
  // `dependsOn` is not checked for loops, so two boxes may hold each other: each is climbed past once.
  const climbed = new Set<string>();
  for (let member = id, holder = holderOf(scene, held, id); holder !== undefined && !climbed.has(holder); member = holder, holder = holderOf(scene, held, holder)) {
    climbed.add(holder);
    const axis = axisOf(scene.get(holder)!);
    if (axis === undefined) continue;
    const members = membersOf(scene, holder);
    // Its title, a label, or an edge: drawn with the holder, and no member of it.
    if (!members.includes(member)) continue;
    const ordered = orderAlong(axis, members.map((id) => ({ id, bounds: boxOf(id, holder) ?? EMPTY_BOUNDS })));
    return { parent: holder, axis, member, members: ordered.map((entry) => entry.id) };
  }
  return null;
}

const EMPTY_BOUNDS: Bounds = { x: 0, y: 0, width: 0, height: 0 };

export function orderAlong<T extends { bounds: Bounds }>(axis: 'x' | 'y', members: T[]): T[] {
  const start = ({ bounds }: T) => axis === 'x' ? bounds.x : bounds.y;
  return members.sort((a, b) => start(a) - start(b));
}

/** `member` and everything drawn with it: a cluster's members and the labels it
 *  takes in, all the way down, every container's children, and every node
 *  anchored to any of those. */
export function carriedWith(scene: ReorderScene, member: string): Set<string> {
  const out = new Set<string>();
  const visit = (id: string) => {
    if (out.has(id)) return;
    out.add(id);
    const node = scene.get(id);
    if (node !== undefined && diagramClusterOf(node) !== null) depsOf(node).forEach(visit);
    scene.childrenOf?.(id).forEach(visit);
  };
  visit(member);
  for (const node of scene.renderOrderNodes()) {
    const on = depsOf(node)[0];
    if (on !== undefined && out.has(on) && diagramAnchorOf(node) !== null) out.add(node.id);
  }
  return out;
}

/**
 * `diagramScene`'s containers and pools: which nodes and regions each region
 * holds, and what layout sees of them. `dataContainerPlace.ts` places them and
 * builds their specs.
 */
import type { Vec2 } from '@weasel-js/core/math';
import type { ClusterInset } from './cluster';
import { CONTAINER_HEADER } from './containers/layouts';
import { MIN_LANE_SIZE } from './containers/laneStack';
import type { ContainerRole } from './containers/trait';
import { DEFAULT_LANE_SIZE, DEFAULT_POOL_ACROSS, type DataContainer, type NodeStyle } from './dataTypes';
import type { GraphCluster, GraphNode } from './graph';
import type { Rect } from '@weasel-js/geom';

/** A container's size when it gives no box and holds nothing to fit. */
export const EMPTY_CONTAINER = { width: 240, height: 160 };

/** A container, pool, or lane with its members settled. */
export interface DataRegion {
  id: string;
  role: ContainerRole;
  /** The axis its pool stacks along; `'y'` for a plain container. */
  axis: 'x' | 'y';
  label?: string;
  style?: string;
  colors?: Partial<NodeStyle>;
  /** The region it is directly inside. */
  parent?: string;
  /** What it holds directly: a pool its lanes, else node and container ids. */
  direct: string[];
  /** A container's or a pool's own box. */
  box?: Rect;
  /** A lane's size along its pool's stack. */
  size?: number;
  /** Nobody set its size: a pool or an empty container with no `box`, a lane with no `size`, or one still at its data's `laidOut`. */
  unsized: boolean;
  pinned: boolean;
  /** A container whose box fits what it holds: one with no `box` that holds something. */
  fitted: boolean;
  /** A lane's place in its pool. */
  index: number;
  /** A container's reorder axis. */
  reorder?: 'x' | 'y';
}

/** Every region, outer before inner, and the region each node or region is directly inside. */
export interface DataRegions {
  regions: readonly DataRegion[];
  parentOf: ReadonlyMap<string, string>;
}

/** Why {@link containerParents} passed over a member a region claims: another region claimed it first, or taking it
 *  would put a container inside itself. */
export type RefusedClaim = 'taken' | 'loop';

/**
 * Which region each node and region of `containers` is directly inside, by the rule `diagramScene` draws: every pool's
 * lanes under it first, then each container's `members` and each pool lane's `members`, in order, a member staying in
 * the first region to claim it. A pool's `members` and a container's `lanes` are ignored; a pool, a lane, an id that is
 * neither a container nor one of `nodeIds`, and a claim that would put a container inside itself are passed over.
 * `onRefused` hears of a member another region claimed first and of a loop, not of the rest. A repeated id is taken
 * at its first place; `diagramScene` refuses one.
 */
export function containerParents(
  containers: readonly DataContainer[],
  nodeIds: ReadonlySet<string>,
  onRefused?: (id: string, holder: string, why: RefusedClaim) => void,
): Map<string, string> {
  const roles = new Map<string, ContainerRole>();
  const parentOf = new Map<string, string>();
  for (const c of containers) {
    if (roles.has(c.id)) continue;
    roles.set(c.id, c.role);
    if (c.role !== 'pool') continue;
    for (const l of c.lanes ?? []) {
      if (roles.has(l.id)) continue;
      roles.set(l.id, 'lane');
      parentOf.set(l.id, c.id);
    }
  }
  const claim = (holder: string, id: string) => {
    const role = roles.get(id);
    if (role === undefined ? !nodeIds.has(id) : role !== 'container') return;
    const was = parentOf.get(id);
    if (was !== undefined) {
      if (was !== holder) onRefused?.(id, holder, 'taken');
      return;
    }
    for (let at: string | undefined = holder; at !== undefined; at = parentOf.get(at)) {
      if (at === id) {
        onRefused?.(id, holder, 'loop');
        return;
      }
    }
    parentOf.set(id, holder);
  };
  for (const c of containers) {
    if (c.role === 'container') for (const m of c.members ?? []) claim(c.id, m);
    else for (const l of c.lanes ?? []) for (const m of l.members ?? []) claim(l.id, m);
  }
  return parentOf;
}

/**
 * Settle what each region holds, by {@link containerParents}. Throws on a container or lane id already in `ids`, and
 * adds each to it.
 */
export function resolveContainers(
  containers: readonly DataContainer[],
  ids: Set<string>,
  nodeIds: ReadonlySet<string>,
): DataRegions {
  const byId = new Map<string, DataRegion>();
  const declare = (r: DataRegion) => {
    if (ids.has(r.id)) throw new Error(`diagramScene: container id "${r.id}" is already a node, cluster, or container id`);
    ids.add(r.id);
    byId.set(r.id, r);
  };
  const base = { direct: [], pinned: false, fitted: false, index: 0 };
  for (const c of containers) {
    const axis = c.role === 'pool' ? c.axis ?? 'y' : 'y';
    declare({
      ...base, direct: [], id: c.id, role: c.role, axis, pinned: c.pinned === true,
      unsized: c.box === undefined || (c.laidOut?.width === c.box.width && c.laidOut.height === c.box.height),
      ...(c.label !== undefined ? { label: c.label } : {}), ...(c.style !== undefined ? { style: c.style } : {}),
      ...(c.colors !== undefined ? { colors: c.colors } : {}),
      ...(c.box !== undefined ? { box: { ...c.box } } : {}),
      ...(c.role === 'container' && c.reorder !== undefined ? { reorder: c.reorder } : {}),
    });
    if (c.role !== 'pool') continue;
    (c.lanes ?? []).forEach((l, index) => {
      declare({
        ...base, direct: [], id: l.id, role: 'lane', axis, index, parent: c.id, unsized: l.size === undefined || l.laidOut === l.size,
        ...(l.label !== undefined ? { label: l.label } : {}), ...(l.size !== undefined ? { size: l.size } : {}),
        ...(l.colors !== undefined ? { colors: l.colors } : {}),
      });
    });
  }
  const parentOf = containerParents(containers, nodeIds);
  // Lanes first, in their pool's order, then members in the order they were claimed.
  for (const [id, holder] of parentOf) byId.get(holder)!.direct.push(id);
  const regions: DataRegion[] = [];
  const visit = (r: DataRegion) => {
    const parent = parentOf.get(r.id);
    if (parent !== undefined) r.parent = parent;
    r.fitted = r.role === 'container' && r.box === undefined && r.direct.length > 0;
    regions.push(r);
    for (const id of r.direct) {
      const inner = byId.get(id);
      if (inner !== undefined) visit(inner);
    }
  };
  for (const r of byId.values()) if (!parentOf.has(r.id)) visit(r);
  return { regions, parentOf };
}

/** What layout sees of the regions. */
export interface ContainerLayout {
  /** Each outermost boxed region, as one node at its box. */
  nodes: GraphNode[];
  /** Each fitted container outside every boxed region, kept together as a cluster. */
  clusters: GraphCluster[];
  /** The fitted container each node layout sees is directly inside. */
  clusterOf: ReadonlyMap<string, string>;
  /** Every node and region inside a boxed region, which layout does not see. */
  hidden: ReadonlySet<string>;
  /** The outermost boxed region holding `id` or being it, else `id`: what an edge's end ranks against. */
  endOf(id: string): string;
}

/** The inset a fitted container keeps around what it holds: its header, and `pad` all round. */
export const fittedInset = (pad: number): ClusterInset => ({ top: CONTAINER_HEADER.size + pad, right: pad, bottom: pad, left: pad });

/** A pool's lane sizes along its stack, each at least `MIN_LANE_SIZE`: a given `size` is raised to that first, and
 *  the lanes giving none share what the box leaves after those, each floored the same way. The last lane takes up any
 *  room left over; lanes that need more than `along` overrun it, and {@link poolBoxFor} grows the box to hold them. */
export function laneSizes(lanes: readonly DataRegion[], along: number | undefined): number[] {
  if (along === undefined) return lanes.map((l) => Math.max(MIN_LANE_SIZE, l.size ?? DEFAULT_LANE_SIZE));
  const given = lanes.reduce((s, l) => s + (l.size === undefined ? 0 : Math.max(MIN_LANE_SIZE, l.size)), 0);
  const unsized = lanes.filter((l) => l.size === undefined).length;
  const share = unsized === 0 ? 0 : Math.max(MIN_LANE_SIZE, (along - given) / unsized);
  const sizes = lanes.map((l) => (l.size === undefined ? share : Math.max(MIN_LANE_SIZE, l.size)));
  const left = along - sizes.reduce((s, n) => s + n, 0);
  if (sizes.length > 0 && left > 0) sizes[sizes.length - 1] = sizes[sizes.length - 1]! + left;
  return sizes;
}

/** A pool's `box`, grown along its stack to hold its lanes, and their sizes in it. */
export function poolBoxFor(r: DataRegion, lanes: readonly DataRegion[], box: Rect): { box: Rect; sizes: number[] } {
  const along = r.axis === 'y' ? box.height : box.width;
  const sizes = laneSizes(lanes, r.box === undefined ? undefined : along);
  const total = sizes.reduce((s, n) => s + n, 0);
  if (total <= along) return { box, sizes };
  return { box: r.axis === 'y' ? { ...box, height: total } : { ...box, width: total }, sizes };
}

/** The box a boxed region starts at: its own, or a default size at `seed`. */
function startBox(r: DataRegion, lanes: readonly DataRegion[], seed: Vec2): Rect {
  if (r.box !== undefined) return r.role === 'pool' ? poolBoxFor(r, lanes, r.box).box : r.box;
  if (r.role !== 'pool') return { ...seed, ...EMPTY_CONTAINER };
  const along = Math.max(MIN_LANE_SIZE, laneSizes(lanes, undefined).reduce((s, n) => s + n, 0));
  return r.axis === 'y'
    ? { ...seed, width: DEFAULT_POOL_ACROSS, height: along }
    : { ...seed, width: along, height: DEFAULT_POOL_ACROSS };
}

/**
 * What layout sees of `regions`: an outermost boxed region is one node, a
 * fitted container outside every boxed region is a cluster around what it
 * holds, and everything inside a boxed region is hidden. `seed` is where a
 * region giving no box starts, by its place among the regions.
 */
export function containerLayoutNodes(
  { regions, parentOf }: DataRegions,
  opts: { padding: number; seed: (k: number) => Vec2 },
): ContainerLayout {
  const byId = new Map(regions.map((r) => [r.id, r]));
  const rootOf = new Map<string, string>();
  for (const r of regions) {
    const outer = r.parent === undefined ? undefined : rootOf.get(r.parent);
    const root = outer ?? (r.fitted ? undefined : r.id);
    if (root !== undefined) rootOf.set(r.id, root);
  }
  const endOf = (id: string): string => {
    if (byId.has(id)) return rootOf.get(id) ?? id;
    const parent = parentOf.get(id);
    return (parent === undefined ? undefined : rootOf.get(parent)) ?? id;
  };
  const hidden = new Set<string>([...parentOf.keys()].filter((id) => endOf(id) !== id));
  const nodes: GraphNode[] = [];
  regions.forEach((r, k) => {
    if (rootOf.get(r.id) !== r.id) return;
    const lanes = r.direct.flatMap((id) => { const l = byId.get(id); return l?.role === 'lane' ? [l] : []; });
    nodes.push({ id: r.id, bounds: startBox(r, lanes, opts.seed(k)), pinned: r.pinned });
  });
  const seen = (id: string) => !hidden.has(id) && !(byId.get(id)?.fitted ?? false);
  const below = (r: DataRegion): string[] =>
    r.direct.flatMap((id) => (seen(id) ? [id] : byId.get(id)?.fitted === true && !hidden.has(id) ? below(byId.get(id)!) : []));
  const clusters: GraphCluster[] = [];
  const clusterOf = new Map<string, string>();
  for (const r of regions) {
    if (!r.fitted || hidden.has(r.id) || rootOf.has(r.id)) continue;
    clusters.push({ id: r.id, members: below(r), inset: fittedInset(opts.padding), ...(r.parent !== undefined ? { parent: r.parent } : {}) });
    for (const id of r.direct) if (seen(id)) clusterOf.set(id, r.id);
  }
  return { nodes, clusters, clusterOf, hidden, endOf };
}

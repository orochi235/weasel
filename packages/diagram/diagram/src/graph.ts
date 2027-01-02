/**
 * `Graph` — the adjacency index a layout runs over.
 *
 * Built from the scene on demand, used, and thrown away. Rebuilding per layout
 * invocation is deliberate — a maintained index is a cache to invalidate on
 * every add, delete, reparent, and `dependsOn` edit, and layout is not on the
 * hot path.
 */
import { labelExtents } from './labels/extent';
import type { Point as Vec2 } from '@weasel-js/geom';
import type { Aabb } from '@weasel-js/geom/3d';
import { DEFAULT_CLUSTER_INSET, insetOf, type ClusterInset } from './cluster';
import { expandClusterEdges } from './clusterEdges';
import { diagramContainerOf, isFittedContainer, type DiagramContainer } from './containers/trait';
import { diagramEdgeOf, layoutOwnsPort, layoutOwnsRoute, layoutWritesRoute, type DiagramEdge } from './edgeTrait';
import { nestClusters } from './clusterTree';
import { diagramLabelOf, type DiagramLabel } from './labelTrait';
import { frameFor, type FrameOptions } from './layoutFrame';
import type { Bounds, Outline } from './outline';
import { drawnOutlineOf } from './outlineContext';
import { portsAt } from './recordedLayout';
import { diagramNodeOf, type DiagramNodeLike, type DiagramNodeReader } from './trait';
import type { DiagramNode, PortSpec } from './types';

/** A scene node as the graph reads it. `dependsOn` is what an edge's two
 *  endpoints are: the edge trait names *ports*, and the nodes those ports are
 *  on are the dependencies the derivation already runs on. */
export interface GraphNodeLike extends DiagramNodeLike {
  dependsOn?: readonly string[] | 'children';
  /** The scene node it is a child of: a container holding it, say. */
  parent?: string | null;
}

/** Where the graph gets its nodes. The same thunk shape the port affordance
 *  takes, so one source answers both. `hidden` and `locked` are what
 *  `sceneParticipants` reports of each: a locked edge's route and a locked
 *  label's place are never written, so layout keeps no room for them, and a
 *  locked participant never moves, so it is pinned. */
export type GraphSource<TPose> = () => Iterable<{ node: GraphNodeLike; pose: TPose; hidden?: boolean; locked?: boolean }>;

/** One participant. */
export interface GraphNode {
  id: string;
  /** Where it is now, in world coordinates. */
  bounds: Bounds;
  /** The box it covers in three dimensions, where the frame answers one
   *  (`LayoutFrame.box3`). `bounds` is that box's face on the plane. */
  box3?: Aabb;
  /** Layout must not move it. */
  pinned: boolean;
  /** The innermost cluster it belongs to, when it belongs to one. */
  cluster?: string;
  /** Where its ports sit. Absent, the four compass midpoints
   *  (`DEFAULT_PORTS`). */
  ports?: readonly PortSpec[];
  /** The shape its ports are cast onto, as `portsOf` casts them. Absent,
   *  its bounds. */
  outline?: Outline;
  /** Whether it holds rows, which its `outline` may leave room for. Default false. */
  labeled?: boolean;
  /** How far past `bounds` it reaches (`DiagramNode.margin`). `planOf` and the layered layout use
   *  the bounds grown by this margin. */
  margin?: ClusterInset;
}

/** A box drawn around some participants, which a layout keeps together and
 *  leaves room for. */
export interface GraphCluster {
  id: string;
  /** Every participant inside, through any cluster nested in this one, in
   *  source order. */
  members: readonly string[];
  /** Room the box keeps around what it holds, in world units. */
  inset: ClusterInset;
  /** The narrowest its box may be across the world x axis, which a layout
   *  leaves room for. */
  minWidth?: number;
  /** The cluster this one is directly inside. */
  parent?: string;
  /** Its direct members, nodes and clusters, in the order a layered layout
   *  keeps them across every rank: set for a cluster that reorders. */
  ordered?: readonly string[];
  /** Where its box's ports sit, as a participant's do. Absent, the four
   *  compass midpoints (`DEFAULT_PORTS`). */
  ports?: readonly PortSpec[];
  /** The shape its box's ports are cast onto. Absent, its box. */
  outline?: Outline;
  /** Whether it holds rows, which its `outline` may leave room for. Default false. */
  labeled?: boolean;
}

/** One connection. `id` is the edge node's own id, so a caller can go back to
 *  the scene for its trait. */
export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  /** The port it leaves `from` by, when it names one. */
  fromPort?: string;
  /** The port it arrives at `to` by, when it names one. */
  toPort?: string;
  /** Room its label needs: the label's box, and how far its near side sits
   *  from the wire (`DiagramLabel.offset`). `layered` sets the label beside
   *  its wire in a rank of its own. */
  label?: EdgeLabelRoom;
  /** The scene label the room was measured for. */
  labelId?: string;
  /** At least one endpoint was ranked against a region containing it. */
  regionEndpoint?: true;
  /** Where its route runs now, from `from` to `to`. `layered` starts each
   *  placeholder where the route already crosses that rank, so a re-run keeps
   *  the order the last one settled on. */
  waypoints?: readonly Vec2[];
  /** Its route is someone's own: layout leaves it, and keeps no room for it
   *  in the ranks it crosses. */
  authored?: boolean;
  /** The edge as drawn, when this one stands in for an edge to or from a
   *  cluster (see `expandClusterEdges`), with the port it names at a cluster
   *  end. */
  origin?: { id: string; from: string; to: string; fromPort?: string; toPort?: string };
}

/** The room a {@link GraphEdge}'s label takes, in world units. */
export interface EdgeLabelRoom {
  width: number;
  height: number;
  /** Between the wire and the label's near side, to the left of the
   *  direction of travel; negative for the right. Default 0, which centers
   *  the label on the wire. */
  offset?: number;
}

/**
 * Nodes, edges, and the two adjacency reads a layout needs.
 *
 * Every list is in source order — render order, when the source is a scene —
 * which is what a layout's tiebreaks resolve against.
 */
export interface Graph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
  /** Absent or empty for a graph with no clusters. */
  readonly clusters?: readonly GraphCluster[];
  node(id: string): GraphNode | undefined;
  /** Edges leaving `id`, in source order. */
  outgoing(id: string): readonly GraphEdge[];
  /** Edges arriving at `id`, in source order. */
  incoming(id: string): readonly GraphEdge[];
}

/** Options for {@link buildGraph}: how the trait is read, and the plane a
 *  pose's box is read on. Both default to the kit's own. */
export interface BuildGraphOptions<TPose> extends FrameOptions<TPose> {
  read?: DiagramNodeReader;
}

/**
 * Read a graph out of a source of scene nodes.
 *
 * A node is an edge if it carries the edge trait and names exactly two
 * dependencies; a cluster if its trait carries `cluster`, with its dependencies as
 * its members, which may be clusters themselves (see `nestClusters`); a participant if the reader hands back any other
 * `DiagramNode`; and otherwise not in the diagram at all. A fitted container
 * (`DiagramContainer.fitted`) is a cluster around the nodes and regions it
 * holds, as `diagramScene` lays one out; any other container or pool is one
 * participant at its box, holding what it holds. An edge whose
 * endpoints are not both participants or clusters is dropped, and an edge to a
 * cluster ranks against its members (see `expandClusterEdges`).
 */
export function buildGraph<TPose>(
  source: GraphSource<TPose>,
  opts: BuildGraphOptions<TPose> = {},
): Graph {
  const frame = frameFor(opts);
  const nodes: GraphNode[] = [];
  const byId = new Map<string, GraphNode>();
  const candidates: GraphEdge[] = [];
  const clusterNodes: {
    id: string; members: readonly string[]; inset: ClusterInset; minWidth?: number; reorders?: boolean; ports?: readonly PortSpec[]; outline?: Outline; labeled?: boolean;
  }[] = [];
  const routed = new Set<string>();
  const wanting = new Map<string, { id: string; at: DiagramLabel['at']; room: EdgeLabelRoom; hidden?: boolean; locked?: boolean }[]>();
  const items = [...source()];
  const outer = outermostRegions(items);
  const childrenOf = new Map<string, string[]>();
  for (const { node } of items) {
    if (typeof node.parent === 'string') childrenOf.set(node.parent, [...(childrenOf.get(node.parent) ?? []), node.id]);
  }

  for (const { node, pose, hidden, locked } of items) {
    const edge = diagramEdgeOf(node);
    if (edge !== null) {
      const deps = node.dependsOn;
      if (Array.isArray(deps) && deps.length === 2) {
        // An end inside a region ranks against the outermost region holding it.
        const from = outer.get(deps[0]!), to = outer.get(deps[1]!);
        // Ends that resolve to one region are inside it, as a node's own loop is not.
        if ((from !== undefined || to !== undefined) && (from ?? deps[0]) === (to ?? deps[1])) continue;
        const regionEndpoint = from !== undefined || to !== undefined;
        candidates.push({
          id: node.id,
          from: from ?? deps[0]!,
          to: to ?? deps[1]!,
          ...(regionEndpoint ? { regionEndpoint: true } : {}),
          ...(edge.from.port !== undefined && !layoutOwnsPort(edge.from) && from === undefined ? { fromPort: edge.from.port } : {}),
          ...(edge.to.port !== undefined && !layoutOwnsPort(edge.to) && to === undefined ? { toPort: edge.to.port } : {}),
          ...(edge.waypoints !== undefined && edge.waypoints.length > 0 ? { waypoints: edge.waypoints } : {}),
          ...(routeIsAuthored(edge, locked === true) ? { authored: true } : {}),
        });
        if (layoutRoomsLabelOf(edge, { locked: locked === true, regionEndpoint })) routed.add(node.id);
      }
      continue;
    }
    const label = diagramLabelOf(node);
    if (label !== null) {
      const deps = node.dependsOn;
      if (Array.isArray(deps) && deps.length === 1) {
        const { width, height } = labelExtents({ ...frame.box(pose), rotation: frame.rotation?.(pose) ?? 0 });
        const room = { width, height, ...(label.offset ? { offset: label.offset } : {}) };
        wanting.set(deps[0]!, [...(wanting.get(deps[0]!) ?? []), {
          id: node.id, at: label.at, room, ...(hidden === true ? { hidden } : {}), ...(locked === true ? { locked } : {}),
        }]);
      }
      continue;
    }
    const trait = diagramNodeOf(node, opts.read);
    if (trait === null || outer.has(node.id)) continue;
    const region = diagramContainerOf(node);
    if (region !== null && isFittedContainer(region)) {
      clusterNodes.push({ id: node.id, members: childrenOf.get(node.id) ?? [], inset: fittedInsetOf(region), ...boxPortsOf(trait) });
      continue;
    }
    if (trait.cluster !== undefined) {
      const deps = node.dependsOn;
      clusterNodes.push({
        id: node.id,
        members: Array.isArray(deps) ? deps : [],
        inset: insetOf(trait.cluster.inset),
        ...(trait.cluster.minWidth !== undefined ? { minWidth: trait.cluster.minWidth } : {}),
        ...(trait.cluster.reorder !== undefined ? { reorders: true } : {}),
        ...boxPortsOf(trait),
      });
      continue;
    }
    const bounds = frame.box(pose);
    const entry: GraphNode = {
      id: node.id,
      bounds,
      ...(frame.box3 !== undefined ? { box3: frame.box3(pose) } : {}),
      // A locked participant stays where it is, so a layout plans around it as around a pin.
      pinned: trait.pinned === true || locked === true,
      ...(trait.ports !== undefined ? { ports: portsAt(trait, trait.ports, bounds) } : {}),
      ...drawnOutlineOf(trait),
      ...(trait.margin !== undefined ? { margin: trait.margin } : {}),
    };
    nodes.push(entry);
    byId.set(entry.id, entry);
  }

  const declared = new Map(clusterNodes.map((g) => [g.id, g]));
  const live: GraphCluster[] = nestClusters(clusterNodes, (id) => byId.has(id)).map((g) => {
    for (const id of g.direct) {
      const node = byId.get(id);
      if (node !== undefined) node.cluster = g.id;
    }
    return {
      id: g.id,
      members: g.members,
      inset: declared.get(g.id)!.inset,
      ...(declared.get(g.id)!.minWidth !== undefined ? { minWidth: declared.get(g.id)!.minWidth } : {}),
      ...(g.parent !== undefined ? { parent: g.parent } : {}),
      ...(declared.get(g.id)!.reorders === true ? { ordered: g.direct } : {}),
      ...(declared.get(g.id)!.ports !== undefined ? { ports: declared.get(g.id)!.ports } : {}),
      ...(declared.get(g.id)!.outline !== undefined ? { outline: declared.get(g.id)!.outline } : {}),
      ...(declared.get(g.id)!.labeled === true ? { labeled: true } : {}),
    };
  });
  const known = (id: string) => byId.has(id) || live.some((g) => g.id === id);
  // Room beside a route layout writes only: an author's waypoints say where the
  // wire goes, and the label goes with it.
  const roomed = candidates.map((e) => {
    const room = routed.has(e.id) ? labelTakingRoom(wanting.get(e.id) ?? []) : undefined;
    return room !== undefined ? { ...e, label: room.room, labelId: room.id } : e;
  });
  return graphOf(nodes, expandClusterEdges(roomed.filter((e) => known(e.from) && known(e.to)), live), live);
}

/** A cluster box's own ports and outline, which its edges are drawn to. */
function boxPortsOf(trait: DiagramNode): { ports?: readonly PortSpec[]; outline?: Outline; labeled?: boolean } {
  return { ...(trait.ports !== undefined ? { ports: trait.ports } : {}), ...drawnOutlineOf(trait) };
}

/** For each node inside a boxed container or a pool, the outermost one holding
 *  it. A boxed region is laid out as one node of its box, and what it holds
 *  rides along with it, as `diagramScene` lays one out. A fitted container is
 *  no region here: it is a cluster. */
function outermostRegions(items: readonly { node: GraphNodeLike }[]): Map<string, string> {
  const parentOf = new Map<string, string>();
  const regions = new Set<string>();
  for (const { node } of items) {
    if (typeof node.parent === 'string') parentOf.set(node.id, node.parent);
    const c = diagramContainerOf(node);
    if (c !== null && c.role !== 'lane' && !isFittedContainer(c)) regions.add(node.id);
  }
  const out = new Map<string, string>();
  for (const { node } of items) {
    let found: string | undefined;
    // A cycle of parents has no outermost: the walk stops at the first repeat.
    const seen = new Set<string>([node.id]);
    for (let p = parentOf.get(node.id); p !== undefined && !seen.has(p); p = parentOf.get(p)) {
      seen.add(p);
      if (regions.has(p)) found = p;
    }
    if (found !== undefined) out.set(node.id, found);
  }
  return out;
}

/** The room a fitted container keeps around what it holds: its own `inset`,
 *  else its header and the default cluster inset all round. */
export function fittedInsetOf(region: DiagramContainer): ClusterInset {
  if (region.inset !== undefined) return region.inset;
  const pad = DEFAULT_CLUSTER_INSET;
  const header = region.header?.size ?? 0;
  const side = region.header?.side;
  return { top: pad + (side === 'top' ? header : 0), right: pad, bottom: pad, left: pad + (side === 'left' ? header : 0) };
}

const NONE: readonly GraphEdge[] = Object.freeze([]);

/** The graph over `nodes`, `edges`, and `clusters`, indexed for lookup. */
export function graphOf(nodes: GraphNode[], edges: GraphEdge[], clusters: GraphCluster[] = []): Graph {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = new Map<string, GraphEdge[]>();
  const into = new Map<string, GraphEdge[]>();
  for (const edge of edges) {
    push(out, edge.from, edge);
    push(into, edge.to, edge);
  }
  return {
    nodes,
    edges,
    clusters,
    node: (id) => byId.get(id),
    outgoing: (id) => out.get(id) ?? NONE,
    incoming: (id) => into.get(id) ?? NONE,
  };
}

/** Whether layout stations a label stationed at `at`: the default middle, or a
 *  point on its edge a layout chose (`laidOut`). A point with no mark is the
 *  author's, and stays where it is, as a label put at an end or a fraction
 *  does. */
export function labelFollowsLayout(at: DiagramLabel['at']): boolean {
  return at === 'mid' || (typeof at === 'object' && at.laidOut === true);
}

/** Whether an edge's route is someone's own, which layout leaves and keeps no
 *  rank room for: waypoints of the author's, or a lock, under which nothing is
 *  written. */
export function routeIsAuthored(edge: DiagramEdge, locked = false): boolean {
  return locked || !layoutOwnsRoute(edge);
}

/** Whether layout keeps room for a label beside `edge`, which it does exactly
 *  when it will write the route the room is beside: the route is one layout
 *  writes (an `avoid` connector's is not), no lock holds it, and neither end
 *  was ranked against a boxed region, whose plan is dropped. Split edges
 *  keep their labels on the stubs. The data path detects splits after its
 *  first layout. The data path
 *  (`diagramScene`), the scene's graph (`buildGraph`) and the writer
 *  (`routeWrites`) all ask this. */
export function layoutRoomsLabelOf(edge: DiagramEdge, opts: { locked?: boolean; regionEndpoint?: boolean } = {}): boolean {
  return opts.locked !== true && opts.regionEndpoint !== true && edge.offPage === undefined && layoutWritesRoute(edge);
}

/** Which of an edge's labels, in render order, takes the room layout leaves
 *  beside its wire: the first visible unlocked one stationed where layout may
 *  choose ({@link labelFollowsLayout}), else the first such hidden one. A
 *  locked label is never written, so it never takes the room; a hidden one
 *  takes it only when no visible one wants it, so hiding a lone label leaves
 *  the diagram as it was. */
export function labelTakingRoom<T extends { at: DiagramLabel['at']; hidden?: boolean; locked?: boolean }>(
  labels: readonly T[],
): T | undefined {
  let hidden: T | undefined;
  for (const label of labels) {
    if (label.locked === true || !labelFollowsLayout(label.at)) continue;
    if (label.hidden !== true) return label;
    hidden ??= label;
  }
  return hidden;
}

function push(index: Map<string, GraphEdge[]>, key: string, edge: GraphEdge): void {
  const list = index.get(key);
  if (list === undefined) index.set(key, [edge]);
  else list.push(edge);
}

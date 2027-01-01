/**
 * A diagram `Graph` as an ELK graph: participants as leaf nodes, clusters as
 * compound nodes nested the way the clusters are, the ports an edge names as
 * fixed ports, and each drawn edge once.
 *
 * Every ELK id is minted here rather than reused from the graph, so nothing a
 * caller names can collide across ELK's one id space for nodes, ports, edges
 * and labels. `ElkIndex` maps them back.
 */
import type { Point as Vec2 } from '@weasel-js/geom';
import {
  DEFAULT_PORTS,
  portSitesOf,
  portsOf,
  type EdgeLabelRoom,
  type Graph,
  type GraphCluster,
  type GraphNode,
  type Port,
} from '@weasel-js/diagram/layout';
import type { ElkExtendedEdge, ElkLabel, ElkNode, ElkPort } from 'elkjs/lib/elk-api.js';
import { sidesOf, type Face } from './elkEnds';

/** One drawn edge: a stand-in `expandClusterEdges` made folds back into this. */
export interface DrawnEdge {
  id: string;
  from: string;
  to: string;
  fromPort?: string;
  toPort?: string;
  label?: EdgeLabelRoom;
  authored: boolean;
}

/** ELK ids back to the graph's. */
export interface ElkIndex {
  nodes: Map<string, GraphNode>;
  clusters: Map<string, GraphCluster>;
  edges: Map<string, DrawnEdge>;
}

/** What `portsOf` reads to put `node`'s ports on the outline it is drawn with. */
const traitOf = (node: GraphNode) => ({
  ports: node.ports ?? DEFAULT_PORTS,
  ...(node.outline !== undefined ? { outline: node.outline } : {}),
  ...(node.labeled !== undefined ? { labeled: node.labeled } : {}),
});

/** Where each of a node's declared ports sits, as `portsOf` places them, for a node whose top-left is `at`. */
export function portPoints(node: GraphNode, at: Vec2): Port[] {
  const trait = traitOf(node);
  const pose = { x: at.x, y: at.y, width: node.bounds.width, height: node.bounds.height };
  return portsOf({ id: node.id, kind: 'mark', data: null }, pose, { read: () => trait });
}

/** Each of a node's places for `port`, `at` first, as `portSitesOf` lists them, for a node whose top-left is `at`. */
export function portSites(node: GraphNode, at: Vec2, port: string): Port[] {
  const trait = traitOf(node);
  const pose = { x: at.x, y: at.y, width: node.bounds.width, height: node.bounds.height };
  return portSitesOf({ id: node.id, kind: 'mark', data: null }, pose, port, { read: () => trait });
}

/** Every place each of a node's declared ports may sit, as `portSites` lists them, for a node whose top-left is `at`. */
export function portPlaces(node: GraphNode, at: Vec2): Port[] {
  return (node.ports ?? DEFAULT_PORTS).flatMap((spec) => portSites(node, at, spec.id));
}

/** Whether `port` on `node` may sit at more than one place. */
export function hasSites(node: GraphNode | undefined, port: string | undefined): boolean {
  return port !== undefined && (node?.ports ?? DEFAULT_PORTS).some((p) => p.id === port && (p.sites?.length ?? 0) > 0);
}

/** For an edge's ends at a port with `sites`, the index into `portSites` of the place each end takes. */
export interface EndSites {
  from?: number;
  to?: number;
}

/** Each drawn edge once, in graph order, naming only the ports its ends declare: a node's, or a cluster box's, whose
 *  port the edge as drawn carries on its `origin`. A port an end does not declare is no port. */
export function drawnEdges(graph: Graph): DrawnEdge[] {
  const clusters = new Map((graph.clusters ?? []).map((g) => [g.id, g]));
  const declares = (id: string, port: string | undefined) => {
    const end = graph.node(id) ?? clusters.get(id);
    return port !== undefined && end !== undefined && (end.ports ?? DEFAULT_PORTS).some((p) => p.id === port);
  };
  const seen = new Map<string, DrawnEdge>();
  for (const e of graph.edges) {
    const id = e.origin?.id ?? e.id;
    if (seen.has(id)) continue;
    const from = e.origin?.from ?? e.from;
    const to = e.origin?.to ?? e.to;
    // A stand-in's own ports are its node ends'; a cluster end's is on its origin.
    const fromPort = from === e.from ? e.fromPort : e.origin?.fromPort;
    const toPort = to === e.to ? e.toPort : e.origin?.toPort;
    seen.set(id, {
      id,
      from,
      to,
      ...(declares(from, fromPort) ? { fromPort } : {}),
      ...(declares(to, toPort) ? { toPort } : {}),
      ...(e.label !== undefined ? { label: e.label } : {}),
      authored: e.authored === true,
    });
  }
  return [...seen.values()];
}

/** The ELK graph for `graph`, its root carrying `layoutOptions`. Throws on a graph naming two of its participants and
 *  clusters by one id. An end at a port with `sites` is fixed at the place `sites` gives it, and is left to meet the node
 *  anywhere where it gives none. */
export function toElk(
  graph: Graph,
  layoutOptions: Record<string, string>,
  sites: ReadonlyMap<string, EndSites> = new Map(),
): { root: ElkNode; index: ElkIndex } {
  const index: ElkIndex = { nodes: new Map(), clusters: new Map(), edges: new Map() };
  const clusters = graph.clusters ?? [];
  const elkIdOf = new Map<string, string>();
  // An edge names its ends by id alone, so an id two of them share leaves it no way to say which it joins.
  const claim = (id: string, elkId: string) => {
    if (elkIdOf.has(id)) throw new Error(`diagram-elk: the graph names more than one participant or cluster "${id}"`);
    elkIdOf.set(id, elkId);
  };
  graph.nodes.forEach((n, i) => {
    claim(n.id, `n${i}`);
    index.nodes.set(`n${i}`, n);
  });
  clusters.forEach((g, i) => {
    claim(g.id, `g${i}`);
    index.clusters.set(`g${i}`, g);
  });

  // An authored edge still ranks its ends, as `layered` ranks them. ELK has no edge that ranks without holding room in
  // the ranks it crosses, so it keeps that room too, where `layered` drops the edge's chain.
  const edges = drawnEdges(graph).filter((e) => elkIdOf.has(e.from) && elkIdOf.has(e.to));
  // Each node's fixed ports, one per port and place, since two edges at one port may take different places.
  const named = new Map<string, Map<string, { port: string; site: number }>>();
  const endOf = (e: DrawnEdge, side: 'from' | 'to'): string => {
    const [id, port] = side === 'from' ? [e.from, e.fromPort] : [e.to, e.toPort];
    const site = hasSites(graph.node(id), port) ? sites.get(e.id)?.[side] : 0;
    // ELK meets a cluster's compound node anywhere: its ports are the diagram's box's, settled onto after layout.
    if (port === undefined || site === undefined || graph.node(id) === undefined) return elkIdOf.get(id)!;
    const elkPort = portId(elkIdOf.get(id)!, port, site);
    let ports = named.get(id);
    if (ports === undefined) named.set(id, (ports = new Map()));
    ports.set(elkPort, { port, site });
    return elkPort;
  };
  const ends = edges.map((e) => ({ source: endOf(e, 'from'), target: endOf(e, 'to') }));
  // Fixed ports fix every port on a node, and ELK gives an end meeting such a node anywhere a port at its corner. So a
  // free end there gets a port of its own, outgoing ends on the face the ranks leave by and incoming on the one they
  // arrive by, at its middle, as ELK would center them on a node with no fixed port.
  const free = new Map<string, Set<'out' | 'in'>>();
  const freeEnd = (id: string, end: string, way: 'out' | 'in'): string => {
    if (end !== elkIdOf.get(id) || !named.has(id)) return end;
    let ways = free.get(id);
    if (ways === undefined) free.set(id, (ways = new Set()));
    ways.add(way);
    return freePortId(end, way);
  };
  edges.forEach((e, i) => {
    ends[i] = { source: freeEnd(e.from, ends[i]!.source, 'out'), target: freeEnd(e.to, ends[i]!.target, 'in') };
  });

  const leaves = new Map<string | undefined, ElkNode[]>();
  // A node or cluster naming a cluster the graph does not hold sits at the top level, as it would with no cluster named.
  const known = (cluster: string | undefined) => (cluster !== undefined && index.clusters.has(elkIdOf.get(cluster) ?? '') ? cluster : undefined);
  const parentOf = clusterParents(clusters, known);
  const direction = directionOf(layoutOptions);
  for (const n of graph.nodes) {
    pushTo(leaves, known(n.cluster), leafOf(n, elkIdOf.get(n.id)!, named.get(n.id), free.get(n.id), direction));
  }
  const transposed = minimumTransposed(layoutOptions);
  // An ordered cluster's members keep their order through ELK's crossing minimization. Laid out on its own, a cluster
  // takes node model order from the root's options, through `inheritedOf`, and every node outside an ordered cluster
  // is marked free of it. With every level laid out at once ELK refuses model order on a compound node and gives
  // nested nodes none, so there an ordered cluster keeps its order semi-interactively instead: each member listed
  // gets a position in that order, which ELK holds within each rank.
  const atOnce = laidOutAtOnce(layoutOptions);
  const modelOrdered = !atOnce && clusters.some((g) => g.ordered !== undefined);
  const rootOptions = modelOrdered ? { ...MODEL_ORDER, ...layoutOptions } : layoutOptions;
  const inherited = inheritedOf(rootOptions);
  const boxOf = (g: GraphCluster): ElkNode => {
    const children = [...clusters.filter((c) => parentOf.get(c.id) === g.id).map(boxOf), ...(leaves.get(g.id) ?? [])];
    const order = g.ordered?.map((id) => elkIdOf.get(id));
    if (order !== undefined) inOrder(children, order);
    if (order !== undefined && atOnce) positionedIn(children, order);
    else if (modelOrdered && order === undefined) for (const child of children) child.layoutOptions = { ...child.layoutOptions, ...FREE_ORDER };
    // A cluster holding nothing is a leaf to ELK, which reads a leaf's minimum the right way round.
    const own = clusterOptions(g, transposed && children.length > 0);
    const semi = order !== undefined && atOnce ? SEMI_INTERACTIVE : {};
    return { id: elkIdOf.get(g.id)!, layoutOptions: { ...inherited, ...own, ...semi }, children };
  };

  const across = crossAxis(layoutOptions);
  const elkEdges: ElkExtendedEdge[] = edges.map((e, i) => {
    index.edges.set(`e${i}`, e);
    return {
      id: `e${i}`,
      sources: [ends[i]!.source],
      targets: [ends[i]!.target],
      // ELK leaves a label with no text at the origin, unplaced, in some graphs; the text is never measured, since the
      // size is given. An authored route keeps its label where its author put it, so the ranks keep no room for one.
      ...(e.label !== undefined && !e.authored ? { labels: [{ id: `e${i}l`, text: e.id, ...labelRoom(e.label, across) }] } : {}),
    };
  });

  const top = [...clusters.filter((g) => parentOf.get(g.id) === undefined).map(boxOf), ...(leaves.get(undefined) ?? [])];
  if (modelOrdered) for (const child of top) child.layoutOptions = { ...child.layoutOptions, ...FREE_ORDER };
  const root: ElkNode = {
    id: 'root',
    layoutOptions: rootOptions,
    children: top,
    edges: elkEdges,
  };
  return { root, index };
}

/** Each cluster's parent as ELK nests it: the one it names, where the graph holds it, and none for a cluster whose parents
 *  lead back to itself, which would otherwise never be reached from the root. */
function clusterParents(clusters: readonly GraphCluster[], known: (cluster: string | undefined) => string | undefined): Map<string, string | undefined> {
  const named = new Map(clusters.map((g) => [g.id, known(g.parent)]));
  const out = new Map<string, string | undefined>();
  for (const g of clusters) {
    const seen = new Set<string>();
    let at: string | undefined = g.id;
    while (at !== undefined && !seen.has(at)) {
      seen.add(at);
      at = named.get(at);
    }
    out.set(g.id, at === g.id ? undefined : named.get(g.id));
  }
  return out;
}

function leafOf(
  node: GraphNode,
  id: string,
  ports: ReadonlyMap<string, { port: string; site: number }> | undefined,
  free: ReadonlySet<'out' | 'in'> | undefined,
  direction: string | undefined,
): ElkNode {
  const leaf: ElkNode = { id, width: node.bounds.width, height: node.bounds.height };
  if (ports === undefined) return leaf;
  const elkPorts: ElkPort[] = [...ports].map(([elkId, { port, site }]) => {
    const placed = portSites(node, { x: 0, y: 0 }, port)[site]!;
    return { id: elkId, x: placed.point.x, y: placed.point.y, width: 0, height: 0, ...sideOptions(placed, node.bounds, direction) };
  });
  for (const way of free ?? []) elkPorts.push(freePort(freePortId(id, way), node.bounds, flowFace(direction, way)));
  return { ...leaf, ports: elkPorts, layoutOptions: { 'elk.portConstraints': 'FIXED_POS' } };
}

/** The face of a node the ranks leave it by (`out`) or arrive at it by (`in`), running down where nothing says. */
function flowFace(direction: string | undefined, way: 'out' | 'in'): Face {
  const downstream: Face = direction === 'UP' ? 'top' : direction === 'RIGHT' ? 'right' : direction === 'LEFT' ? 'left' : 'bottom';
  const opposite: Record<Face, Face> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  return way === 'out' ? downstream : opposite[downstream];
}

/** A port at the middle of `face` of a box `size`, on that side. */
function freePort(id: string, size: { width: number; height: number }, face: Face): ElkPort {
  const x = face === 'left' ? 0 : face === 'right' ? size.width : size.width / 2;
  const y = face === 'top' ? 0 : face === 'bottom' ? size.height : size.height / 2;
  return { id, x, y, width: 0, height: 0, layoutOptions: { 'elk.port.side': ELK_SIDES[face] } };
}

const ELK_SIDES: Record<Face, string> = { top: 'NORTH', right: 'EAST', bottom: 'SOUTH', left: 'WEST' };

/** The ELK side of a fixed port, from the sides `sidesOf` reads off its normal, so ELK does not guess one from where the
 *  port sits in a footprint grown by a margin. A corner takes the side the ranks run through, so its edge leaves along
 *  them. ELK moves a fixed port onto its side's border, so one inside the footprint gets a border offset that keeps it
 *  where it is. A port with no side is left to ELK. */
function sideOptions(port: Port, box: { width: number; height: number }, direction: string | undefined): Pick<ElkPort, 'layoutOptions'> {
  const sides = sidesOf(port);
  if (sides.length === 0) return {};
  const ranksAcross = direction === 'RIGHT' || direction === 'LEFT';
  const side = sides.find((f) => (f === 'left' || f === 'right') === ranksAcross) ?? sides[0]!;
  const { x, y } = port.point;
  const inside = side === 'top' ? y : side === 'bottom' ? box.height - y : side === 'left' ? x : box.width - x;
  return { layoutOptions: { 'elk.port.side': ELK_SIDES[side], ...(Math.abs(inside) > 1e-9 ? { 'elk.port.borderOffset': String(-inside) } : {}) } };
}

/** The root options in `options` a compound node takes as its own, since ELK configures each nested graph from that
 *  compound node's own options rather than passing the root's down: every one but those that are not a cluster's to
 *  take. Those are the root's alone (its coordinate frame and hierarchy handling), those describing the node itself,
 *  which `clusterOptions` sets (its padding and size), and, with every level laid out at once, the model-order ones,
 *  which ELK refuses on a compound node there. */
function inheritedOf(options: Readonly<Record<string, string>>): Record<string, string> {
  const atOnce = laidOutAtOnce(options);
  return Object.fromEntries(Object.entries(options).filter(([k]) => !ROOT_ONLY.test(k) && !NODE_OWN.test(k) && !(atOnce && MODEL_ORDER_ID.test(k))));
}

const ROOT_ONLY = /(^|\.)(json\.\w+|shapeCoords|edgeCoords|hierarchyHandling)$/;
/** `elk.padding` and `elk.nodeSize.*` under any id ELK takes for them: its full `org.eclipse.elk.` one or a dotted
 *  suffix of it. */
const NODE_OWN = /^(((org\.)?eclipse\.)?elk\.)?(padding|nodeSize\.\w+)$/;
const MODEL_ORDER_ID = /(^|\.)(considerModelOrder\.\w+|forceNodeModelOrder)$/;

/** Whether `options` lay every level of the hierarchy out at once, which ELK does only for layered, and only when
 *  asked to. */
function laidOutAtOnce(options: Readonly<Record<string, string>>): boolean {
  return layeredIn(options) && enumOption(options, 'hierarchyHandling') === 'INCLUDE_CHILDREN';
}

/** Members kept in the order a layered layout keeps them across every rank. */
const MODEL_ORDER = {
  'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  'elk.layered.crossingMinimization.forceNodeModelOrder': 'true',
};
/** A node outside every ordered cluster, which ELK is free to reorder. */
const FREE_ORDER = { 'elk.layered.considerModelOrder.noModelOrder': 'true' };

/** A graph whose nodes ELK keeps, within each rank, in the order of their positions, those with none left free. */
const SEMI_INTERACTIVE = { 'elk.layered.crossingMinimization.semiInteractive': 'true' };

/** Each of `children` that `ids` lists given a position in that order, which ELK reads semi-interactively. Placed on
 *  the diagonal, so the order holds across the ranks whichever way they run. */
function positionedIn(children: readonly ElkNode[], ids: readonly (string | undefined)[]): void {
  for (const child of children) {
    const at = ids.indexOf(child.id);
    if (at >= 0) child.layoutOptions = { ...child.layoutOptions, 'elk.position': `(${at},${at})` };
  }
}

/** `children` sorted in place into the order `ids` gives them, those it leaves out after the rest as they were. */
function inOrder(children: ElkNode[], ids: readonly (string | undefined)[]): void {
  const rank = (child: ElkNode) => {
    const at = ids.indexOf(child.id);
    return at < 0 ? ids.length : at;
  };
  children.sort((a, b) => rank(a) - rank(b));
}

function clusterOptions(g: GraphCluster, transposed: boolean): Record<string, string> {
  const { top, right, bottom, left } = g.inset;
  const options: Record<string, string> = { 'elk.padding': `[top=${top},left=${left},bottom=${bottom},right=${right}]` };
  if (g.minWidth !== undefined) {
    options['elk.nodeSize.constraints'] = 'MINIMUM_SIZE';
    options['elk.nodeSize.minimum'] = transposed ? `(0, ${g.minWidth})` : `(${g.minWidth}, 0)`;
  }
  return options;
}

/** The ELK label for a label's room, centered on its wire, where the diagram draws a label with no `offset`. ELK has
 *  no way to be told a label sits a distance off its wire on one side, so a label with one gets a room wide enough
 *  across the ranks for the label that far off on either side; the diagram then draws it in the half `offset` names. */
function labelRoom(room: EdgeLabelRoom, across: 'width' | 'height'): Pick<ElkLabel, 'width' | 'height' | 'layoutOptions'> {
  const offset = Math.abs(room.offset ?? 0);
  const size = { width: room.width, height: room.height };
  if (offset !== 0) size[across] = 2 * (offset + size[across]);
  return { ...size, layoutOptions: { 'elk.edgeLabels.inline': 'true' } };
}

/** The box dimension running across the ranks, under the direction `options` lay them out in. */
function crossAxis(options: Readonly<Record<string, string>>): 'width' | 'height' {
  const direction = directionOf(options);
  return direction === 'RIGHT' || direction === 'LEFT' ? 'height' : 'width';
}

/** The direction `options` lay ranks out in: layered's own, right, when they name none. */
function directionOf(options: Readonly<Record<string, string>>): string | undefined {
  const direction = enumOption(options, 'direction');
  if (direction !== undefined && direction !== 'UNDEFINED') return direction;
  return layeredIn(options) ? 'RIGHT' : undefined;
}

/** Whether `options` run layered. ELK takes an algorithm by any dotted suffix of its id, and runs layered when none is
 *  named. */
function layeredIn(options: Readonly<Record<string, string>>): boolean {
  return /(^|\.)LAYERED$/.test(enumOption(options, 'algorithm') ?? 'LAYERED');
}

/** An enum option's value in `options`, upper-cased, as ELK reads it whatever its case, under its full
 *  `org.eclipse.elk.` id or any dotted suffix of it. */
function enumOption(options: Readonly<Record<string, string>>, key: string): string | undefined {
  const full = `.org.eclipse.elk.${key}`;
  return Object.entries(options).find(([k]) => full.endsWith(`.${k}`))?.[1].toUpperCase();
}

/** Whether elkjs 0.12 reads a compound node's minimum size with its axes
 *  swapped, as layered does laying out every level at once with ranks
 *  running up or down. */
export function minimumTransposed(options: Readonly<Record<string, string>>): boolean {
  const direction = directionOf(options);
  return laidOutAtOnce(options) && (direction === 'DOWN' || direction === 'UP');
}

/** A free end's port: never a declared port's, whose last `@` is followed by a number. */
function freePortId(nodeElkId: string, way: 'out' | 'in'): string {
  return `${nodeElkId}:@${way}`;
}

/** Unique whatever the port is called: the place after the last `@` is a number. */
function portId(nodeElkId: string, port: string, site: number): string {
  return `${nodeElkId}:${port}@${site}`;
}

function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list === undefined) map.set(key, [value]);
  else list.push(value);
}
